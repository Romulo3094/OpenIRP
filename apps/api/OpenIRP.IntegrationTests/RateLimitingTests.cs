using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OpenIRP.Domain.Entities;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    // TestServer has no socket; this fixes the peer address the API sees, before forwarded headers are applied.
    private sealed class PeerAddress(IPAddress address) : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => builder =>
        {
            builder.Use((context, following) => { context.Connection.RemoteIpAddress = address; return following(); });
            next(builder);
        };
    }

    private WebApplicationFactory<Program> Limited(string section, int permits, IPAddress peer) => app.WithWebHostBuilder(b =>
    {
        b.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(
            new Dictionary<string, string?> { [$"RateLimiting:{section}:PermitLimit"] = permits.ToString() }));
        b.ConfigureServices(s => s.AddSingleton<IStartupFilter>(new PeerAddress(peer)));
    });

    private static async Task<HttpStatusCode> Post(HttpClient client, string path, object body, string forwardedFor)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
        request.Headers.Add("X-Forwarded-For", forwardedFor);
        return (await client.SendAsync(request)).StatusCode;
    }

    private static object WrongLogin(string email) => new { Email = email, Password = "Wrong-Password!2026" };

    [Fact, Trait("Feature", "RateLimiting")]
    public async Task LoginLimitIsCountedPerClientDeclaredByTheLocalGateway()
    {
        await Seed();
        using var runtime = Limited("Login", 2, IPAddress.Loopback);
        using var client = runtime.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        await Csrf(client);
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.1"));
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.1"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.1"));
        // Another client behind the same gateway keeps its own quota, and an unknown account answers like a wrong password.
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(client, "/api/auth/login", WrongLogin("absent@example.test"), "198.51.100.2"));
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.2"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await Post(client, "/api/auth/login", WrongLogin("absent@example.test"), "198.51.100.2"));
    }

    [Fact, Trait("Feature", "RateLimiting")]
    public async Task UntrustedPeerCannotChooseItsRateLimitPartition()
    {
        await Seed();
        using var runtime = Limited("Login", 2, IPAddress.Parse("203.0.113.9"));
        using var client = runtime.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        await Csrf(client);
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.1"));
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.2"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await Post(client, "/api/auth/login", WrongLogin(Account("alpha").Email), "198.51.100.3"));
    }

    [Fact, Trait("Feature", "RateLimiting")]
    public async Task AccountAccessLimitNoLongerSharesOneQuotaForEveryUser()
    {
        await Seed();
        using var runtime = Limited("AccountAccess", 1, IPAddress.Loopback);
        using var client = runtime.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        await Csrf(client);
        var body = new { email = "alpha@example.test" };
        Assert.Equal(HttpStatusCode.Accepted, await Post(client, "/api/access/recover", body, "198.51.100.1"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await Post(client, "/api/access/recover", body, "198.51.100.1"));
        Assert.Equal(HttpStatusCode.Accepted, await Post(client, "/api/access/recover", body, "198.51.100.2"));
    }

    [Fact, Trait("Feature", "RateLimiting")]
    public void InvalidRateLimitConfigurationStopsStartup()
    {
        using var runtime = app.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, c) => c.AddInMemoryCollection(
            new Dictionary<string, string?> { ["RateLimiting:Login:PermitLimit"] = "0" })));
        Assert.Throws<InvalidOperationException>(() => runtime.CreateClient());
    }

    [Fact, Trait("Feature", "AccountAccess")]
    public async Task InvitationsAreListedNewestFirstWithStablePages()
    {
        var seed = await Seed();
        var mail = new TestMail();
        using var runtime = MailRuntime(mail);
        var older = await Access(runtime, s => s.IssueAsync(seed.Admin, seed.Org.Id, new("older@example.test", OrganizationRole.Viewer, "Primera incorporación")));
        var newer = await Access(runtime, s => s.IssueAsync(seed.Admin, seed.Org.Id, new("newer@example.test", OrganizationRole.Analyst, "Segunda incorporación")));
        var all = await Access(runtime, s => s.ListAsync(seed.Admin, seed.Org.Id));
        Assert.Equal([newer.Invitation.Id, older.Invitation.Id], all.Items.Select(i => i.Id).ToArray());
        var first = await Access(runtime, s => s.ListAsync(seed.Admin, seed.Org.Id, 0, 1));
        var second = await Access(runtime, s => s.ListAsync(seed.Admin, seed.Org.Id, 1, 1));
        Assert.Equal(newer.Invitation.Id, Assert.Single(first.Items).Id);
        Assert.Equal(1, first.NextSkip);
        Assert.Equal(older.Invitation.Id, Assert.Single(second.Items).Id);
        Assert.Null(second.NextSkip);
    }
}
