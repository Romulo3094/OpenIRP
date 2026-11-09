using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Assistance;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using OpenIRP.Infrastructure.Audit;
namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    private static PlaybookProposalDecisionItem ProposalDecisionView(PlaybookProposalDecision row)=>new(
        row.Id,row.AssessmentId,row.Decision,row.Reason,row.AssessmentWasCurrent,row.IncidentRevision,
        row.RiskContextToken,row.ActorUserId,row.CorrelationId,row.OccurredAt)
        {TargetPlaybookId=row.TargetPlaybookId,TargetVersionId=row.TargetVersionId,ContentHash=row.ContentHash};
    private async Task<PlaybookProposalDecisionContext> CurrentProposalDecisionContext(Guid org,Guid incident,CancellationToken ct)
    {
        var revision=await db.Incidents.AsNoTracking().Where(i=>i.OrganizationId==org&&i.Id==incident).Select(i=>i.Revision).SingleAsync(ct);
        return new(revision,await RiskContext(org,incident,ct),false);
    }
    public async Task<PlaybookProposalDecisionItem> RejectProposalAsync(Guid actor,Guid organization,Guid incident,Guid assessment,RejectPlaybookProposal request,CancellationToken ct=default)
    {
        var attempt=new AuditAttempt("ai.proposal.reject",actor,organization,"playbook_proposal_assessment",assessment);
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
                if(request.ExpectedIncidentRevision!=now.IncidentRevision||request.ExpectedRiskContext!=now.RiskContextToken)throw Error(409,"stale_proposal_decision_context");
                var fresh=await ProposalFreshnessBatch(organization,incident,[assessment],ct);
                var decision=new PlaybookProposalDecision{OrganizationId=organization,IncidentId=incident,AssessmentId=assessment,
                    IncidentRevision=now.IncidentRevision,RiskContextToken=now.RiskContextToken,Decision="REJECTED",Reason=request.Reason.Trim(),
                    AssessmentWasCurrent=fresh[assessment],ActorUserId=actor,CorrelationId=context.CorrelationId,OccurredAt=EvidenceNow()};
                db.PlaybookProposalDecisions.Add(decision);
                db.AuditEvents.Add(audit.Success(new("ai.proposal.rejected",actor,organization,"playbook_proposal_decision",decision.Id),
                    JsonSerializer.Serialize(new{decision.AssessmentId,decision.Decision,decision.AssessmentWasCurrent},OllamaLocalAssistant.Json)));
                return ProposalDecisionView(decision);
            },ct);
        }
        catch(Exception ex){await audit.RejectedAsync(attempt,ex);throw;}
    }
}
