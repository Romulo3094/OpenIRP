using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Persistence;
namespace OpenIRP.Infrastructure.Playbooks;

// Shared graph materialization only. Callers retain authorization, validation and transaction ownership.
internal static class PlaybookDraftWriter
{
    internal static void Populate(OpenIrpDbContext db,PlaybookVersion version,PlaybookDraftContent content,bool preserveText=false)
    {
        string Text(string value)=>preserveText?value:value.Trim();
        version.Title = Text(content.Title); version.CategoryId = content.CategoryId;
        version.Objective = Text(content.Objective); version.Instructions = Text(content.Instructions);
        var steps = content.Steps.Select(s => new PlaybookStep { VersionId = version.Id, Code = s.Code,
            Position = s.Position, Phase = Text(s.Phase), Instructions = Text(s.Instructions),
            IsRequired = s.IsRequired, RequiresApproval = s.RequiresApproval, RequiresEvidence = s.RequiresEvidence,
            ControlsJson = PlaybookStepControls.Serialize(s.Controls) }).ToList();
        db.PlaybookSteps.AddRange(steps);
        var ids = steps.ToDictionary(s => s.Code, s => s.Id, StringComparer.Ordinal);
        db.PlaybookStepDependencies.AddRange(content.Dependencies.Select(d => new PlaybookStepDependency
            { VersionId = version.Id, PredecessorId = ids[d.PredecessorCode], SuccessorId = ids[d.SuccessorCode] }));
        db.PlaybookCapabilityRequirements.AddRange(content.Requirements.Select(r => new PlaybookCapabilityRequirement
            { VersionId = version.Id, CapabilityId = r.CapabilityId, StepId = r.StepCode is null ? null : ids[r.StepCode], Level = r.Level }));
    }

}
