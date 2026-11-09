using System.Net;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    [Theory, Trait("Feature", "SessionCookieRecovery")]
    [InlineData("inactive")]
    [InlineData("stamp")]
    [InlineData("lockout")]
    public async Task InvalidSessionCookieIsExpiredBeforeAnExplicitFreshLogin(string change)
    {
        var seed = await Seed();
        using var client = Client();
        await Login(client, "alpha");
        var cookieName = app.Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>()
            .Get(IdentityConstants.ApplicationScheme).Cookie.Name!;
        await InScope(async (_, db) =>
        {
            var user = await db.Users.SingleAsync(u => u.Id == seed.Admin);
            if (change == "inactive") user.IsActive = false;
            else if (change == "stamp") user.SecurityStamp = Guid.NewGuid().ToString();
            else user.LockoutEnd = DateTimeOffset.UtcNow.AddMinutes(5);
            await db.SaveChangesAsync();
            return true;
        });
        var rejected = await client.GetAsync("/api/organizations");
        Assert.Equal(HttpStatusCode.Unauthorized, rejected.StatusCode);
        Assert.True(rejected.Headers.TryGetValues("Set-Cookie", out var cookies));
        var expired = Assert.Single(cookies!, c => c.StartsWith(cookieName + "=;", StringComparison.Ordinal));
        Assert.Contains("expires=", expired, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", expired, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("httponly", expired, StringComparison.OrdinalIgnoreCase);
        // The retired cookie must no longer poison the anonymous CSRF request.
        await Csrf(client);
        await InScope(async (_, db) =>
        {
            var user = await db.Users.SingleAsync(u => u.Id == seed.Admin);
            user.IsActive = true;
            user.LockoutEnd = null;
            await db.SaveChangesAsync();
            return true;
        });
        await Login(client, "alpha");
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/organizations")).StatusCode);
    }
}
