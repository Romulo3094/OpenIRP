using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Incidents;
using OpenIRP.Domain.Entities;
using Xunit;

namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    [Theory, Trait("Feature", "IncidentChangeContext")]
    [InlineData(OrganizationRole.OrgAdmin)]
    [InlineData(OrganizationRole.Analyst)]
    public async Task IncidentChangeContextIsReadOnlyAndScopedToActualWriters(OrganizationRole role)
    {
        var f=await Seed();var member=await Act(s=>s.AddMemberAsync(f.Admin,f.Org.Id,new(f.Platform,role)));
        var item=await Incidents(async s=>await s.CreateAsync(f.Admin,f.Org.Id,await NewIncident()));
        var persisted=await Incidents(s=>s.GetAsync(f.Admin,f.Org.Id,item.Id));
        var auditCount=await InScope((_,db)=>db.AuditEvents.CountAsync());
        var ctx=await Incidents(s=>s.ChangeContextAsync(f.Platform,f.Org.Id,item.Id));
        Assert.True(ctx.CanEdit);Assert.True(ctx.CanAssign);Assert.Equal(persisted,ctx.Incident);
        var page=await Incidents(s=>s.AssigneesAsync(f.Platform,f.Org.Id,item.Id));
        Assert.Equal(f.Org.Id,page.OrganizationId);Assert.Equal(item.Id,page.IncidentId);Assert.Equal(item.Revision,page.IncidentRevision);
        Assert.Equal(2,page.Items.Count);Assert.Contains(page.Items,x=>x.MembershipId==member.Id&&x.Email=="platform@example.test");
        Assert.Equal(auditCount,await InScope((_,db)=>db.AuditEvents.CountAsync()));
        Assert.Single((await Incidents(s=>s.EventsAsync(f.Admin,f.Org.Id,item.Id))).Items);
        Assert.Equal(persisted,await Incidents(s=>s.GetAsync(f.Admin,f.Org.Id,item.Id)));
        var json=JsonSerializer.Serialize(page);Assert.DoesNotContain("SecurityStamp",json);Assert.DoesNotContain("UserId",json);Assert.DoesNotContain("Password",json);
    }
    [Theory, Trait("Feature", "IncidentChangeContext")]
    [InlineData("platform")]
    [InlineData("viewer")]
    [InlineData("suspended")]
    [InlineData("inactive")]
    [InlineData("lockout")]
    [InlineData("organization")]
    public async Task IncidentChangeContextNeverGrantsGlobalViewerOrInactiveAccess(string denied)
    {
        var f=await Seed();var item=await Incidents(async s=>await s.CreateAsync(f.Admin,f.Org.Id,await NewIncident()));
        if(denied!="platform")
        {
            var member=await Act(s=>s.AddMemberAsync(f.Admin,f.Org.Id,new(f.Platform,denied=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
            if(denied=="suspended")await Act(s=>s.ChangeMemberAsync(f.Admin,f.Org.Id,member.Id,new(OrganizationRole.Analyst,MembershipStatus.Suspended,null)));
            await InScope(async(_,db)=>{var user=await db.Users.SingleAsync(u=>u.Id==f.Platform);if(denied=="inactive")user.IsActive=false;if(denied=="lockout")user.LockoutEnd=DateTimeOffset.UtcNow.AddMinutes(5);if(denied=="organization")(await db.Organizations.SingleAsync(o=>o.Id==f.Org.Id)).Status=OrganizationStatus.Suspended;await db.SaveChangesAsync();return true;});
        }
        await Rejected(403,()=>Incidents(s=>s.ChangeContextAsync(f.Platform,f.Org.Id,item.Id)));
        await Rejected(403,()=>Incidents(s=>s.AssigneesAsync(f.Platform,f.Org.Id,item.Id)));
    }
    [Theory, Trait("Feature", "IncidentChangeContext")]
    [InlineData("viewer")]
    [InlineData("suspended")]
    [InlineData("inactive")]
    [InlineData("lockout")]
    public async Task AssigneesExcludeIneligibleAndOtherOrganizationAccounts(string changed)
    {
        var f=await Seed();var target=await Act(s=>s.AddMemberAsync(f.Admin,f.Org.Id,new(f.Platform,OrganizationRole.Analyst)));
        await Act(s=>s.CreateOrganizationAsync(f.Platform,new("Other","other","CL",Account("other"))));
        var item=await Incidents(async s=>await s.CreateAsync(f.Admin,f.Org.Id,await NewIncident()));
        if(changed is "viewer" or "suspended")await Act(s=>s.ChangeMemberAsync(f.Admin,f.Org.Id,target.Id,new(changed=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst,changed=="suspended"?MembershipStatus.Suspended:MembershipStatus.Active,null)));
        else await InScope(async(_,db)=>{var u=await db.Users.SingleAsync(u=>u.Id==f.Platform);if(changed=="inactive")u.IsActive=false;else u.LockoutEnd=DateTimeOffset.UtcNow.AddMinutes(5);await db.SaveChangesAsync();return true;});
        var page=await Incidents(s=>s.AssigneesAsync(f.Admin,f.Org.Id,item.Id));
        var only=Assert.Single(page.Items);Assert.Equal(f.Membership,only.MembershipId);Assert.Equal("alpha@example.test",only.Email);
        await Rejected(400,()=>Incidents(s=>s.AssignAsync(f.Admin,f.Org.Id,item.Id,new(target.Id,"No longer eligible",item.Revision))));
        Assert.Equal(item.Revision,(await Incidents(s=>s.GetAsync(f.Admin,f.Org.Id,item.Id))).Revision);
    }
    [Fact, Trait("Feature", "IncidentChangeContext")]
    public async Task AssigneePaginationDoesNotExposeAdministrativeMembershipListing()
    {
        var f=await Seed();await Act(s=>s.AddMemberAsync(f.Admin,f.Org.Id,new(f.Platform,OrganizationRole.Analyst)));
        var item=await Incidents(async s=>await s.CreateAsync(f.Admin,f.Org.Id,await NewIncident()));
        var first=await Incidents(s=>s.AssigneesAsync(f.Platform,f.Org.Id,item.Id,0,1));Assert.Equal(1,first.NextSkip);
        var second=await Incidents(s=>s.AssigneesAsync(f.Platform,f.Org.Id,item.Id,1,1));Assert.Null(second.NextSkip);Assert.NotEqual(first.Items[0].MembershipId,second.Items[0].MembershipId);
        await Rejected(403,()=>Act(s=>s.ListMembersAsync(f.Platform,f.Org.Id)));
        foreach(var pair in new[]{(-1,50),(1000001,50),(0,0),(0,101)})await Rejected(400,()=>Incidents(s=>s.AssigneesAsync(f.Admin,f.Org.Id,item.Id,pair.Item1,pair.Item2)));
        var other=await Act(s=>s.CreateOrganizationAsync(f.Platform,new("Other","other","CL",Account("other"))));
        var otherAdmin=await InScope((_,db)=>db.OrganizationMemberships.Where(m=>m.OrganizationId==other.Id).Select(m=>m.UserId).SingleAsync());
        var foreign=await Incidents(async s=>await s.CreateAsync(otherAdmin,other.Id,await NewIncident()));
        await Rejected(404,()=>Incidents(s=>s.ChangeContextAsync(f.Admin,f.Org.Id,foreign.Id)));
        await Rejected(404,()=>Incidents(s=>s.AssigneesAsync(f.Admin,f.Org.Id,foreign.Id)));
        await Rejected(403,()=>Incidents(s=>s.AssigneesAsync(f.Admin,other.Id,foreign.Id)));
    }
    [Fact, Trait("Feature", "IncidentChangeContext")]
    public async Task TerminalIncidentContextIsReadOnlyAndCannotListNewAssignees()
    {
        var f=await Seed();var item=await Incidents(async s=>await s.CreateAsync(f.Admin,f.Org.Id,await NewIncident()));
        var evaluating=await Incidents(s=>s.TransitionAsync(f.Admin,f.Org.Id,item.Id,new(IncidentState.UnderEvaluation,null,"Review report",item.Revision)));
        var terminal=await Incidents(s=>s.TransitionAsync(f.Admin,f.Org.Id,item.Id,new(IncidentState.Discarded,null,"False positive",evaluating.Revision)));
        var ctx=await Incidents(s=>s.ChangeContextAsync(f.Admin,f.Org.Id,item.Id));Assert.False(ctx.CanEdit);Assert.False(ctx.CanAssign);Assert.Equal(terminal.Revision,ctx.Incident.Revision);
        Assert.Empty((await Incidents(s=>s.AssigneesAsync(f.Admin,f.Org.Id,item.Id))).Items);
    }
    [Fact, Trait("Feature", "IncidentChangeContext")]
    public async Task HttpIncidentChangeContextRequiresWriterAndKeepsExistingCsrfAndRevisionChecks()
    {
        var f=await Seed();var item=await Incidents(async s=>await s.CreateAsync(f.Admin,f.Org.Id,await NewIncident()));var route=$"/api/organizations/{f.Org.Id}/incidents/{item.Id}";
        using var anonymous=Client();Assert.Equal(HttpStatusCode.Unauthorized,(await anonymous.GetAsync(route+"/edit-context")).StatusCode);
        await Act(s=>s.AddMemberAsync(f.Admin,f.Org.Id,new(f.Platform,OrganizationRole.Viewer)));using var viewer=Client();await Login(viewer,"platform");
        Assert.Equal(HttpStatusCode.OK,(await viewer.GetAsync(route)).StatusCode);Assert.Equal(HttpStatusCode.Forbidden,(await viewer.GetAsync(route+"/edit-context")).StatusCode);Assert.Equal(HttpStatusCode.Forbidden,(await viewer.GetAsync(route+"/assignees")).StatusCode);
        using var writer=Client();await Login(writer,"alpha");var context=await writer.GetFromJsonAsync<IncidentChangeContext>(route+"/edit-context");Assert.True(context!.CanEdit);
        var page=await writer.GetFromJsonAsync<IncidentAssigneePage>(route+"/assignees?skip=0&limit=50");Assert.Single(page!.Items);
        Assert.Equal(HttpStatusCode.BadRequest,(await writer.GetAsync(route+"/assignees?skip=-1")).StatusCode);
        writer.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");Assert.Equal(HttpStatusCode.BadRequest,(await writer.PutAsJsonAsync(route,new IncidentUpdate(item.CategoryId,"Changed",null,"Reason",1))).StatusCode);
        await Csrf(writer);Assert.Equal(HttpStatusCode.OK,(await writer.PutAsJsonAsync(route,new IncidentUpdate(item.CategoryId,"Changed",null,"Reason",1))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict,(await writer.PutAsJsonAsync(route+"/assignment",new IncidentAssignment(f.Membership,"Stale",1))).StatusCode);
    }
}
