using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Incidents;
using OpenIRP.Domain.Entities;

namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    private async Task<Incident> WritableIncidentContext(Guid actor, Guid organization, Guid incident, CancellationToken ct)
    {
        await AuthorizeAsync(actor, organization, true, ct);
        return await db.Incidents.AsNoTracking().SingleOrDefaultAsync(i => i.OrganizationId == organization && i.Id == incident, ct)
            ?? throw Error(404, "incident_not_found");
    }

    // Hints from the current read, never a grant: every PUT revalidates role, revision and workflow.
    public Task<IncidentChangeContext> ChangeContextAsync(Guid actor, Guid organization, Guid incident, CancellationToken ct = default) =>
        ReadAsync(actor, organization, incident, async () =>
        {
            var item = await WritableIncidentContext(actor, organization, incident, ct);
            var editable = item.Status is not ("CLOSED" or "DISCARDED");
            return new IncidentChangeContext(await DisplayAsync(item,ct), editable, editable);
        }, ct);

    public Task<IncidentAssigneePage> AssigneesAsync(Guid actor, Guid organization, Guid incident, int skip = 0, int limit = 50, CancellationToken ct = default) =>
        ReadAsync(actor, organization, incident, async () =>
        {
            var item = await WritableIncidentContext(actor, organization, incident, ct);
            if (skip is < 0 or > 1000000 || limit is < 1 or > 100) throw Error(400, "invalid_incident_pagination");
            if (item.Status is "CLOSED" or "DISCARDED") return new IncidentAssigneePage(organization, incident, item.Revision, [], null);
            var now = DateTimeOffset.UtcNow;
            var rows = await db.OrganizationMemberships.AsNoTracking()
                .Where(m => m.OrganizationId == organization && m.Status == MembershipStatus.Active
                    && (m.Role == OrganizationRole.OrgAdmin || m.Role == OrganizationRole.Analyst))
                .Join(db.Users.Where(u => u.IsActive && (u.LockoutEnd == null || u.LockoutEnd <= now)),
                    m => m.UserId, u => u.Id, (m, u) => new { Membership = m, u.Email })
                .OrderBy(x => x.Membership.Id).Skip(skip).Take(limit + 1).ToListAsync(ct);
            return new IncidentAssigneePage(organization, incident, item.Revision,
                rows.Take(limit).Select(x => new IncidentAssigneeItem(x.Membership.Id, x.Email!, x.Membership.Role.ToString())).ToList(),
                rows.Count > limit ? skip + limit : null);
        }, ct);
}
