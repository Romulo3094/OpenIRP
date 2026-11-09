using System.Data;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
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
    private async Task<Incident> AuthorizeSummary(Guid actor,Guid org,Guid incident,CancellationToken ct)
    {
        await AuthorizeAsync(actor,org,true,ct);
        var parent=await db.Incidents.AsNoTracking().SingleOrDefaultAsync(i=>i.OrganizationId==org&&i.Id==incident,ct)??throw Error(404,"incident_not_found");
        var member=await db.OrganizationMemberships.AsNoTracking().SingleAsync(m=>m.OrganizationId==org&&m.UserId==actor,ct);
        if(member.Role!=OrganizationRole.OrgAdmin&&parent.AssignedMembershipId!=member.Id)throw Error(403,"ai_incident_assigned_writer_required");
        return parent;
    }
    private async Task<IncidentSummaryInput> SummaryInput(Guid org,Guid incident,CancellationToken ct)
    {
        var json=await db.Database.SqlQuery<string>($"""SELECT app.incident_summary_input({org},{incident})::text AS "Value" """).SingleAsync(ct);
        return JsonSerializer.Deserialize<IncidentSummaryInput>(json,OllamaLocalAssistant.Json)??throw Error(404,"incident_not_found");
    }
    private async Task<T> SummaryRead<T>(Guid actor,Guid org,Guid incident,Func<Incident,Task<T>> read,CancellationToken ct)
    {
        try
        {
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead,ct);
            var parent=await AuthorizeSummary(actor,org,incident,ct);var result=await read(parent);await tx.CommitAsync(ct);return result;
        }
        catch(IdentityOperationException ex){await audit.RejectedAsync(new("ai.summary.read",actor,org,"incident",incident),ex);throw;}
    }
    private async Task<T> SummaryWrite<T>(Guid actor,Guid org,Guid incident,Func<Incident,Task<T>> write,CancellationToken ct)
    {
        if(db.ChangeTracker.HasChanges())throw new InvalidOperationException("Pending changes cannot be included in a summary write.");
        try
        {
            db.ChangeTracker.Clear();
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
            await db.Database.ExecuteSqlRawAsync("SET LOCAL lock_timeout = '5s'",ct);
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1869636978,26)",ct);
            var result=await write(await AuthorizeSummary(actor,org,incident,ct));
            await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return result;
        }
        catch(DbUpdateException ex) when(ex.InnerException is PostgresException {SqlState:"23505"}){throw Error(409,"concurrent_summary_change");}
        catch(DbUpdateException ex) when(ex.InnerException is PostgresException {SqlState:"23503" or "23514"}){throw Error(400,"invalid_summary_reference_or_value");}
        catch(PostgresException ex) when(ex.SqlState is "55P03" or "40P01" or "40001"){throw Error(409,"concurrent_change_retry");}
        catch(DbUpdateException ex) when(ex.InnerException is PostgresException {SqlState:"55P03" or "40P01" or "40001"}){throw Error(409,"concurrent_change_retry");}
        finally{db.ChangeTracker.Clear();}
    }
    public Task<IncidentSummaryContext> SummaryContextAsync(Guid actor,Guid organization,Guid incident,CancellationToken ct=default)=>
        SummaryRead(actor,organization,incident,async parent=>
        {
            var input=await SummaryInput(organization,incident,ct);
            if(!OllamaLocalAssistant.FitsSummaryBudget(input))throw Error(409,"ai_context_too_large");
            return new IncidentSummaryContext(incident,parent.Revision,await RiskContext(organization,incident,ct),input);
        },ct);
    private static bool SummaryCurrent(IncidentSummaryAssessment a,Incident parent,string token,IncidentSummaryInput input)=>
        a.Outcome=="VALID"&&a.IncidentRevision==parent.Revision&&a.ContextToken==token&&a.SchemaVersion==IncidentSummaryProtocol.SchemaVersion
        &&a.PromptVersion==IncidentSummaryProtocol.PromptVersion&&JsonSerializer.Deserialize<IncidentSummaryInput>(a.ContextJson,OllamaLocalAssistant.Json)==input;
    private static IncidentSummaryReviewItem SummaryReviewView(IncidentSummaryReview r)=>new(r.Id,r.AssessmentId,r.Decision,r.Reason,r.AssessmentWasCurrent,r.IncidentRevision,r.ContextToken,r.ActorUserId,r.CorrelationId,r.OccurredAt);
    private static IncidentSummaryAssessmentItem SummaryView(IncidentSummaryAssessment a,Incident parent,string token,IncidentSummaryInput input,IncidentSummaryReview? review=null)
    {
        var current=SummaryCurrent(a,parent,token,input);
        return new(a.Id,a.IncidentId,a.IncidentRevision,a.ContextToken,a.InputHash,a.SchemaVersion,a.PromptVersion,a.Model,a.ModelDigest,a.DurationMs,a.Outcome,a.ErrorCode,
            a.SummaryJson is null?null:JsonSerializer.Deserialize<IncidentSummary>(a.SummaryJson,OllamaLocalAssistant.Json),a.ActorUserId,a.CorrelationId,a.OccurredAt,current,
            review is null?null:SummaryReviewView(review),new(parent.Revision,token,review is null&&current,review is null&&a.Outcome=="VALID"));
    }
    public async Task<IncidentSummaryAssessmentItem> SummarizeIncidentAsync(Guid actor,Guid organization,Guid incident,SummarizeIncident request,CancellationToken ct=default)
    {
        var attempt=new AuditAttempt("ai.summary.request",actor,organization,"incident",incident);
        try
        {
            Reason(request.Reason);if(request.Reason.Contains('\0'))throw Error(400,"invalid_summary_reason");
            var snapshot=await SummaryContextAsync(actor,organization,incident,ct);
            if(snapshot.IncidentRevision!=request.ExpectedIncidentRevision||snapshot.ContextToken!=request.ExpectedContext)throw Error(409,"stale_summary_context");
            var timer=Stopwatch.StartNew();LocalAssistantReply reply;
            try{reply=await assistant.SummarizeAsync(snapshot.Input,ct);}
            catch(OperationCanceledException)when(ct.IsCancellationRequested){throw;}
            catch{reply=new("unconfigured",null,"UNAVAILABLE","ai_unavailable",null);}
            timer.Stop();
            if(reply.Outcome=="VALID"&&(!OllamaLocalAssistant.ValidSummary(reply.Summary)||reply.Recommendation is not null))reply=reply with{Outcome="INVALID",ErrorCode="ai_invalid_output",Summary=null};
            if(reply.Outcome is not("VALID" or "INVALID" or "UNAVAILABLE"))reply=new("unconfigured",null,"UNAVAILABLE","ai_invalid_provider_reply",null);
            if(reply.Model is not("qwen3:4b-instruct" or "unconfigured"))reply=reply with{Model="unconfigured"};
            reply=reply with{ModelDigest=reply.ModelDigest?.Length==64&&reply.ModelDigest.All(Uri.IsHexDigit)?reply.ModelDigest.ToLowerInvariant():null};
            if(reply.Outcome=="VALID"&&(reply.ModelDigest is null||reply.Model=="unconfigured"))reply=reply with{Outcome="INVALID",ErrorCode="ai_invalid_provider_reply",Summary=null};
            var codes=new[]{"ai_disabled","ai_invalid_configuration","ai_busy","ai_unavailable","ai_invalid_transport","ai_local_model_missing","ai_invalid_output","ai_timeout","ai_invalid_provider_reply","ai_context_too_large","ai_reasoning_output_rejected"};
            reply=reply with{ErrorCode=reply.Outcome=="VALID"?null:codes.Contains(reply.ErrorCode)?reply.ErrorCode:"ai_invalid_provider_reply"};
            return await SummaryWrite(actor,organization,incident,async parent=>
            {
                var token=await RiskContext(organization,incident,ct);var input=await SummaryInput(organization,incident,ct);
                if(parent.Revision!=snapshot.IncidentRevision||token!=snapshot.ContextToken||input!=snapshot.Input)reply=reply with{Outcome="STALE",ErrorCode="ai_context_changed",Summary=null};
                var json=JsonSerializer.Serialize(snapshot.Input,OllamaLocalAssistant.Json);
                var normalized=reply.Outcome=="VALID"?reply.Summary! with{Overview=reply.Summary!.Overview.Trim(),Cautions=reply.Summary.Cautions.Select(s=>s.Trim()).ToArray(),Unknowns=reply.Summary.Unknowns.Select(s=>s.Trim()).ToArray()}:null;
                var row=new IncidentSummaryAssessment{OrganizationId=organization,IncidentId=incident,IncidentRevision=snapshot.IncidentRevision,ContextToken=snapshot.ContextToken,
                    ContextJson=json,InputHash=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(json))),SchemaVersion=IncidentSummaryProtocol.SchemaVersion,PromptVersion=IncidentSummaryProtocol.PromptVersion,
                    Model=reply.Model,ModelDigest=reply.ModelDigest,ParametersJson="{\"temperature\":0,\"num_predict\":384,\"num_ctx\":4096,\"stream\":false,\"think\":false}",Reason=request.Reason.Trim(),DurationMs=Math.Min(timer.ElapsedMilliseconds,600000),Outcome=reply.Outcome,ErrorCode=reply.ErrorCode,
                    SummaryJson=normalized is null?null:JsonSerializer.Serialize(normalized,OllamaLocalAssistant.Json),ActorUserId=actor,CorrelationId=context.CorrelationId,OccurredAt=EvidenceNow()};
                db.IncidentSummaryAssessments.Add(row);
                db.AuditEvents.Add(audit.Success(new("ai.summary.evaluated",actor,organization,"incident_summary_assessment",row.Id),JsonSerializer.Serialize(new{kind=IncidentSummaryProtocol.Kind,row.Outcome,row.Model,row.ModelDigest,row.DurationMs,row.ErrorCode},OllamaLocalAssistant.Json)));
                return SummaryView(row,parent,token,input);
            },ct);
        }
        catch(Exception ex){await audit.RejectedAsync(attempt,ex);throw;}
    }
    private async Task<IncidentSummaryAssessment> FindSummary(Guid org,Guid incident,Guid assessment,CancellationToken ct)=>
        await db.IncidentSummaryAssessments.AsNoTracking().SingleOrDefaultAsync(a=>a.OrganizationId==org&&a.IncidentId==incident&&a.Id==assessment,ct)??throw Error(404,"summary_not_found");
    public Task<IncidentSummaryAssessmentItem> SummaryAssessmentAsync(Guid actor,Guid organization,Guid incident,Guid assessment,CancellationToken ct=default)=>
        SummaryRead(actor,organization,incident,async parent=>
        {
            var row=await FindSummary(organization,incident,assessment,ct);
            var review=await db.IncidentSummaryReviews.AsNoTracking().SingleOrDefaultAsync(r=>r.OrganizationId==organization&&r.IncidentId==incident&&r.AssessmentId==assessment,ct);
            return SummaryView(row,parent,await RiskContext(organization,incident,ct),await SummaryInput(organization,incident,ct),review);
        },ct);
    public Task<IncidentSummaryPage> SummaryHistoryAsync(Guid actor,Guid organization,Guid incident,int skip=0,int limit=50,CancellationToken ct=default)=>
        SummaryRead(actor,organization,incident,async parent=>
        {
            if(skip is <0 or >1000000||limit is <1 or >100)throw Error(400,"invalid_summary_pagination");
            var rows=await db.IncidentSummaryAssessments.AsNoTracking().Where(a=>a.OrganizationId==organization&&a.IncidentId==incident).OrderBy(a=>a.OccurredAt).ThenBy(a=>a.Id).Skip(skip).Take(limit+1).ToListAsync(ct);
            var ids=rows.Take(limit).Select(a=>a.Id).ToArray();var reviews=await db.IncidentSummaryReviews.AsNoTracking().Where(r=>r.OrganizationId==organization&&r.IncidentId==incident&&ids.Contains(r.AssessmentId)).ToDictionaryAsync(r=>r.AssessmentId,ct);
            var token=await RiskContext(organization,incident,ct);var input=await SummaryInput(organization,incident,ct);
            return new IncidentSummaryPage(rows.Take(limit).Select(a=>SummaryView(a,parent,token,input,reviews.GetValueOrDefault(a.Id))).ToArray(),rows.Count>limit?skip+limit:null);
        },ct);
    public async Task<IncidentSummaryReviewItem> ReviewSummaryAsync(Guid actor,Guid organization,Guid incident,Guid assessment,ReviewIncidentSummary request,CancellationToken ct=default)
    {
        var attempt=new AuditAttempt("ai.summary.review",actor,organization,"incident_summary_assessment",assessment);
        try
        {
            return await SummaryWrite(actor,organization,incident,async parent=>
            {
                Reason(request.Reason);if(request.Reason.Contains('\0')||!Enum.IsDefined(request.Decision))throw Error(400,"invalid_summary_review");
                var row=await FindSummary(organization,incident,assessment,ct);if(row.Outcome!="VALID")throw Error(409,"valid_summary_required");
                if(await db.IncidentSummaryReviews.AnyAsync(r=>r.AssessmentId==assessment,ct))throw Error(409,"summary_already_reviewed");
                var token=await RiskContext(organization,incident,ct);var input=await SummaryInput(organization,incident,ct);
                if(request.ExpectedIncidentRevision!=parent.Revision||request.ExpectedContext!=token)throw Error(409,"stale_summary_review_context");
                var current=SummaryCurrent(row,parent,token,input);if(request.Decision==AssistanceDecision.Accepted&&!current)throw Error(409,"current_summary_required");
                var review=new IncidentSummaryReview{OrganizationId=organization,IncidentId=incident,AssessmentId=assessment,IncidentRevision=parent.Revision,ContextToken=token,
                    Decision=request.Decision==AssistanceDecision.Accepted?"ACCEPTED":"REJECTED",Reason=request.Reason.Trim(),AssessmentWasCurrent=current,ActorUserId=actor,CorrelationId=context.CorrelationId,OccurredAt=EvidenceNow()};
                db.IncidentSummaryReviews.Add(review);db.AuditEvents.Add(audit.Success(new("ai.summary.reviewed",actor,organization,"incident_summary_review",review.Id),
                    JsonSerializer.Serialize(new{review.AssessmentId,review.Decision,review.AssessmentWasCurrent},OllamaLocalAssistant.Json)));
                return SummaryReviewView(review);
            },ct);
        }
        catch(Exception ex){await audit.RejectedAsync(attempt,ex);throw;}
    }
}
