using System.Threading.RateLimiting;

namespace OpenIRP.Api.Services;

/// <summary>Fixed-window limit per client address, read from configuration with validated bounds.</summary>
public sealed record RateLimitSettings(int PermitLimit, TimeSpan Window)
{
    public static RateLimitSettings Read(IConfiguration configuration, string section, int permitLimit, int windowMinutes)
    {
        var permits = configuration.GetValue($"{section}:PermitLimit", permitLimit);
        var minutes = configuration.GetValue($"{section}:WindowMinutes", windowMinutes);
        // Misconfiguration fails at startup instead of silently disabling the protection.
        if (permits is < 1 or > 100000 || minutes is < 1 or > 1440)
            throw new InvalidOperationException($"{section} must define PermitLimit 1-100000 and WindowMinutes 1-1440.");
        return new(permits, TimeSpan.FromMinutes(minutes));
    }
}

/// <summary>Configured limits for the anonymous access routes; resolved once from DI so tests can override them.</summary>
public sealed record RateLimitPolicies(RateLimitSettings AccountAccess, RateLimitSettings Login)
{
    public static RateLimitPolicies From(IConfiguration configuration) => new(
        RateLimitSettings.Read(configuration, "RateLimiting:AccountAccess", permitLimit: 5, windowMinutes: 15),
        RateLimitSettings.Read(configuration, "RateLimiting:Login", permitLimit: 20, windowMinutes: 15));

    // RemoteIpAddress is already the gateway-declared client after UseForwardedHeaders.
    public static RateLimitPartition<string> PerClient(HttpContext context, Func<RateLimitPolicies, RateLimitSettings> select)
    {
        var settings = select(context.RequestServices.GetRequiredService<RateLimitPolicies>());
        return RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = settings.PermitLimit, Window = settings.Window, QueueLimit = 0 });
    }
}
