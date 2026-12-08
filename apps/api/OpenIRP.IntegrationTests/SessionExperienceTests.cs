using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private sealed class SessionClock : TimeProvider
    {
        private DateTimeOffset now=DateTimeOffset.UtcNow;
        public override DateTimeOffset GetUtcNow()=>now;
        public void Advance(TimeSpan span)=>now+=span;
    }
    private WebApplicationFactory<Program> SessionRuntime(SessionClock clock,int maximum=8)=>app.WithWebHostBuilder(b=>
    {
        b.ConfigureAppConfiguration((_,c)=>c.AddInMemoryCollection(new Dictionary<string,string?>{["Session:AbsoluteHours"]=maximum.ToString()}));
        b.ConfigureServices(s=>s.Configure<CookieAuthenticationOptions>(IdentityConstants.ApplicationScheme,o=>o.TimeProvider=clock));
    });

    [Fact,Trait("Feature","SessionExperience")]
    public async Task ActiveSessionRenewsButBackgroundReadsAndInactivityDoNot()
    {
        await Seed();var clock=new SessionClock();using var runtime=SessionRuntime(clock);
        using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
        var first=await client.GetFromJsonAsync<JsonElement>("/api/auth/session");
        clock.Advance(TimeSpan.FromMinutes(20));var passive=await client.GetFromJsonAsync<JsonElement>("/api/auth/session");
        Assert.Equal(first.GetProperty("expiresAt").GetDateTimeOffset(),passive.GetProperty("expiresAt").GetDateTimeOffset());
        var response=await client.PostAsJsonAsync("/api/auth/session/activity",new{});Assert.Equal(HttpStatusCode.OK,response.StatusCode);
        var active=await response.Content.ReadFromJsonAsync<JsonElement>();Assert.True(active.GetProperty("expiresAt").GetDateTimeOffset()>first.GetProperty("expiresAt").GetDateTimeOffset());
        Assert.Equal(first.GetProperty("absoluteExpiresAt").GetDateTimeOffset(),active.GetProperty("absoluteExpiresAt").GetDateTimeOffset());
        clock.Advance(TimeSpan.FromMinutes(20));Assert.Equal(HttpStatusCode.OK,(await client.GetAsync("/api/auth/session")).StatusCode);
        clock.Advance(TimeSpan.FromMinutes(11));Assert.Equal(HttpStatusCode.Unauthorized,(await client.GetAsync("/api/auth/session")).StatusCode);
    }

    [Fact,Trait("Feature","SessionExperience")]
    public async Task ActivityCannotPassAbsoluteLifetimeAndRequiresCsrf()
    {
        await Seed();var clock=new SessionClock();using var runtime=SessionRuntime(clock,1);
        using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
        client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync("/api/auth/session/activity",new{})).StatusCode);await Csrf(client);
        for(var i=0;i<2;i++){clock.Advance(TimeSpan.FromMinutes(20));Assert.Equal(HttpStatusCode.OK,(await client.PostAsJsonAsync("/api/auth/session/activity",new{})).StatusCode);}
        clock.Advance(TimeSpan.FromMinutes(21));Assert.Equal(HttpStatusCode.Unauthorized,(await client.GetAsync("/api/auth/session")).StatusCode);
    }

    [Fact,Trait("Feature","SessionExperience")]
    public async Task RevokedIdentityCannotRenewAndAnonymousSessionIsRejected()
    {
        var seed=await Seed();using var anonymous=Client();Assert.Equal(HttpStatusCode.Unauthorized,(await anonymous.GetAsync("/api/auth/session")).StatusCode);
        using var client=Client();await Login(client,"alpha");
        await InScope(async(_,db)=>{(await db.Users.SingleAsync(u=>u.Id==seed.Admin)).SecurityStamp=Guid.NewGuid().ToString();await db.SaveChangesAsync();return true;});
        Assert.Equal(HttpStatusCode.Unauthorized,(await client.PostAsJsonAsync("/api/auth/session/activity",new{})).StatusCode);
    }

    [Fact,Trait("Feature","SessionExperience")]
    public async Task SameCiaLevelsCanBeRatifiedWithAnAuditedReason()
    {
        var seed=await Seed();var category=await IncidentCategoryId();
        var incident=await Incidents(s=>s.CreateAsync(seed.Admin,seed.Org.Id,new(category,"Revisión CIA",null)));
        var first=await Incidents(s=>s.AssessImpactAsync(seed.Admin,seed.Org.Id,incident.Id,new(null,null,null,"Primera evaluación pendiente",incident.Revision)));
        var repeated=await Incidents(s=>s.AssessImpactAsync(seed.Admin,seed.Org.Id,incident.Id,new(null,null,null,"Se confirman los datos aún desconocidos",first.Revision)));
        Assert.Equal(first.Revision+1,repeated.Revision);Assert.Null(repeated.Severity);Assert.False(repeated.IsImpactAssessmentComplete);
        Assert.Equal(2,await InScope((_,db)=>db.IncidentEvents.CountAsync(e=>e.IncidentId==incident.Id&&e.Action=="IMPACT_ASSESSED")));
    }

    [Fact,Trait("Feature","SessionExperience")]
    public async Task ExposedMaintainersKeepGlobalAndTenantAuthorization()
    {
        var seed=await Seed();using var admin=Client();await Login(admin,"alpha");
        var body=new{code="TEST_ENTRY",name="Entrada de prueba",category="TEST",description="Sintético"};
        Assert.Equal(HttpStatusCode.Forbidden,(await admin.PostAsJsonAsync("/api/catalogs/capabilities",body)).StatusCode);
        Assert.Equal(HttpStatusCode.OK,(await admin.GetAsync("/api/catalogs/capabilities?includeInactive=true")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,(await admin.GetAsync("/api/platform/playbooks")).StatusCode);
        using var platform=Client();await Login(platform,"platform");
        Assert.Equal(HttpStatusCode.Created,(await platform.PostAsJsonAsync("/api/catalogs/capabilities",body)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,(await platform.GetAsync($"/api/organizations/{seed.Org.Id}/assets")).StatusCode);
        Assert.Equal(HttpStatusCode.OK,(await platform.GetAsync("/api/platform/playbooks")).StatusCode);
    }
}
