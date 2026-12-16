using System.Data;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Assistance;
using OpenIRP.Infrastructure.Audit;
using OpenIRP.Application.Identity;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    // The full template remains internal. Future proposal writes must re-read and compare this
    // snapshot after inference and again under the write gate at conversion time.
    private sealed record ProposalSnapshot(PlaybookProposalContext Context, PlaybookDraftContent Template,string EnvelopeJson);
    private static string ProposalHash<T>(T value)=>Convert.ToHexStringLower(SHA256.HashData(
        Encoding.UTF8.GetBytes(JsonSerializer.Serialize(value,OllamaLocalAssistant.Json))));

    public async Task<PlaybookProposalContext> ProposalContextAsync(Guid actor,Guid organization,Guid incident,
        Guid playbook,Guid version,CancellationToken ct=default)
        => (await ReadProposalSnapshot(actor,organization,incident,playbook,version,ct)).Context;

    private async Task<ProposalSnapshot> ReadProposalSnapshot(Guid actor,Guid organization,Guid incident,Guid playbook,Guid version,CancellationToken ct)
    {
        try
        {
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead,ct);
            var snapshot=await PrepareProposalSnapshot(actor,organization,incident,playbook,version,ct);
            await tx.CommitAsync(ct);return snapshot;
        }
        catch(IdentityOperationException ex)
        {
            await audit.RejectedAsync(new AuditAttempt("ai.proposal.context",actor,organization,"incident",incident),ex);throw;
        }
    }

    private async Task<Incident> AuthorizeProposal(Guid actor,Guid org,Guid incident,CancellationToken ct)
    {
        await AuthorizeAsync(actor,org,true,ct);
        if(!await db.OrganizationMemberships.AnyAsync(m=>m.OrganizationId==org&&m.UserId==actor
            &&m.Status==MembershipStatus.Active&&m.Role==OrganizationRole.OrgAdmin,ct))throw Error(403,"ai_proposal_local_admin_required");
        return await db.Incidents.AsNoTracking().SingleOrDefaultAsync(i=>i.OrganizationId==org&&i.Id==incident,ct)
            ??throw Error(404,"incident_not_found");
    }

    private async Task<ProposalSnapshot> PrepareProposalSnapshot(Guid actor,Guid org,Guid incident,
        Guid playbook,Guid version,CancellationToken ct)
    {
        var parent=await AuthorizeProposal(actor,org,incident,ct);
        var source=await db.Playbooks.AsNoTracking().SingleOrDefaultAsync(p=>p.Id==playbook&&(p.OrganizationId==null||p.OrganizationId==org),ct)
            ??throw Error(404,"proposal_template_not_found");
        var sourceVersion=await db.PlaybookVersions.AsNoTracking().SingleOrDefaultAsync(v=>v.Id==version&&v.PlaybookId==source.Id,ct)
            ??throw Error(404,"proposal_template_not_found");
        if(await EffectiveHold(version,null,ct) is not null)throw Error(409,"security_held_source");
        if(source.CurrentPublishedVersionId!=version||sourceVersion.Status!="PUBLISHED"||sourceVersion.PublishedAt is null)
            throw Error(409,"proposal_template_not_current");
        if(sourceVersion.CategoryId!=parent.CategoryId||!await db.IncidentCategories.AnyAsync(c=>c.Id==parent.CategoryId&&c.IsActive,ct))
            throw Error(409,"proposal_template_category_mismatch_or_inactive");
        var steps=await db.PlaybookSteps.AsNoTracking().Where(s=>s.VersionId==version).OrderBy(s=>s.Position).ToListAsync(ct);
        if(steps.Count is <1 or >100)throw Error(409,"invalid_proposal_template");
        var codes=steps.ToDictionary(s=>s.Id,s=>s.Code);
        var edges=await db.PlaybookStepDependencies.AsNoTracking().Where(d=>d.VersionId==version).ToListAsync(ct);
        var requirements=await db.PlaybookCapabilityRequirements.AsNoTracking().Where(r=>r.VersionId==version).ToListAsync(ct);
        var capabilityIds=requirements.Select(r=>r.CapabilityId).Distinct().ToArray();
        var capabilities=await db.CapabilityCatalog.AsNoTracking().Where(c=>capabilityIds.Contains(c.Id)&&c.IsActive).ToDictionaryAsync(c=>c.Id,ct);
        if(capabilities.Count!=capabilityIds.Length)throw Error(409,"inactive_or_unknown_playbook_capability");
        var template=new PlaybookDraftContent(sourceVersion.Title,sourceVersion.CategoryId,sourceVersion.Objective,sourceVersion.Instructions,
            Array.AsReadOnly(steps.Select(s=>new PlaybookStepInput(s.Code,s.Position,s.Phase,s.Instructions,s.IsRequired,s.RequiresApproval,s.RequiresEvidence,PlaybookStepControls.Parse(s.ControlsJson))).ToArray()),
            Array.AsReadOnly(edges.Select(d=>new PlaybookDependencyInput(codes[d.PredecessorId],codes[d.SuccessorId]))
                .OrderBy(d=>d.PredecessorCode,StringComparer.Ordinal).ThenBy(d=>d.SuccessorCode,StringComparer.Ordinal).ToArray()),
            Array.AsReadOnly(requirements.Select(r=>new PlaybookRequirementInput(r.CapabilityId,r.StepId is null?null:codes[r.StepId.Value],r.Level))
                .OrderBy(r=>r.StepCode,StringComparer.Ordinal).ThenBy(r=>r.CapabilityId).ToArray()));
        PlaybookDraftValidator.Validate(template);
        var state=await SummaryInput(org,incident,ct);
        var input=new PlaybookProposalInput(PlaybookProposalProtocol.SchemaVersion,
            new(state.Category,state.Status,state.Severity,state.MaximumSeverity,state.Confidentiality,state.Integrity,state.Availability,state.Scope,state.OperationalImpact,state.Criticality),
            // Los controles viajan intactos en la plantilla; el modelo solo redacta notas y no los recibe ni los cambia.
            Array.AsReadOnly(template.Steps.Select(s=>s with{Controls=null}).ToArray()),template.Dependencies,
            Array.AsReadOnly(template.Requirements.Select(r=>new ProposalRequirement(capabilities[r.CapabilityId].Code,r.StepCode,r.Level==PlaybookRequirementLevel.Required?"REQUIRED":"RECOMMENDED"))
                .OrderBy(r=>r.StepCode,StringComparer.Ordinal).ThenBy(r=>r.Code,StringComparer.Ordinal).ToArray()));
        if(!OllamaLocalAssistant.ValidProposalInput(input))throw Error(409,"invalid_proposal_template");
        if(!OllamaLocalAssistant.FitsProposalBudget(input))throw Error(409,"ai_context_too_large");
        var templateHash=ProposalHash(template);var inputHash=ProposalHash(input);var risk=await RiskContext(org,incident,ct);
        var envelope=new{org,incident,parent.Revision,playbook,version,sourceRevision=source.Revision,templateHash,inputHash,risk};
        var token="proposal-v1:"+ProposalHash(envelope);
        return new(new(incident,parent.Revision,playbook,version,source.Revision,templateHash,inputHash,token,input),template,JsonSerializer.Serialize(envelope,OllamaLocalAssistant.Json));
    }
}
