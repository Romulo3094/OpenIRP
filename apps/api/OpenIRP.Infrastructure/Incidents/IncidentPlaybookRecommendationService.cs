using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Incidents;
using OpenIRP.Domain.Entities;
using OpenIRP.Domain.Playbooks;
namespace OpenIRP.Infrastructure.Incidents;
public sealed partial class IncidentService
{
    // Read-only snapshot. Coverage is declared availability, never authorization to act.
    public Task<PlaybookRecommendations> RecommendPlaybooksAsync(Guid actor, Guid organization, Guid incident,
        CancellationToken ct = default) => ExecutionRead(actor, organization, incident, async () =>
    {
        var parent = await db.Incidents.AsNoTracking().SingleAsync(i => i.Id == incident && i.OrganizationId == organization, ct);
        var candidates = await (from p in db.Playbooks.AsNoTracking()
            join v in db.PlaybookVersions.AsNoTracking() on p.CurrentPublishedVersionId equals v.Id
            where (p.OrganizationId == null || p.OrganizationId == organization) && v.PlaybookId == p.Id
                && v.Status == "PUBLISHED" && v.PublishedAt != null && v.CategoryId == parent.CategoryId
                && db.IncidentCategories.Any(category => category.Id == v.CategoryId && category.IsActive)
                && !db.PlaybookCapabilityRequirements.Any(r => r.VersionId == v.Id
                    && !db.CapabilityCatalog.Any(capability => capability.Id == r.CapabilityId && capability.IsActive))
                && !db.PlaybookSecurityHolds.Any(h => h.VersionId == v.Id)
            select new { Playbook = p, Version = v }).ToListAsync(ct);
        // Apply the same inherited security hold policy as starting an execution.
        var safeCandidates = new List<Guid>();
        foreach (var candidate in candidates)
            if (await EffectiveHold(candidate.Version.Id, null, ct) is null) safeCandidates.Add(candidate.Version.Id);
        candidates = candidates.Where(c => safeCandidates.Contains(c.Version.Id)).ToList();
        var ids = candidates.Select(c => c.Version.Id).ToArray();
        var requirements = await db.PlaybookCapabilityRequirements.AsNoTracking().Where(r => ids.Contains(r.VersionId)).ToListAsync(ct);
        var capabilityIds = requirements.Select(r => r.CapabilityId).Distinct().ToArray();
        var rows = await (from catalog in db.CapabilityCatalog.AsNoTracking()
            join profile in db.OrganizationCapabilities.AsNoTracking().Where(p => p.OrganizationId == organization)
                on catalog.Id equals profile.CapabilityId into profiles
            from profile in profiles.DefaultIfEmpty()
            join assessment in db.IncidentCapabilityAssessments.AsNoTracking().Where(a => a.OrganizationId == organization && a.IncidentId == incident)
                on catalog.Id equals assessment.CapabilityId into assessments
            from assessment in assessments.DefaultIfEmpty()
            where capabilityIds.Contains(catalog.Id)
            select new { Catalog = catalog, Profile = profile, Assessment = assessment }).ToListAsync(ct);
        var capabilities = rows.ToDictionary(r => r.Catalog.Id, r => CapabilityView(r.Catalog, r.Profile, r.Assessment));
        var items = candidates.Select(c =>
        {
            var reqs = requirements.Where(r => r.VersionId == c.Version.Id).Select(r =>
            {
                var cap = capabilities[r.CapabilityId];
                return new RecommendationRequirement(r.CapabilityId, cap.Code, r.StepId, r.Level,
                    CapabilityRequirementEvaluation.Evaluate(cap.IsActive, cap.EffectiveAvailability), cap.EffectiveAvailability);
            }).OrderBy(r => r.Code, StringComparer.Ordinal).ThenBy(r => r.StepId).ThenBy(r => r.Level).ToList();
            return new PlaybookRecommendation(c.Playbook.Id, c.Version.Id, c.Version.VersionNumber,
                c.Playbook.Revision, c.Version.Title, c.Playbook.OrganizationId == null ? "PUBLIC" : "PRIVATE",
                CapabilityRequirementEvaluation.Summarize(reqs.Where(r => r.Level == PlaybookRequirementLevel.Required).Select(r => r.Coverage)), reqs, 0);
        }).OrderBy(i => i.Requirements.Count(r => r.Level == PlaybookRequirementLevel.Required && r.Coverage is CapabilityRequirementCoverage.Unavailable or CapabilityRequirementCoverage.InactiveCatalog))
            .ThenBy(i => i.Requirements.Count(r => r.Level == PlaybookRequirementLevel.Required && r.Coverage == CapabilityRequirementCoverage.Unknown))
            .ThenBy(i => i.Title, StringComparer.Ordinal).ThenBy(i => i.PlaybookId)
            .Select((item, index) => item with { Rank = index + 1 }).ToList();
        return new PlaybookRecommendations(organization, incident, parent.Revision, "category-capabilities-v1", false, items);
    }, ct);
}
