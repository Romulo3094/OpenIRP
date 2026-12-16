using System.Text.RegularExpressions;
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Playbooks;

namespace OpenIRP.Application.Playbooks;

// One structural policy for manual drafts and future AI proposal materialization.
public static class PlaybookDraftValidator
{
    private static IdentityOperationException Error(int status, string code) => new(status, code);
    public static void Validate(PlaybookDraftContent content)
    {
        if (content is null || string.IsNullOrWhiteSpace(content.Title) || content.Title.Length > 200
            || string.IsNullOrWhiteSpace(content.Objective) || content.Objective.Length > 4000
            || string.IsNullOrWhiteSpace(content.Instructions) || content.Instructions.Length > 12000
            || content.Steps is null || content.Dependencies is null || content.Requirements is null
            || content.Steps.Count > 100 || content.Dependencies.Count > 500 || content.Requirements.Count > 300)
            throw Error(400, "invalid_playbook_content");
        foreach (var step in content.Steps)
            if (step is null || step.Code is null || !Regex.IsMatch(step.Code, @"\A[A-Z][A-Z0-9_]{0,59}\z")
                || step.Position is < 1 or > 10000 || string.IsNullOrWhiteSpace(step.Phase) || step.Phase.Length > 60
                || string.IsNullOrWhiteSpace(step.Instructions) || step.Instructions.Length > 8000)
                throw Error(400, "invalid_playbook_step");
        if (content.Steps.Any(s => !PlaybookStepControls.Valid(s.Controls))) throw Error(400, "invalid_playbook_step_control");
        var codes = content.Steps.Select(s => s.Code).ToHashSet(StringComparer.Ordinal);
        if (codes.Count != content.Steps.Count || content.Steps.Select(s => s.Position).Distinct().Count() != content.Steps.Count)
            throw Error(400, "duplicate_playbook_step");
        foreach (var dep in content.Dependencies)
            if (dep is null || dep.PredecessorCode is null || dep.SuccessorCode is null
                || !codes.Contains(dep.PredecessorCode) || !codes.Contains(dep.SuccessorCode))
                throw Error(400, "invalid_playbook_dependency");
        var edges = content.Dependencies.Select(d => (d.PredecessorCode, d.SuccessorCode)).ToList();
        if (edges.Distinct().Count() != edges.Count || !PlaybookDependencyGraph.IsAcyclic(codes, edges))
            throw Error(400, "invalid_playbook_dependency_graph");
        foreach (var req in content.Requirements)
            if (req is null || !Enum.IsDefined(req.Level) || (req.StepCode is not null && !codes.Contains(req.StepCode)))
                throw Error(400, "invalid_playbook_requirement");
        if (content.Requirements.Select(r => (r.StepCode, r.CapabilityId)).Distinct().Count() != content.Requirements.Count)
            throw Error(400, "duplicate_playbook_requirement");
    }

    /// <summary>Regla de publicación; los borradores y las versiones ya publicadas pueden carecer de controles.</summary>
    public static void ValidatePublication(PlaybookDraftContent content)
    {
        Validate(content);
        if (content.Steps.Count == 0) throw Error(409, "playbook_has_no_steps");
        if (content.Steps.Any(s => s.RequiresApproval && s.Controls is null or { Count: 0 }))
            throw Error(409, "playbook_approval_step_requires_control");
    }

}
