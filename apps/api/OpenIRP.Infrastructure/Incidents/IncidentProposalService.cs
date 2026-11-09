using System.Data;
using System.Diagnostics;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using OpenIRP.Infrastructure.Audit;
namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    private static PlaybookProposalAssessmentItem ProposalView(PlaybookProposalAssessment a,bool current,PlaybookProposalDecision? decision=null,PlaybookProposalDecisionContext? decisionContext=null)=>new PlaybookProposalAssessmentItem(
        a.Id,a.IncidentId,a.SourcePlaybookId,a.SourceVersionId,a.IncidentRevision,a.SourceRevision,a.ContextToken,a.InputHash,a.TemplateHash,a.SchemaVersion,a.PromptVersion,
        a.Model,a.ModelDigest,a.DurationMs,a.Outcome,a.ErrorCode,a.NotesJson is null?null:JsonSerializer.Deserialize<PlaybookProposalNotes>(a.NotesJson,OllamaLocalAssistant.Json),a.ActorUserId,a.CorrelationId,a.OccurredAt,current)
        {Decision=decision is null?null:ProposalDecisionView(decision),DecisionContext=decisionContext is null?null:decisionContext with{CanReject=a.Outcome=="VALID"&&decision is null,CanConvert=a.Outcome=="VALID"&&current&&decision is null}};

    private async Task<T> ProposalWrite<T>(Guid actor,Guid org,Guid incident,Func<Task<T>> write,CancellationToken ct)
    {
        if(db.ChangeTracker.HasChanges())throw new InvalidOperationException("Pending changes cannot be included in a proposal write.");
        try
        {
            db.ChangeTracker.Clear();
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
            await db.Database.ExecuteSqlRawAsync("SET LOCAL lock_timeout = '5s'",ct);
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1869636978,26)",ct);
            await AuthorizeProposal(actor,org,incident,ct);
            var result=await write();await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return result;
        }
        catch(DbUpdateException ex)when(ex.InnerException is PostgresException{SqlState:"23505"}){throw Error(409,"concurrent_proposal_change");}
        catch(DbUpdateException ex)when(ex.InnerException is PostgresException{SqlState:"23503" or "23514"}){throw Error(400,"invalid_proposal_reference_or_value");}
        catch(PostgresException ex)when(ex.SqlState is "55P03" or "40P01" or "40001"){throw Error(409,"concurrent_change_retry");}
        catch(DbUpdateException ex)when(ex.InnerException is PostgresException{SqlState:"55P03" or "40P01" or "40001"}){throw Error(409,"concurrent_change_retry");}
        finally{db.ChangeTracker.Clear();}
    }
    private static LocalAssistantReply CleanProposalReply(LocalAssistantReply reply,ProposalSnapshot snapshot)
    {
        if(reply.Outcome is not("VALID" or "INVALID" or "UNAVAILABLE"))return new("unconfigured",null,"UNAVAILABLE","ai_invalid_provider_reply",null);
        var digest=reply.ModelDigest?.Length==64&&reply.ModelDigest.All(Uri.IsHexDigit)?reply.ModelDigest.ToLowerInvariant():null;
        var model=reply.Model is "qwen3:4b-instruct" or "unconfigured"?reply.Model:"unconfigured";
        if(reply.Outcome=="VALID")
        {
            try
            {
                if(model!="qwen3:4b-instruct"||digest is null||reply.Recommendation is not null||reply.Summary is not null)throw Error(400,"ai_invalid_provider_reply");
                var compiled=PlaybookProposalCompiler.Compile(snapshot.Template,JsonSerializer.Serialize(reply.ProposalNotes,OllamaLocalAssistant.Json));
                return new(model,digest,"VALID",null,null){ProposalNotes=compiled.Notes};
            }
            catch(IdentityOperationException){return new(model,digest,"INVALID","ai_invalid_output",null);}
        }
        var codes=new[]{"ai_disabled","ai_invalid_configuration","ai_busy","ai_unavailable","ai_invalid_transport","ai_local_model_missing","ai_invalid_output","ai_timeout","ai_invalid_provider_reply","ai_context_too_large","ai_invalid_context","ai_reasoning_output_rejected"};
        return new(model,digest,reply.Outcome,codes.Contains(reply.ErrorCode)?reply.ErrorCode:"ai_invalid_provider_reply",null);
    }
    public async Task<PlaybookProposalAssessmentItem> GenerateProposalAsync(Guid actor,Guid organization,Guid incident,GeneratePlaybookProposal request,CancellationToken ct=default)
    {
        var attempt=new AuditAttempt("ai.proposal.request",actor,organization,"incident",incident);
        try
        {
            Reason(request.Reason);if(request.Reason.Contains('\0'))throw Error(400,"invalid_proposal_reason");
            var snapshot=await ReadProposalSnapshot(actor,organization,incident,request.PlaybookId,request.VersionId,ct);
            var c=snapshot.Context;
            if(request.ExpectedIncidentRevision!=c.IncidentRevision||request.ExpectedPlaybookRevision!=c.PlaybookRevision||request.ExpectedContext!=c.ContextToken)
                throw Error(409,"stale_proposal_context");
            var timer=Stopwatch.StartNew();LocalAssistantReply reply;
            try{reply=await assistant.ProposeAsync(c.Input,ct);}
            catch(OperationCanceledException)when(ct.IsCancellationRequested){throw;}
            catch{reply=new("unconfigured",null,"UNAVAILABLE","ai_unavailable",null);}
            timer.Stop();reply=CleanProposalReply(reply,snapshot);
            return await ProposalWrite(actor,organization,incident,async()=>
            {
                var current=false;
                try{var now=await PrepareProposalSnapshot(actor,organization,incident,request.PlaybookId,request.VersionId,ct);current=now.Context.ContextToken==c.ContextToken;}
                catch(IdentityOperationException ex)when(ex.StatusCode is 400 or 409){ /* Retired/ineligible source invalidates the captured context. */ }
                if(!current)reply=new(reply.Model,reply.ModelDigest,"STALE","ai_context_changed",null);
                var row=new PlaybookProposalAssessment{OrganizationId=organization,IncidentId=incident,SourcePlaybookId=c.PlaybookId,SourceVersionId=c.VersionId,
                    SourceRevision=c.PlaybookRevision,IncidentRevision=c.IncidentRevision,ContextToken=c.ContextToken,EnvelopeJson=snapshot.EnvelopeJson,
                    ContextJson=JsonSerializer.Serialize(c.Input,OllamaLocalAssistant.Json),InputHash=c.InputHash,
                    TemplateJson=JsonSerializer.Serialize(snapshot.Template,OllamaLocalAssistant.Json),TemplateHash=c.TemplateHash,SchemaVersion=PlaybookProposalProtocol.SchemaVersion,PromptVersion=PlaybookProposalProtocol.PromptVersion,
                    Model=reply.Model,ModelDigest=reply.ModelDigest,ParametersJson="{\"temperature\":0,\"num_predict\":384,\"num_ctx\":4096,\"stream\":false,\"think\":false}",Reason=request.Reason.Trim(),DurationMs=Math.Min(timer.ElapsedMilliseconds,600000),
                    Outcome=reply.Outcome,ErrorCode=reply.ErrorCode,NotesJson=reply.Outcome=="VALID"?JsonSerializer.Serialize(reply.ProposalNotes,OllamaLocalAssistant.Json):null,ActorUserId=actor,CorrelationId=context.CorrelationId,OccurredAt=EvidenceNow()};
                db.PlaybookProposalAssessments.Add(row);
                db.AuditEvents.Add(audit.Success(new("ai.proposal.evaluated",actor,organization,"playbook_proposal_assessment",row.Id),
                    JsonSerializer.Serialize(new{kind=PlaybookProposalProtocol.Kind,row.Outcome,row.Model,row.ModelDigest,row.DurationMs,row.ErrorCode,row.SourcePlaybookId,row.SourceVersionId},OllamaLocalAssistant.Json)));
                return ProposalView(row,current&&row.Outcome=="VALID",decisionContext:await CurrentProposalDecisionContext(organization,incident,ct));
            },ct);
        }
        catch(Exception ex){await audit.RejectedAsync(attempt,ex);throw;}
    }
    private async Task<T> ProposalRead<T>(Guid actor,Guid org,Guid incident,Func<Task<T>> read,CancellationToken ct)
    {
        try
        {
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead,ct);
            await AuthorizeProposal(actor,org,incident,ct);var result=await read();await tx.CommitAsync(ct);return result;
        }
        catch(IdentityOperationException ex){await audit.RejectedAsync(new("ai.proposal.read",actor,org,"incident",incident),ex);throw;}
    }
    private sealed class ProposalFreshness {public Guid Id{get;set;}public bool IsCurrent{get;set;}}
    private async Task<Dictionary<Guid,bool>> ProposalFreshnessBatch(Guid org,Guid incident,Guid[] ids,CancellationToken ct)=>
        await db.Database.SqlQuery<ProposalFreshness>($"""SELECT id AS id,app.proposal_assessment_current(id) AS is_current FROM app.playbook_proposal_assessments WHERE organization_id={org} AND incident_id={incident} AND id=ANY({ids})""").ToDictionaryAsync(x=>x.Id,x=>x.IsCurrent,ct);
    public Task<PlaybookProposalAssessmentItem> ProposalAssessmentAsync(Guid actor,Guid organization,Guid incident,Guid assessment,CancellationToken ct=default)=>
        ProposalRead(actor,organization,incident,async()=>
        {
            var row=await db.PlaybookProposalAssessments.AsNoTracking().SingleOrDefaultAsync(a=>a.OrganizationId==organization&&a.IncidentId==incident&&a.Id==assessment,ct)??throw Error(404,"proposal_assessment_not_found");
            var fresh=await ProposalFreshnessBatch(organization,incident,[assessment],ct);
            var decision=await db.PlaybookProposalDecisions.AsNoTracking().SingleOrDefaultAsync(d=>d.OrganizationId==organization&&d.IncidentId==incident&&d.AssessmentId==assessment,ct);
            return ProposalView(row,fresh[assessment],decision,await CurrentProposalDecisionContext(organization,incident,ct));
        },ct);
    public Task<PlaybookProposalPage> ProposalHistoryAsync(Guid actor,Guid organization,Guid incident,int skip=0,int limit=50,CancellationToken ct=default)=>
        ProposalRead(actor,organization,incident,async()=>
        {
            if(skip is <0 or >1000000||limit is <1 or >100)throw Error(400,"invalid_proposal_pagination");
            var rows=await db.PlaybookProposalAssessments.AsNoTracking().Where(a=>a.OrganizationId==organization&&a.IncidentId==incident).OrderBy(a=>a.OccurredAt).ThenBy(a=>a.Id).Skip(skip).Take(limit+1).ToListAsync(ct);
            var ids=rows.Take(limit).Select(a=>a.Id).ToArray();var fresh=await ProposalFreshnessBatch(organization,incident,ids,ct);
            var decisions=await db.PlaybookProposalDecisions.AsNoTracking().Where(d=>d.OrganizationId==organization&&d.IncidentId==incident&&ids.Contains(d.AssessmentId)).ToDictionaryAsync(d=>d.AssessmentId,ct);
            var decisionContext=await CurrentProposalDecisionContext(organization,incident,ct);
            return new PlaybookProposalPage(rows.Take(limit).Select(a=>ProposalView(a,fresh[a.Id],decisions.GetValueOrDefault(a.Id),decisionContext)).ToArray(),rows.Count>limit?skip+limit:null);
        },ct);
}
