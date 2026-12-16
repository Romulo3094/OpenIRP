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
public sealed class PublicPlaybookCatalogInstaller(OpenIrpDbContext db, IPlaybookDraftService playbooks, OpenIRP.Application.Inventory.IInventoryService inventory)
{
    public sealed record Result(string Key, Guid PlaybookId, string Status, bool Created, bool Updated = false);
    private sealed record Requirement(string CapabilityCode, string? StepCode, PlaybookRequirementLevel Level);
    private sealed record Entry(string Key, string CategoryCode, string Title, string Objective, string Instructions,
        PlaybookStepInput[] Steps, PlaybookDependencyInput[] Dependencies, Requirement[] Requirements);

    private async Task<PlaybookDraftItem> PublishAsync(Guid actor, PlaybookDraftItem item, string justification, CancellationToken ct)
    {
        item = await playbooks.SubmitAsync(actor, null, item.Playbook.Id, item.VersionId,
            new("Revisión del catálogo inicial CC BY 3.0 de OpenIRP", item.Playbook.Revision), ct);
        return await playbooks.DecideAsync(actor, null, item.Playbook.Id, item.VersionId, item.ReviewRequestId!.Value,
            new(true, true, justification, "Publicación explícita del catálogo inicial", item.Playbook.Revision), ct);
    }

    private static bool OnlyLacksControls(PlaybookDraftItem item, PlaybookDraftContent catalog)
    {
        if (item.Steps.Any(s => s.Controls.Count > 0)) return false;
        var codes = item.Steps.ToDictionary(s => s.Id, s => s.Code);
        return item.Playbook.Title == catalog.Title.Trim() && item.Playbook.CategoryId == catalog.CategoryId
            && item.Objective == catalog.Objective.Trim() && item.Instructions == catalog.Instructions.Trim()
            && item.Steps.Select(s => new PlaybookStepInput(s.Code, s.Position, s.Phase, s.Instructions, s.IsRequired, s.RequiresApproval, s.RequiresEvidence))
                .SequenceEqual(catalog.Steps.OrderBy(s => s.Position).Select(s => s with { Phase = s.Phase.Trim(), Instructions = s.Instructions.Trim(), Controls = null }))
            && item.Dependencies.Select(d => new PlaybookDependencyInput(codes[d.PredecessorId], codes[d.SuccessorId])).ToHashSet().SetEquals(catalog.Dependencies)
            && item.Requirements.Select(r => new PlaybookRequirementInput(r.CapabilityId, r.StepId is null ? null : codes[r.StepId.Value], r.Level)).ToHashSet().SetEquals(catalog.Requirements);
    }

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
            // Preflight existing references before any writes. The explicit install command may add
            // the missing malware category through the normal authorized and audited catalog service.
            if (entries.Any(e => (!categories.ContainsKey(e.CategoryCode) && e.CategoryCode != "MALWARE")
                || e.Requirements.Any(r => !capabilities.ContainsKey(r.CapabilityCode))))
                throw new IdentityOperationException(409, "starter_catalog_reference_unavailable");
            foreach (var entry in entries)
                PlaybookDraftValidator.Validate(new(entry.Title,
                    categories.GetValueOrDefault(entry.CategoryCode, Guid.Parse("26000000-0000-4000-8100-000000000004")),
                    entry.Objective, entry.Instructions, entry.Steps, entry.Dependencies,
                    entry.Requirements.Select(r => new PlaybookRequirementInput(capabilities[r.CapabilityCode], r.StepCode, r.Level)).ToArray()));
            if (!categories.ContainsKey("MALWARE"))
            {
                if (await db.IncidentCategories.AnyAsync(c => c.Code == "MALWARE", ct))
                    throw new IdentityOperationException(409, "starter_catalog_reference_unavailable");
                var category = await inventory.CreateCatalogAsync(actor, OpenIRP.Application.Inventory.CatalogKind.IncidentCategories,
                    new("MALWARE", "Malware sin ransomware", "MALWARE", "Código malicioso distinto del escenario específico de ransomware"), ct);
                categories.Add("MALWARE", category.Id);
            }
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
                    // Solo se actualiza la publicación vigente que sigue siendo la del catálogo y no tiene controles.
                    // Un borrador, un retiro o cualquier edición local se respeta sin cambios.
                    if (existing.Status != "PUBLISHED" || existing.VersionId != existing.Playbook.CurrentPublishedVersionId
                        || !OnlyLacksControls(existing, contents[i]))
                    {
                        results.Add(new(entries[i].Key, ids[0], existing.Status, false));
                        continue;
                    }
                    var next = await playbooks.NewVersionAsync(actor, null, ids[0],
                        new(existing.VersionId, "Controles obligatorios por paso del catálogo de OpenIRP", existing.Playbook.Revision), ct);
                    next = await playbooks.UpdateAsync(actor, null, ids[0],
                        new(contents[i], "Controles obligatorios por paso del catálogo de OpenIRP", next.Playbook.Revision), ct);
                    next = await PublishAsync(actor, next, publicationJustification, ct);
                    results.Add(new(entries[i].Key, ids[0], next.Status, false, true));
                    continue;
                }
                // Each transition commits independently. A failed import leaves an auditable draft/review
                // for manual completion; rerunning never approves or overwrites preexisting content.
                var item = await playbooks.CreateAsync(actor, null, new(contents[i]), ct);
                item = await PublishAsync(actor, item, publicationJustification, ct);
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
