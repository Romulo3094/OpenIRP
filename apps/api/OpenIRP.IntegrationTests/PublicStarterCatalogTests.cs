using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using OpenIRP.Application.Playbooks;
using OpenIRP.Infrastructure.Persistence;
using OpenIRP.Infrastructure.Playbooks;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private async Task<IReadOnlyList<PublicPlaybookCatalogInstaller.Result>> InstallCatalog(Guid actor, string reason = "Instalación revisada para pruebas")
    {
        using var scope = app.Services.CreateScope();
        return await new PublicPlaybookCatalogInstaller(scope.ServiceProvider.GetRequiredService<OpenIrpDbContext>(),
            scope.ServiceProvider.GetRequiredService<IPlaybookDraftService>(),
            scope.ServiceProvider.GetRequiredService<OpenIRP.Application.Inventory.IInventoryService>()).InstallAsync(actor, reason);
    }

    [Fact, Trait("Feature", "PublicStarterCatalog")]
    public async Task StarterCatalogProposalContextsAllowAllFourFullPublishedTemplates()
    {
        var seed = await Seed(); var installed = await InstallCatalog(seed.Platform);
        foreach (var entry in installed)
        {
            var source = await Playbooks(s => s.CurrentAsync(seed.Admin, null, entry.PlaybookId));
            var incident = await Incidents(s => s.CreateAsync(seed.Admin, seed.Org.Id,
                new(source.Playbook.CategoryId, "Consulta sintética de catálogo", null)));
            var context = await Ai(app, s => s.ProposalContextAsync(seed.Admin, seed.Org.Id, incident.Id,
                source.Playbook.Id, source.VersionId));
            Assert.Equal(6, context.Input.Steps.Count);
            Assert.Equal(5, context.Input.Dependencies.Count);
            Assert.Equal(source.Requirements.Count, context.Input.Requirements.Count);
            Assert.True(OpenIRP.Infrastructure.Assistance.OllamaLocalAssistant.FitsProposalBudget(context.Input));
            Assert.False(context.AuthorizesExecution); Assert.False(context.AuthorizesPublication);
        }
    }

    [Fact, Trait("Feature", "PublicStarterCatalog")]
    public async Task StarterCatalogPublishesFourAttributedGuidesThroughAuditedReviews()
    {
        var seed = await Seed();
        var result = await InstallCatalog(seed.Platform);
        Assert.Equal(4, result.Count);
        Assert.All(result, r => { Assert.True(r.Created); Assert.Equal("PUBLISHED", r.Status); });
        var categories = await InScope((_, db) => db.IncidentCategories.ToDictionaryAsync(c => c.Id, c => c.Code));
        var expected = new[] { "PHISHING", "ACCOUNT_COMPROMISE", "RANSOMWARE", "MALWARE" };
        for (var i = 0; i < result.Count; i++)
        {
            var item = await Playbooks(s => s.CurrentAsync(seed.Admin, null, result[i].PlaybookId));
            Assert.Equal(expected[i], categories[item.Playbook.CategoryId]);
            Assert.Equal("PUBLIC", item.Playbook.Visibility);
            Assert.Equal(3, item.Playbook.Revision);
            Assert.Equal(6, item.Steps.Count);
            Assert.Equal(5, item.Dependencies.Count);
            Assert.All(item.Steps, s => Assert.True(s.RequiresEvidence));
            Assert.Contains(item.Steps, s => s.RequiresApproval);
            Assert.Contains(i < 3 ? "CERT Société Générale" : "NIST SP 800-83", item.Instructions);
            Assert.Contains("https://creativecommons.org/licenses/by/3.0/", item.Instructions);
            var reviews = await Playbooks(s => s.ReviewsAsync(seed.Platform, null, item.Playbook.Id));
            Assert.Equal(new[] { "SUBMITTED", "PUBLISHED" }, reviews.Select(r => r.Action));
            Assert.True(reviews[1].SelfApproval);
            Assert.Equal(reviews[0].ContentHash, reviews[1].ContentHash);
        }
        Assert.Equal(12, await InScope((_, db) => db.AuditEvents.CountAsync(e => e.Action.StartsWith("playbook."))));
        Assert.Equal(4, (await Playbooks(s => s.ListCurrentAsync(seed.Admin, null))).Items.Count);
        Assert.Empty((await Playbooks(s => s.ListAsync(seed.Admin, seed.Org.Id))).Items);
    }

    [Fact, Trait("Feature", "PublicStarterCatalog")]
    public async Task StarterCatalogRejectsTenantAdministratorsAndMissingJustificationWithoutWrites()
    {
        var seed = await Seed();
        await Rejected(403, () => InstallCatalog(seed.Admin));
        await Rejected(403, () => InstallCatalog(Guid.NewGuid()));
        await Rejected(400, () => InstallCatalog(seed.Platform, " "));
        Assert.Equal(0, await InScope((_, db) => db.Playbooks.CountAsync()));
    }

    [Fact, Trait("Feature", "PublicStarterCatalog")]
    public async Task StarterCatalogRerunDoesNotOverwriteEditsOrResurrectWithdrawnPublications()
    {
        var seed = await Seed(); var first = await InstallCatalog(seed.Platform);
        var item = await Playbooks(s => s.CurrentAsync(seed.Platform, null, first[0].PlaybookId));
        var withdrawn = await Playbooks(s => s.WithdrawAsync(seed.Platform, null, item.Playbook.Id, item.VersionId,
            new("Retiro administrativo", item.Playbook.Revision)));
        var draft = await Playbooks(s => s.NewVersionAsync(seed.Platform, null, item.Playbook.Id,
            new(item.VersionId, "Personalización local", withdrawn.Playbook.Revision)));
        draft = await Playbooks(s => s.UpdateAsync(seed.Platform, null, item.Playbook.Id,
            new(ContentForTest(draft) with { Title = "Guía local revisada", Instructions = "Contenido local sin marcador" }, "Edición local", draft.Playbook.Revision)));
        var countBefore = await InScope((_, db) => db.AuditEvents.CountAsync());
        var second = await InstallCatalog(seed.Platform);
        Assert.All(second, r => Assert.False(r.Created));
        Assert.Equal(first.Select(r => r.PlaybookId), second.Select(r => r.PlaybookId));
        Assert.Equal("DRAFT", second[0].Status);
        Assert.Equal(4, await InScope((_, db) => db.Playbooks.CountAsync()));
        Assert.Equal(countBefore, await InScope((_, db) => db.AuditEvents.CountAsync()));
        var retained = await Playbooks(s => s.GetAsync(seed.Platform, null, item.Playbook.Id));
        Assert.Equal("Guía local revisada", retained.Playbook.Title);
        Assert.Equal("Contenido local sin marcador", retained.Instructions);
        Assert.Null(retained.Playbook.CurrentPublishedVersionId);
    }

    [Fact, Trait("Feature", "PublicStarterCatalog")]
    public async Task StarterCatalogPreflightsAllReferencesBeforeWritingAndReleasesItsGateOnFailure()
    {
        var seed = await Seed();
        await InScope(async (_, db) => { (await db.CapabilityCatalog.SingleAsync(c => c.Code == "BACKUPS")).IsActive = false; await db.SaveChangesAsync(); return true; });
        await Rejected(409, () => InstallCatalog(seed.Platform), "starter_catalog_reference_unavailable");
        Assert.Equal(0, await InScope((_, db) => db.Playbooks.CountAsync()));
        await InScope(async (_, db) => { (await db.CapabilityCatalog.SingleAsync(c => c.Code == "BACKUPS")).IsActive = true; await db.SaveChangesAsync(); return true; });
        Assert.Equal(4, (await InstallCatalog(seed.Platform)).Count);
    }

    [Fact, Trait("Feature", "PublicStarterCatalog")]
    public async Task StarterCatalogConcurrentInstallersCannotDuplicateEntries()
    {
        var seed = await Seed();
        var connectionString = await InScope((_, db) => Task.FromResult(db.Database.GetConnectionString()));
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var gate = new NpgsqlCommand("SELECT pg_advisory_lock(1869636978, 27)", connection);
        await gate.ExecuteNonQueryAsync();
        try { await Rejected(409, () => InstallCatalog(seed.Platform), "catalog_installation_in_progress"); }
        finally { await using var unlock = new NpgsqlCommand("SELECT pg_advisory_unlock(1869636978, 27)", connection); await unlock.ExecuteNonQueryAsync(); }
        async Task<int> Attempt()
        {
            try { await InstallCatalog(seed.Platform); return 200; }
            catch (OpenIRP.Application.Identity.IdentityOperationException e) { Assert.Equal("catalog_installation_in_progress", e.Code); return e.StatusCode; }
        }
        var statuses = await Task.WhenAll(Attempt(), Attempt());
        Assert.Contains(200, statuses);
        var final = await InstallCatalog(seed.Platform);
        Assert.All(final, r => Assert.False(r.Created));
        Assert.Equal(4, await InScope((_, db) => db.Playbooks.CountAsync()));
    }
}
