using System.Data;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Audit;
using OpenIRP.Infrastructure.Persistence;

namespace OpenIRP.Infrastructure.Identity;

public sealed class AccountAccessService(OpenIrpDbContext db, UserManager<ApplicationUser> users,
    AuditRecorder audit, IAccountMailTransport mail) : IAccountAccessService
{
    private static readonly TimeSpan InvitationLifetime = TimeSpan.FromHours(24);

    private static IdentityOperationException Error(int status, string code) => new(status, code);

    private static InvitationView View(OrganizationInvitation i) =>
        new(i.Id, i.OrganizationId, i.Email, i.Role, i.Status, i.Revision, i.ExpiresAt);

    private static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private static bool TokenMatches(string token, string storedHash) =>
        CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Hash(token)), Encoding.ASCII.GetBytes(storedHash));

    private static string ToUrlToken(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    private async Task Admin(Guid actor, Guid org, CancellationToken ct)
    {
        var activeUser = await db.Users.AnyAsync(u => u.Id == actor && u.IsActive
            && (u.LockoutEnd == null || u.LockoutEnd <= DateTimeOffset.UtcNow), ct);
        var activeOrganization = activeUser
            && await db.Organizations.AnyAsync(o => o.Id == org && o.Status == OrganizationStatus.Active, ct);
        var orgAdmin = activeOrganization
            && await db.OrganizationMemberships.AnyAsync(m => m.OrganizationId == org && m.UserId == actor
                && m.Role == OrganizationRole.OrgAdmin && m.Status == MembershipStatus.Active, ct);
        if (!orgAdmin) throw Error(403, "access_denied");
    }

    private async Task<T> Write<T>(string action, Guid? actor, Guid? org, Guid? id, Func<Task<T>> command, CancellationToken ct)
    {
        var attempt = new AuditAttempt(action, actor, org, "account_access", id);
        try
        {
            if (db.ChangeTracker.HasChanges()) throw new InvalidOperationException("Use a clean account scope.");
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
            await db.Database.ExecuteSqlRawAsync("SET LOCAL lock_timeout = '5s'", ct);
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1869636978, 26)", ct);
            var result = await command();
            if (action == "invitation.accept")
            {
                var accepted = db.ChangeTracker.Entries<OrganizationInvitation>().Single().Entity;
                var member = db.ChangeTracker.Entries<OrganizationMembership>().Single(e => e.State == EntityState.Added).Entity;
                attempt = attempt with { Organization = accepted.OrganizationId, Actor = actor ?? member.UserId };
            }
            db.AuditEvents.Add(audit.Success(attempt));
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return result;
        }
        catch (Exception e)
        {
            db.ChangeTracker.Clear();
            await audit.RejectedAsync(attempt, e);
            throw;
        }
    }

    private static void EnsureUsable(OrganizationInvitation? i, string token)
    {
        if (i is null || i.Status != "PENDING" || i.ExpiresAt <= DateTimeOffset.UtcNow || !TokenMatches(token, i.TokenHash))
            throw Error(400, "invalid_invitation_link");
    }

    public async Task<InvitationPreview> PreviewAsync(AcceptInvitation request, CancellationToken ct = default)
    {
        if (request.Token?.Length != 43) throw Error(400, "invalid_invitation_link");
        var i = await db.Set<OrganizationInvitation>().AsNoTracking().SingleOrDefaultAsync(i => i.Id == request.InvitationId, ct);
        EnsureUsable(i, request.Token);
        await Admin(i!.InvitedByUserId, i.OrganizationId, ct);
        var name = await db.Organizations.Where(o => o.Id == i.OrganizationId).Select(o => o.Name).SingleAsync(ct);
        return new(name, i.Email, i.Role, i.ExpiresAt);
    }

    public async Task<InvitationPage> ListAsync(Guid actor, Guid org, int skip = 0, int limit = 50, CancellationToken ct = default)
    {
        await Admin(actor, org, ct);
        if (skip is < 0 or > 1000000 || limit is < 1 or > 100) throw Error(400, "invalid_pagination");
        // Lifetime is fixed, so the expiration is the issue order: newest first, Id keeps pages stable.
        var rows = await db.Set<OrganizationInvitation>().AsNoTracking()
            .Where(i => i.OrganizationId == org)
            .OrderByDescending(i => i.ExpiresAt).ThenBy(i => i.Id)
            .Skip(skip).Take(limit + 1).ToListAsync(ct);
        return new(rows.Take(limit).Select(View).ToList(), rows.Count > limit ? skip + limit : null);
    }

    public async Task<InvitationDelivery> IssueAsync(Guid actor, Guid org, IssueInvitation request, CancellationToken ct = default)
    {
        var id = Guid.NewGuid();
        var token = ToUrlToken(RandomNumberGenerator.GetBytes(32));
        var view = await Write("invitation.issue", actor, org, id, async () =>
        {
            await Admin(actor, org, ct);
            if (!mail.Configured) throw Error(503, "smtp_not_configured");
            if (request.Email?.Length is not (> 0 and <= 254)
                || !MailAddress.TryCreate(request.Email, out var address) || address.Address != request.Email
                || !Enum.IsDefined(request.Role)
                || string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Length > 2000)
                throw Error(400, "invalid_invitation");
            var normalized = users.NormalizeEmail(request.Email);
            if (await db.Set<OrganizationInvitation>().AnyAsync(i => i.OrganizationId == org
                    && i.NormalizedEmail == normalized && i.Status == "PENDING", ct))
                throw Error(409, "invitation_already_pending");
            var invite = new OrganizationInvitation
            {
                Id = id, OrganizationId = org, InvitedByUserId = actor, Email = request.Email,
                NormalizedEmail = normalized, Role = request.Role, TokenHash = Hash(token),
                ExpiresAt = DateTimeOffset.UtcNow.Add(InvitationLifetime)
            };
            db.Set<OrganizationInvitation>().Add(invite);
            return View(invite);
        }, ct);
        var delivery = "Requested";
        try
        {
            await mail.SendAsync(view.Email, "Invitación a OpenIRP",
                "Tienes una invitación de organización. Revisa la organización y el rol antes de aceptar. Vence en 24 horas. Si ya tienes cuenta, inicia sesión con ella.\n"
                + $"{mail.PublicOrigin.TrimEnd('/')}/#invite/{id}/{token}", ct);
        }
        catch (Exception)
        {
            delivery = "Unconfirmed"; // Do not repeat the creation or publish the token on SMTP ambiguity.
        }
        return new(view, delivery);
    }

    public async Task RevokeAsync(Guid actor, Guid org, Guid id, RevokeInvitation request, CancellationToken ct = default) =>
        await Write("invitation.revoke", actor, org, id, async () =>
        {
            await Admin(actor, org, ct);
            var i = await db.Set<OrganizationInvitation>().SingleOrDefaultAsync(i => i.Id == id && i.OrganizationId == org, ct)
                ?? throw Error(404, "invitation_not_found");
            if (i.Revision != request.ExpectedRevision || i.Status != "PENDING") throw Error(409, "stale_invitation_revision");
            if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Length > 2000) throw Error(400, "invalid_reason");
            i.Status = "REVOKED";
            i.Revision++;
            i.FinishedAt = DateTimeOffset.UtcNow;
            return true;
        }, ct);

    public async Task AcceptAsync(Guid? actor, AcceptInvitation request, CancellationToken ct = default) =>
        await Write("invitation.accept", actor, null, request.InvitationId, async () =>
        {
            if (request.Token?.Length != 43) throw Error(400, "invalid_invitation_link");
            var i = await db.Set<OrganizationInvitation>().SingleOrDefaultAsync(i => i.Id == request.InvitationId, ct);
            EnsureUsable(i, request.Token);
            await Admin(i!.InvitedByUserId, i.OrganizationId, ct);
            var user = await users.FindByEmailAsync(i.Email);
            if (user is not null)
            {
                if (actor != user.Id || !user.IsActive || !user.EmailConfirmed) throw Error(403, "sign_in_invited_account");
            }
            else
            {
                if (actor is not null) throw Error(403, "sign_out_before_new_account");
                if (request.Password?.Length is not (>= 12 and <= 128)) throw Error(400, "invalid_password");
                user = new ApplicationUser
                {
                    Id = Guid.NewGuid(), UserName = i.Email, Email = i.Email,
                    EmailConfirmed = true, IsActive = true, LockoutEnabled = true
                };
                if (!(await users.CreateAsync(user, request.Password)).Succeeded) throw Error(400, "invalid_password");
            }
            if (await db.OrganizationMemberships.AnyAsync(m => m.OrganizationId == i.OrganizationId && m.UserId == user.Id, ct))
                throw Error(409, "membership_already_exists");
            db.OrganizationMemberships.Add(new() { OrganizationId = i.OrganizationId, UserId = user.Id, Role = i.Role });
            i.Status = "ACCEPTED";
            i.Revision++;
            i.FinishedAt = DateTimeOffset.UtcNow;
            return true;
        }, ct);

    public async Task RecoverAsync(RequestAccountRecovery request, CancellationToken ct = default)
    {
        if (!mail.Configured || request.Email?.Length is not (> 0 and <= 254)) return;
        var user = await users.FindByEmailAsync(request.Email);
        if (user is null || !user.IsActive || !user.EmailConfirmed) return;
        var token = await users.GeneratePasswordResetTokenAsync(user);
        var encoded = ToUrlToken(Encoding.UTF8.GetBytes(token));
        try
        {
            await mail.SendAsync(user.Email!, "Recuperar acceso a OpenIRP",
                "Este enlace vence en una hora y deja de servir después de cambiar la contraseña. Si no lo solicitaste, ignora este correo.\n"
                + $"{mail.PublicOrigin.TrimEnd('/')}/#reset/{user.Id}/{encoded}", ct);
        }
        catch (Exception)
        {
            // The generic acceptance never reveals delivery state; the token is not retained.
        }
    }

    public async Task ResetAsync(ResetAccountPassword request, CancellationToken ct = default) =>
        await Write("account.password_reset", null, null, request.UserId, async () =>
        {
            if (request.Token?.Length is not (> 0 and < 3000) || request.Password?.Length is not (>= 12 and <= 128))
                throw Error(400, "invalid_reset_link");
            string token;
            try
            {
                var encoded = request.Token.Replace('-', '+').Replace('_', '/');
                encoded = encoded.PadRight(encoded.Length + (4 - encoded.Length % 4) % 4, '=');
                token = Encoding.UTF8.GetString(Convert.FromBase64String(encoded));
            }
            catch (FormatException)
            {
                throw Error(400, "invalid_reset_link");
            }
            var user = await users.FindByIdAsync(request.UserId.ToString());
            if (user is null || !user.IsActive || !user.EmailConfirmed) throw Error(400, "invalid_reset_link");
            if (!(await users.ResetPasswordAsync(user, token, request.Password)).Succeeded)
                throw Error(400, "invalid_reset_link_or_password");
            return true;
        }, ct);
}
