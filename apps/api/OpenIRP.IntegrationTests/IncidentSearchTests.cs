using System.Net;
using System.Net.Http.Json;
using OpenIRP.Application.Incidents;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    [Fact,Trait("Feature","IncidentSearch")]
    public async Task SearchTotalsCoverAllPagesAndFiltersDoNotLeakOtherOrganizations()
    {
        var seed=await Seed();var first=await RegisterIncident(seed.Admin,seed.Org.Id);
        await RegisterIncident(seed.Admin,seed.Org.Id);await RegisterIncident(seed.Admin,seed.Org.Id);
        var assigned=await Incidents(s=>s.AssignAsync(seed.Admin,seed.Org.Id,first.Id,new(seed.Membership,"Asignación comprobada",first.Revision)));
        var page=await Incidents(s=>s.SearchAsync(seed.Admin,seed.Org.Id,new(Limit:1)));
        Assert.Single(page.Items);Assert.Equal(3,page.Totals.Count);Assert.Equal(3,page.Totals.Pending);Assert.Equal(1,page.NextSkip);
        var mine=await Incidents(s=>s.SearchAsync(seed.Admin,seed.Org.Id,new(Mine:true)));
        Assert.Equal(first.Id,Assert.Single(mine.Items).Id);Assert.Equal(1,mine.Totals.Count);
        var high=await Incidents(s=>s.SearchAsync(seed.Admin,seed.Org.Id,new(Severity:"High")));Assert.Empty(high.Items);Assert.Equal(0,high.Totals.Count);
        var literal=await Incidents(s=>s.SearchAsync(seed.Admin,seed.Org.Id,new(Text:"%_")));Assert.Empty(literal.Items);
        await Rejected(403,()=>Incidents(s=>s.SearchAsync(seed.Platform,seed.Org.Id,new())));
        await Rejected(400,()=>Incidents(s=>s.SearchAsync(seed.Admin,seed.Org.Id,new(Status:"invented"))));
        using var anonymous=Client();Assert.Equal(HttpStatusCode.Unauthorized,(await anonymous.GetAsync($"/api/organizations/{seed.Org.Id}/incidents/search")).StatusCode);
        using var client=Client();await Login(client,"alpha");
        var response=await client.GetFromJsonAsync<IncidentSearchResult>($"/api/organizations/{seed.Org.Id}/incidents/search?limit=1&mine=true");
        Assert.NotNull(response);Assert.Equal(seed.Org.Id,response.OrganizationId);Assert.Equal(1,response.Totals.Count);
    }
}
