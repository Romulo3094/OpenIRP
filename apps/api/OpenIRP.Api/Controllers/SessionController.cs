using System.Globalization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace OpenIRP.Api.Controllers;

public static class LocalSessionPolicy
{
    public const string Started = "openirp.session.started";
    public static TimeSpan Idle(IConfiguration config) => TimeSpan.FromMinutes(Math.Clamp(config.GetValue("Session:IdleMinutes", 30), 5, 120));
    public static TimeSpan Maximum(IConfiguration config) => TimeSpan.FromHours(Math.Clamp(config.GetValue("Session:AbsoluteHours", 8), 1, 24));
    public static DateTimeOffset Start(AuthenticationProperties properties) =>
        properties.Items.TryGetValue(Started, out var text) && DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var value)
            ? value : properties.IssuedUtc ?? DateTimeOffset.MinValue;
}

[Authorize, ApiController, Route("api/auth/session")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SessionController(IConfiguration config, IOptionsMonitor<CookieAuthenticationOptions> options) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Read() => await Current(false);
    // CSRF-protected explicit activity. Passive reads never renew the ticket.
    [HttpPost("activity")]
    public async Task<IActionResult> Activity() => await Current(true);
    private async Task<IActionResult> Current(bool renew)
    {
        var result = await HttpContext.AuthenticateAsync(IdentityConstants.ApplicationScheme);
        if (!result.Succeeded || result.Properties is null || result.Principal is null) return Unauthorized();
        var now = (options.Get(IdentityConstants.ApplicationScheme).TimeProvider ?? TimeProvider.System).GetUtcNow();
        var started = LocalSessionPolicy.Start(result.Properties);
        var maximum = started + LocalSessionPolicy.Maximum(config);
        if (maximum <= now || result.Properties.ExpiresUtc <= now)
        { await HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme); return Unauthorized(); }
        if (renew)
        {
            result.Properties.Items[LocalSessionPolicy.Started] = started.ToString("O", CultureInfo.InvariantCulture);
            result.Properties.IssuedUtc = now;
            result.Properties.ExpiresUtc = now + LocalSessionPolicy.Idle(config) < maximum ? now + LocalSessionPolicy.Idle(config) : maximum;
            await HttpContext.SignInAsync(IdentityConstants.ApplicationScheme, result.Principal, result.Properties);
        }
        return Ok(new { expiresAt = result.Properties.ExpiresUtc, absoluteExpiresAt = maximum, idleMinutes = LocalSessionPolicy.Idle(config).TotalMinutes });
    }
}
