using OpenIRP.Application.Incidents;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using OpenIRP.Infrastructure.Incidents;
using OpenIRP.Application.Inventory;
using OpenIRP.Infrastructure.Inventory;
using OpenIRP.Application.Audit;
using OpenIRP.Infrastructure.Audit;
using System.Net;
using System.Security.Claims;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.HttpOverrides;
using OpenIRP.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Identity;
using OpenIRP.Infrastructure.Identity;
using OpenIRP.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddKeyPerFile("/run/secrets",optional:true);
if(builder.Configuration["DataProtection:KeysPath"] is string keysPath)
    builder.Services.AddDataProtection().SetApplicationName("OpenIRP").PersistKeysToFileSystem(new DirectoryInfo(keysPath));
builder.Services.AddScoped<OpenIRP.Application.Playbooks.IPlaybookDraftService, OpenIRP.Infrastructure.Playbooks.PlaybookDraftService>();
builder.Services.AddControllersWithViews(options => options.Filters.Add(new AutoValidateAntiforgeryTokenAttribute()))
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
// OpenAPI uses HTTP JSON options; keep its enum schemas aligned with MVC responses.
builder.Services.Configure<Microsoft.AspNetCore.Http.Json.JsonOptions>(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddOpenApi();
builder.Services.AddAntiforgery(o => o.HeaderName = "X-CSRF-TOKEN");
builder.Services.AddDbContext<OpenIrpDbContext>((services, options) =>
{
    var connectionString = services.GetRequiredService<IConfiguration>().GetConnectionString("OpenIRP")
        ?? throw new InvalidOperationException("Configure ConnectionStrings:OpenIRP using user-secrets or an environment variable.");
    options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention();
});
builder.Services.AddIdentityCore<ApplicationUser>(options =>
    {
        options.User.RequireUniqueEmail = true;
        options.SignIn.RequireConfirmedEmail = true;
        options.Password.RequiredLength = 12;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<OpenIrpDbContext>()
    .AddSignInManager()
    .AddDefaultTokenProviders();
builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.ExpireTimeSpan = OpenIRP.Api.Controllers.LocalSessionPolicy.Idle(builder.Configuration);
    options.Events.OnSigningIn = context =>
    {
        if (!context.Properties.Items.ContainsKey(OpenIRP.Api.Controllers.LocalSessionPolicy.Started))
            context.Properties.Items[OpenIRP.Api.Controllers.LocalSessionPolicy.Started] = (context.Options.TimeProvider ?? TimeProvider.System).GetUtcNow().ToString("O", System.Globalization.CultureInfo.InvariantCulture);
        return Task.CompletedTask;
    };
    var validateIdentity = options.Events.OnValidatePrincipal;
    options.Events.OnValidatePrincipal = async context =>
    {
        if (validateIdentity is not null) await validateIdentity(context);
        // Identity validation may request a refresh; only the explicit activity route renews this session.
        context.ShouldRenew = false;
        if (context.Principal?.Identity?.IsAuthenticated == true &&
            OpenIRP.Api.Controllers.LocalSessionPolicy.Start(context.Properties) + OpenIRP.Api.Controllers.LocalSessionPolicy.Maximum(builder.Configuration) <= (context.Options.TimeProvider ?? TimeProvider.System).GetUtcNow())
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutAsync(IdentityConstants.ApplicationScheme);
        }
    };
    options.SlidingExpiration = false;
    options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
    options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
});
builder.Services.AddAuthorization();
builder.Services.AddScoped<IIdentityAdministration, IdentityAdministration>();
builder.Services.AddScoped<AuditContext>();
builder.Services.AddScoped<AuditRecorder>();
builder.Services.AddScoped<IAuditReader, AuditReader>();
builder.Services.AddScoped<IInventoryService, InventoryService>();
builder.Services.AddScoped<IIncidentService, IncidentService>();
builder.Services.AddScoped<OpenIRP.Application.Incidents.IEvidenceService, IncidentService>();
builder.Services.AddScoped<OpenIRP.Application.Incidents.IFileEvidenceService, IncidentService>();
builder.Services.AddSingleton<OpenIRP.Application.Incidents.IPrivateEvidenceStore, PrivateEvidenceStore>();
builder.Services.AddScoped<OpenIRP.Application.Executions.IExecutionService, IncidentService>();
builder.Services.AddSingleton<OpenIRP.Infrastructure.Assistance.LocalAiConcurrency>();
builder.Services.AddHttpClient<OpenIRP.Application.Assistance.ILocalAssistant,OpenIRP.Infrastructure.Assistance.OllamaLocalAssistant>(client=>client.Timeout=Timeout.InfiniteTimeSpan)
    .ConfigurePrimaryHttpMessageHandler(()=>new SocketsHttpHandler{UseProxy=false,AllowAutoRedirect=false,UseCookies=false,ConnectTimeout=TimeSpan.FromSeconds(5)});
builder.Services.AddScoped<OpenIRP.Application.Assistance.IAssistanceService,IncidentService>();

builder.Services.AddHttpClient<OpenIRP.Application.Operations.IOperationalReadiness, OpenIRP.Infrastructure.Operations.OperationalReadinessService>(c=>c.Timeout=TimeSpan.FromSeconds(3))
    .ConfigurePrimaryHttpMessageHandler(()=>new SocketsHttpHandler{UseProxy=false,AllowAutoRedirect=false,UseCookies=false,ConnectTimeout=TimeSpan.FromSeconds(2)});
builder.Services.AddScoped<IAccountAccessService, AccountAccessService>();
builder.Services.AddSingleton<IAccountMailTransport,SmtpAccountMailTransport>();
builder.Services.Configure<DataProtectionTokenProviderOptions>(options=>options.TokenLifespan=TimeSpan.FromHours(1));
// Only the local gateway (loopback, or the shared network namespace in Docker) may declare the client address.
// Without this, every browser request arrives from the gateway and shares a single rate-limit partition.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor;
    options.ForwardLimit = 1;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    options.KnownIPNetworks.Add(new System.Net.IPNetwork(IPAddress.Loopback, 8));
    options.KnownProxies.Add(IPAddress.IPv6Loopback);
});
builder.Services.AddSingleton(services => RateLimitPolicies.From(services.GetRequiredService<IConfiguration>()));
builder.Services.AddRateLimiter(options=>{
    options.RejectionStatusCode=429;
    options.AddPolicy("account-access",context=>RateLimitPolicies.PerClient(context,p=>p.AccountAccess));
    // Account lockout stops guessing one account; this bounds spraying many accounts from one client.
    options.AddPolicy("login",context=>RateLimitPolicies.PerClient(context,p=>p.Login));
});
builder.Services.AddSingleton<OpenIRP.Api.Services.AccountRecoveryDispatcher>();
builder.Services.AddHostedService(provider=>provider.GetRequiredService<OpenIRP.Api.Services.AccountRecoveryDispatcher>());
var app = builder.Build();
// Validate the configured limits at startup rather than on the first anonymous request.
app.Services.GetRequiredService<RateLimitPolicies>();

// Explicit offline command: no startup seeding, HTTP listener, implicit migration or public bootstrap route.
if (args.Contains("--bootstrap-platform-admin"))
{
    if (Environment.GetEnvironmentVariable("OPENIRP_BOOTSTRAP_ENABLED") != "true")
    {
        Console.Error.WriteLine("Explicit OPENIRP_BOOTSTRAP_ENABLED=true is required.");
        Environment.ExitCode = 1;
        return;
    }
    var email = Environment.GetEnvironmentVariable("OPENIRP_BOOTSTRAP_EMAIL") ?? "";
    var password = Environment.GetEnvironmentVariable("OPENIRP_BOOTSTRAP_PASSWORD") ?? "";
    Environment.SetEnvironmentVariable("OPENIRP_BOOTSTRAP_PASSWORD", null);
    using var scope = app.Services.CreateScope();
    try
    {
        var id = await scope.ServiceProvider.GetRequiredService<IIdentityAdministration>().BootstrapAsync(new(email, password));
        Console.WriteLine($"Initial PLATFORM_ADMIN provisioned: {id}");
    }
    catch (IdentityOperationException e) { Console.Error.WriteLine(e.Code); Environment.ExitCode = 1; }
    return;
}
// The operator selects an existing administrator; no password reset, user creation or HTTP listener.
if (args.Contains("--install-public-playbooks"))
{
    if (Environment.GetEnvironmentVariable("OPENIRP_CATALOG_INSTALL_ENABLED") != "true"
        || !Guid.TryParse(Environment.GetEnvironmentVariable("OPENIRP_CATALOG_ACTOR_ID"), out var actor))
    {
        Console.Error.WriteLine("Explicit OPENIRP_CATALOG_INSTALL_ENABLED=true and OPENIRP_CATALOG_ACTOR_ID are required.");
        Environment.ExitCode = 1;
        return;
    }
    using var scope = app.Services.CreateScope();
    try
    {
        var installer = new OpenIRP.Infrastructure.Playbooks.PublicPlaybookCatalogInstaller(
            scope.ServiceProvider.GetRequiredService<OpenIrpDbContext>(),
            scope.ServiceProvider.GetRequiredService<OpenIRP.Application.Playbooks.IPlaybookDraftService>(),
            scope.ServiceProvider.GetRequiredService<OpenIRP.Application.Inventory.IInventoryService>());
        var results = await installer.InstallAsync(actor,
            Environment.GetEnvironmentVariable("OPENIRP_CATALOG_PUBLICATION_JUSTIFICATION") ?? "");
        Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(results));
    }
    catch (IdentityOperationException e) { Console.Error.WriteLine(e.Code); Environment.ExitCode = 1; }
    return;
}
if (!app.Environment.IsProduction())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "OpenIRP API v1");
        options.DocumentTitle = "OpenIRP API — Swagger";
        options.EnableValidator(null);
        // Keep cookie authentication and acquire a fresh identity-bound token for every write.
        options.UseRequestInterceptor("""
            function (request) {
                const target = new URL(request.url, window.location.href);
                if (target.origin !== window.location.origin) {
                    throw new Error("Swagger solo permite solicitudes al mismo origen.");
                }
                request.credentials = "same-origin";
                const method = (request.method || "GET").toUpperCase();
                if (!["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)) {
                    return fetch("/api/auth/csrf", {
                        credentials: "same-origin", cache: "no-store"
                    }).then(response => {
                        if (!response.ok) throw new Error("No se pudo obtener el token CSRF.");
                        return response.json();
                    }).then(data => {
                        if (!data.token) throw new Error("Token CSRF ausente.");
                        request.headers = request.headers || {};
                        request.headers["X-CSRF-TOKEN"] = data.token;
                        return request;
                    });
                }
                return request;
            }
            """);
    });
}
app.UseForwardedHeaders();
app.Use(async (context, next) =>
{
    var audit = context.RequestServices.GetRequiredService<AuditContext>();
    context.Response.Headers["X-Correlation-ID"] = audit.CorrelationId.ToString();
    await next();
});
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
// Revalidate account on every request; authorization never trusts cached role claims.
app.Use(async (context, next) =>
{
    if (context.User.Identity?.IsAuthenticated == true)
    {
        var db = context.RequestServices.GetRequiredService<OpenIrpDbContext>();
        var stamp = context.User.FindFirstValue("AspNet.Identity.SecurityStamp");
        if (!Guid.TryParse(context.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            || !await db.Users.AnyAsync(u => u.Id == id && u.IsActive && u.SecurityStamp == stamp
                && (u.LockoutEnd == null || u.LockoutEnd <= DateTimeOffset.UtcNow), context.RequestAborted))
        {
            // Retire this rejected browser cookie so an explicit fresh login can recover.
            // Authorization still fails closed; no endpoint runs for the invalid identity.
            await context.SignOutAsync(IdentityConstants.ApplicationScheme);
            context.Response.StatusCode = 401;
            return;
        }
    }
    try { await next(); }
    catch (IdentityOperationException e)
    { await Results.Problem(statusCode: e.StatusCode, title: e.Code).ExecuteAsync(context); }
});
app.MapControllers();
app.Run();

public partial class Program { }
