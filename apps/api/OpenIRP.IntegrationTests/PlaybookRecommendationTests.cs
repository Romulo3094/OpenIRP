using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Incidents;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Domain.Playbooks;
using Xunit;
namespace OpenIRP.IntegrationTests;
public sealed partial class IdentityAdministrationTests
{
    private async Task<PlaybookDraftItem> RecommendationCandidate(Guid actor, Guid? organization,
        string title, IReadOnlyList<PlaybookRequirementInput> requirements)
    {
        var content = (await DraftContent()) with { Title = title, Requirements = requirements };
        var draft = await Playbooks(s => s.CreateAsync(actor, organization, new(content)));
        return await DecidePlaybook(actor, organization, await SubmitPlaybook(actor, organization, draft));
    }

    [Theory, Trait("Feature", "PlaybookRecommendations")]
    [InlineData(PlaybookRequirementLevel.Required)]
    [InlineData(PlaybookRequirementLevel.Recommended)]
    public async Task RecommendationsExcludeEveryInactiveReferenceEvenWhenRecommended(PlaybookRequirementLevel level)
    {
        var seed = await Seed();
        var capability = await InScope((_, db) => db.CapabilityCatalog.SingleAsync(c => c.Code == "ENDPOINT_PROTECTION"));
        var blocked = await RecommendationCandidate(seed.Platform, null, "A inactiva", [new(capability.Id, null, level)]);
        var safe = await RecommendationCandidate(seed.Platform, null, "Z vigente", []);
        await InScope(async (_, db) => { (await db.CapabilityCatalog.SingleAsync(c => c.Id == capability.Id)).IsActive = false; return await db.SaveChangesAsync(); });
        var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, await NewIncident()));
        var selected = Assert.Single((await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id))).Items);
        Assert.Equal(safe.Playbook.Id, selected.PlaybookId);
        Assert.NotEqual(blocked.Playbook.Id, selected.PlaybookId);
    }

    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationsOrderGapsUnknownsAndStableTitlesAcrossCandidates()
    {
        var seed = await Seed();
        var staff = await InScope((_, db) => db.CapabilityCatalog.SingleAsync(c => c.Code == "IT_STAFF"));
        var backups = await InScope((_, db) => db.CapabilityCatalog.SingleAsync(c => c.Code == "BACKUPS"));
        var z = await RecommendationCandidate(seed.Platform, null, "Z disponible", [new(staff.Id, null, PlaybookRequirementLevel.Required)]);
        var a = await RecommendationCandidate(seed.Platform, null, "A respaldo", [new(backups.Id, null, PlaybookRequirementLevel.Required)]);
        var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, await NewIncident()));
        async Task Assess(Guid capability, CapabilityAvailability availability)
        {
            var caps = await Incidents(s => s.CapabilitiesAsync(seed.Admin, seed.Org.Id, incident.Id));
            var cap = caps.Items.Single(c => c.CapabilityId == capability);
            await Incidents(s => s.AssessCapabilityAsync(seed.Admin, seed.Org.Id, incident.Id, capability,
                new(availability, "Declaración sintética", "Prueba de orden", caps.IncidentRevision, cap.OrganizationCapabilityRevision, cap.CatalogRevision)));
        }
        async Task Check(Guid first, Guid second)
        {
            var rows = (await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id))).Items;
            Assert.Equal(new[] { first, second }, rows.Select(r => r.PlaybookId));
            Assert.Equal(new[] { 1, 2 }, rows.Select(r => r.Rank));
            Assert.Equal(rows.Select(r => r.PlaybookId), (await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id))).Items.Select(r => r.PlaybookId));
        }
        await Assess(staff.Id, CapabilityAvailability.Available); await Check(z.Playbook.Id, a.Playbook.Id);
        await Assess(backups.Id, CapabilityAvailability.Unavailable); await Check(z.Playbook.Id, a.Playbook.Id);
        await Assess(backups.Id, CapabilityAvailability.Available); await Check(a.Playbook.Id, z.Playbook.Id);
    }

    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationsExcludePrivatePublicationsOfOtherTenants()
    {
        var seed = await Seed();
        var beta = await Act(s => s.CreateOrganizationAsync(seed.Platform, new("Beta", "beta", "CL", Account("beta"))));
        var betaActor = await InScope((_, db) => db.OrganizationMemberships.Where(m => m.OrganizationId == beta.Id).Select(m => m.UserId).SingleAsync());
        var pub = await RecommendationCandidate(seed.Platform, null, "Pública", []);
        var alphaPrivate = await RecommendationCandidate(seed.Admin, seed.Org.Id, "Alpha", []);
        var betaPrivate = await RecommendationCandidate(betaActor, beta.Id, "Beta", []);
        var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, await NewIncident()));
        var rows = (await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id))).Items;
        Assert.Equal(2, rows.Count); Assert.Contains(rows, r => r.PlaybookId == pub.Playbook.Id);
        Assert.Contains(rows, r => r.PlaybookId == alphaPrivate.Playbook.Id);
        Assert.DoesNotContain(rows, r => r.PlaybookId == betaPrivate.Playbook.Id);
        await Rejected(403, () => Incidents(s => s.RecommendPlaybooksAsync(betaActor, seed.Org.Id, incident.Id)));
    }

    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationsRespectSecurityHoldsInheritedFromPublishedCloneSources()
    {
        var source = await ExecutionSeed();
        var clone = await Playbooks(s => s.CloneAsync(source.Admin, source.Org, CloneRequest(source.Playbook)));
        clone = await DecidePlaybook(source.Admin, source.Org, await SubmitPlaybook(source.Admin, source.Org, clone));
        Assert.Contains((await Incidents(s => s.RecommendPlaybooksAsync(source.Admin, source.Org, source.Incident.Id))).Items, x => x.VersionId == clone.VersionId);
        await HoldVersion(source);
        Assert.DoesNotContain((await Incidents(s => s.RecommendPlaybooksAsync(source.Admin, source.Org, source.Incident.Id))).Items, x => x.VersionId == clone.VersionId);
    }
    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationsAreDeterministicReadOnlyAndKeepUnknownRequirements()
    {
        var seed = await Seed(); await InstallCatalog(seed.Platform);
        var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, new(await IncidentCategoryId(), "Caso sintético", null)));
        var first = await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id));
        var second = await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id));
        var selected = Assert.Single(first.Items);
        Assert.Equal(selected.PlaybookId, Assert.Single(second.Items).PlaybookId);
        Assert.Equal(1, selected.Rank); Assert.False(first.AuthorizesExecution);
        Assert.Equal(RequiredCapabilityCoverage.Unknown, selected.RequiredCoverage);
        Assert.All(selected.Requirements, r => Assert.Equal(CapabilityRequirementCoverage.Unknown, r.Coverage));
        Assert.Equal(incident.Revision, first.IncidentRevision);
        Assert.Equal(incident.Revision, (await Incidents(s => s.GetAsync(seed.Admin, seed.Org.Id, incident.Id))).Revision);
        Assert.Equal(0, await InScope((_, db) => db.PlaybookExecutions.CountAsync()));
    }
    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationsRespectTenantAndPlatformHasNoImplicitAccess()
    {
        var seed = await Seed(); var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, await NewIncident()));
        await Rejected(403, () => Incidents(s => s.RecommendPlaybooksAsync(seed.Platform, seed.Org.Id, incident.Id)));
        await Rejected(403, () => Incidents(s => s.RecommendPlaybooksAsync(Guid.NewGuid(), seed.Org.Id, incident.Id)));
        await Rejected(404, () => Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, Guid.NewGuid())));
    }
    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationsExcludeWithdrawnAndSecurityHeldVersions()
    {
        var seed = await Seed(); var catalog = await InstallCatalog(seed.Platform);
        var source = await Playbooks(s => s.CurrentAsync(seed.Platform, null, catalog[0].PlaybookId));
        var incident = await Incidents(s => s.CreateAsync(seed.Admin, seed.Org.Id, new(source.Playbook.CategoryId, "Caso sintético", null)));
        await Playbooks(s => s.WithdrawAsync(seed.Platform, null, source.Playbook.Id, source.VersionId, new("Retiro de prueba", source.Playbook.Revision)));
        Assert.Empty((await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id))).Items);
    }
    [Fact, Trait("Feature", "PlaybookRecommendations")]
    public async Task RecommendationEndpointRequiresSessionAndReturnsAuthorizedSnapshot()
    {
        var seed = await Seed(); await InstallCatalog(seed.Platform);
        var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, await NewIncident()));
        var route = $"/api/organizations/{seed.Org.Id}/incidents/{incident.Id}/playbook-recommendations";
        using var anon = Client();
        Assert.Equal(System.Net.HttpStatusCode.Unauthorized, (await anon.GetAsync(route)).StatusCode);
        using var admin = Client(); await Login(admin, "alpha");
        Assert.Equal(System.Net.HttpStatusCode.OK, (await admin.GetAsync(route)).StatusCode);
    }
    [Theory, Trait("Feature", "PlaybookRecommendations")]
    [InlineData(CapabilityAvailability.Available, RequiredCapabilityCoverage.DeclaredAvailable)]
    [InlineData(CapabilityAvailability.Unavailable, RequiredCapabilityCoverage.Gaps)]
    [InlineData(CapabilityAvailability.Unknown, RequiredCapabilityCoverage.Unknown)]
    public async Task RecommendationsPreserveDeclaredCoverage(CapabilityAvailability availability, RequiredCapabilityCoverage expected)
    {
        var seed = await Seed(); await InstallCatalog(seed.Platform);
        var incident = await Incidents(async s => await s.CreateAsync(seed.Admin, seed.Org.Id, await NewIncident()));
        var caps = await Incidents(s => s.CapabilitiesAsync(seed.Admin, seed.Org.Id, incident.Id));
        var cap = caps.Items.Single(c => c.Code == "IT_STAFF");
        await Incidents(s => s.AssessCapabilityAsync(seed.Admin, seed.Org.Id, incident.Id, cap.CapabilityId,
            new(availability, "Declaración sintética", "Evaluación de prueba", incident.Revision, cap.OrganizationCapabilityRevision, cap.CatalogRevision)));
        var item = Assert.Single((await Incidents(s => s.RecommendPlaybooksAsync(seed.Admin, seed.Org.Id, incident.Id))).Items);
        Assert.Equal(expected, item.RequiredCoverage);
    }
}

