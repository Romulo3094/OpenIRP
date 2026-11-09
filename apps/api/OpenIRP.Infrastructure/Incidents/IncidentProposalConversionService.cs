using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Assistance;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using OpenIRP.Infrastructure.Audit;
using OpenIRP.Infrastructure.Playbooks;
namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    public async Task<PlaybookProposalDecisionItem> ConvertProposalAsync(Guid actor,Guid organization,Guid incident,Guid assessment,ConvertPlaybookProposal request,CancellationToken ct=default)
    {
        var attempt=new AuditAttempt("ai.proposal.convert",actor,organization,"playbook_proposal_assessment",assessment);
        try
        {
            return await ProposalWrite(actor,organization,incident,async()=>
            {
                Reason(request.Reason);if(request.Reason.Contains('\0'))throw Error(400,"invalid_proposal_decision_reason");
                var row=await db.PlaybookProposalAssessments.AsNoTracking().SingleOrDefaultAsync(a=>a.OrganizationId==organization&&a.IncidentId==incident&&a.Id==assessment,ct)
                    ??throw Error(404,"proposal_assessment_not_found");
                if(row.Outcome!="VALID")throw Error(409,"valid_proposal_required");
                if(await db.PlaybookProposalDecisions.AnyAsync(d=>d.AssessmentId==assessment,ct))throw Error(409,"proposal_already_decided");
                var now=await CurrentProposalDecisionContext(organization,incident,ct);
                if(request.ExpectedIncidentRevision!=now.IncidentRevision||request.ExpectedRiskContext!=now.RiskContextToken)
                    throw Error(409,"stale_proposal_decision_context");
                var fresh=await ProposalFreshnessBatch(organization,incident,[assessment],ct);
                if(!fresh[assessment])throw Error(409,"current_proposal_required");
                var snapshot=await PrepareProposalSnapshot(actor,organization,incident,row.SourcePlaybookId,row.SourceVersionId,ct);
                if(request.ExpectedPlaybookRevision!=snapshot.Context.PlaybookRevision||request.ExpectedProposalContext!=row.ContextToken
                    ||snapshot.Context.ContextToken!=row.ContextToken||snapshot.Context.TemplateHash!=row.TemplateHash||snapshot.Context.InputHash!=row.InputHash)
                    throw Error(409,"stale_proposal_context");
                var content=PlaybookProposalCompiler.Compile(snapshot.Template,row.NotesJson!).Content;
                var entity=new Playbook{OrganizationId=organization,CategoryId=content.CategoryId,Title=content.Title,CreatedByUserId=actor,CreatedAt=EvidenceNow(),
                    SourceVersionId=row.SourceVersionId,SourceRevision=row.SourceRevision,CloneReason=request.Reason.Trim()};
                var version=new PlaybookVersion{PlaybookId=entity.Id};
                db.Playbooks.Add(entity);db.PlaybookVersions.Add(version);
                PlaybookDraftWriter.Populate(db,version,content,preserveText:true);
                var hash=await db.Database.SqlQuery<string>($"""SELECT encode(sha256(convert_to(app.compiled_playbook_proposal({assessment})::text,'UTF8')),'hex') AS "Value" """).SingleAsync(ct);
                var decision=new PlaybookProposalDecision{OrganizationId=organization,IncidentId=incident,AssessmentId=assessment,IncidentRevision=now.IncidentRevision,
                    RiskContextToken=now.RiskContextToken,Decision="CONVERTED",Reason=request.Reason.Trim(),AssessmentWasCurrent=true,ActorUserId=actor,CorrelationId=context.CorrelationId,
                    OccurredAt=EvidenceNow(),TargetPlaybookId=entity.Id,TargetVersionId=version.Id,ContentHash=hash};
                db.PlaybookProposalDecisions.Add(decision);
                db.AuditEvents.Add(audit.Success(new("playbook.cloned",actor,organization,"playbook",entity.Id),
                    JsonSerializer.Serialize(new{entity.Revision,versionId=version.Id,version.VersionNumber,sourceVersionId=entity.SourceVersionId,sourceRevision=entity.SourceRevision})));
                db.AuditEvents.Add(audit.Success(new("ai.proposal.converted",actor,organization,"playbook_proposal_decision",decision.Id),
                    JsonSerializer.Serialize(new{decision.AssessmentId,decision.Decision,decision.AssessmentWasCurrent,decision.TargetPlaybookId,decision.TargetVersionId,decision.ContentHash},OllamaLocalAssistant.Json)));
                return ProposalDecisionView(decision);
            },ct);
        }
        catch(Exception ex){await audit.RejectedAsync(attempt,ex);throw;}
    }
}
