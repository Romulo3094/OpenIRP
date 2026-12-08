using System.Data;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Identity;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Persistence;

namespace OpenIRP.Infrastructure.Playbooks;

// Explicit offline operator command. Never called at startup or through an anonymous route.
// Normal draft/review/publication services retain authorization, validation and audit ownership.
public sealed class PublicPlaybookCatalogInstaller(OpenIrpDbContext db, IPlaybookDraftService playbooks)
{
    public sealed record Result(string Key, Guid PlaybookId, string Status, bool Created);
    private sealed record Requirement(string CapabilityCode, string? StepCode, PlaybookRequirementLevel Level);
    private sealed record Entry(string Key, string CategoryCode, string Title, string Objective, string Instructions,
        PlaybookStepInput[] Steps, PlaybookDependencyInput[] Dependencies, Requirement[] Requirements);

    public async Task<IReadOnlyList<Result>> InstallAsync(Guid actor, string publicationJustification, CancellationToken ct = default)
    {
        // Authorize even if every catalog entry already exists. Tenant administrators cannot install globally.
        await playbooks.ListAsync(actor, null, limit: 1, ct: ct);
        if (string.IsNullOrWhiteSpace(publicationJustification) || publicationJustification.Length > 2000)
            throw new IdentityOperationException(400, "invalid_catalog_publication_justification");
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        options.Converters.Add(new JsonStringEnumConverter());
        using var resource = typeof(PublicPlaybookCatalogInstaller).Assembly.GetManifestResourceStream(
            "OpenIRP.Infrastructure.Playbooks.Catalog.public-playbooks.es.json")
            ?? throw new InvalidOperationException("Missing embedded starter catalog.");
        var entries = await JsonSerializer.DeserializeAsync<Entry[]>(resource, options, ct)
            ?? throw new InvalidOperationException("Invalid starter catalog.");

        // A separate session gate spans the normal service transactions; no duplicate imports in parallel.
        await db.Database.OpenConnectionAsync(ct);
        var locked = false;
        try
        {
            await using (var command = db.Database.GetDbConnection().CreateCommand())
            {
                command.CommandText = "SELECT pg_try_advisory_lock(1869636978, 27)";
                locked = (bool)(await command.ExecuteScalarAsync(ct))!;
            }
            if (!locked) throw new IdentityOperationException(409, "catalog_installation_in_progress");
            var categories = await db.IncidentCategories.AsNoTracking().Where(c => c.IsActive).ToDictionaryAsync(c => c.Code, c => c.Id, ct);
            var capabilities = await db.CapabilityCatalog.AsNoTracking().Where(c => c.IsActive).ToDictionaryAsync(c => c.Code, c => c.Id, ct);
            // Preflight the entire bundle before creating anything. No migrations or catalog reactivation.
            var contents = entries.Select(e =>
            {
                if (!categories.TryGetValue(e.CategoryCode, out var category) || e.Requirements.Any(r => !capabilities.ContainsKey(r.CapabilityCode)))
                    throw new IdentityOperationException(409, "starter_catalog_reference_unavailable");
                var content = new PlaybookDraftContent(e.Title, category, e.Objective, e.Instructions, e.Steps, e.Dependencies,
                    e.Requirements.Select(r => new PlaybookRequirementInput(capabilities[r.CapabilityCode], r.StepCode, r.Level)).ToArray());
                PlaybookDraftValidator.Validate(content);
                return content;
            }).ToArray();
            List<Result> results = [];
            for (var i = 0; i < entries.Length; i++)
            {
                var marker = $"OpenIRP starter:{entries[i].Key}:v1\n";
                // Search original versions too: renaming, editing or withdrawing never causes resurrection.
                var ids = await (from p in db.Playbooks.AsNoTracking()
                    join v in db.PlaybookVersions.AsNoTracking() on p.Id equals v.PlaybookId
                    where p.OrganizationId == null && v.Instructions.StartsWith(marker)
                    select p.Id).Distinct().ToArrayAsync(ct);
                if (ids.Length > 1) throw new IdentityOperationException(409, "ambiguous_starter_catalog_entry");
                if (ids.Length == 1)
                {
                    var existing = await playbooks.GetAsync(actor, null, ids[0], ct);
                    results.Add(new(entries[i].Key, ids[0], existing.Status, false));
                    continue;
                }
                // Each transition commits independently. A failed import leaves an auditable draft/review
                // for manual completion; rerunning never approves or overwrites preexisting content.
                var item = await playbooks.CreateAsync(actor, null, new(contents[i]), ct);
                item = await playbooks.SubmitAsync(actor, null, item.Playbook.Id, item.VersionId,
                    new("Revisión del catálogo inicial CC BY 3.0 de OpenIRP", item.Playbook.Revision), ct);
                item = await playbooks.DecideAsync(actor, null, item.Playbook.Id, item.VersionId, item.ReviewRequestId!.Value,
                    new(true, true, publicationJustification, "Publicación explícita del catálogo inicial", item.Playbook.Revision), ct);
                results.Add(new(entries[i].Key, item.Playbook.Id, item.Status, true));
            }
            return results;
        }
        finally
        {
            try
            {
                if (locked)
                {
                    await using var command = db.Database.GetDbConnection().CreateCommand();
                    command.CommandText = "SELECT pg_advisory_unlock(1869636978, 27)";
                    await command.ExecuteScalarAsync(CancellationToken.None);
                }
            }
            finally { await db.Database.CloseConnectionAsync(); }
        }
    }
}
