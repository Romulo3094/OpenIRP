using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Entities;
using Xunit;
namespace OpenIRP.IntegrationTests;
public sealed partial class IdentityAdministrationTests
{
 [Fact, Trait("Feature", "UxDisplay")]
 public async Task UxContextContainsOnlyOwnActiveOrganizationRoles()
 {
  var seed=await Seed();
  var other=await Act(s=>s.CreateOrganizationAsync(seed.Platform,new("Other","ux-other","CL",Account("other"))));
  var context=await Act(s=>s.AdministrationContextAsync(seed.Admin));
  Assert.Equal(Account("alpha").Email,context.Email);
  Assert.Equal("OrgAdmin",context.OrganizationRoles[seed.Org.Id]);
  Assert.False(context.OrganizationRoles.ContainsKey(other.Id));
  var platform=await Act(s=>s.AdministrationContextAsync(seed.Platform));
  Assert.True(platform.CanCreateOrganization);Assert.Empty(platform.OrganizationRoles);
  await InScope(async (_,db)=>{(await db.Organizations.SingleAsync(o=>o.Id==seed.Org.Id)).Status=OrganizationStatus.Suspended;await db.SaveChangesAsync();return true;});
  Assert.Empty((await Act(s=>s.AdministrationContextAsync(seed.Admin))).OrganizationRoles);
 }
 [Fact, Trait("Feature", "UxDisplay")]
 public async Task UxIncidentLabelsAreReturnedOnWriteAndReadWithinAuthorizedOrganization()
 {
  var seed=await Seed();var request=await NewIncident();
  var created=await Incidents(s=>s.CreateAsync(seed.Admin,seed.Org.Id,request));
  Assert.False(string.IsNullOrWhiteSpace(created.CategoryName));Assert.Null(created.AssignedDisplay);
  var assigned=await Incidents(s=>s.AssignAsync(seed.Admin,seed.Org.Id,created.Id,new(seed.Membership,"Responsable",created.Revision)));
  Assert.Equal(Account("alpha").Email,assigned.AssignedDisplay);
  var detail=await Incidents(s=>s.GetAsync(seed.Admin,seed.Org.Id,created.Id));
  Assert.Equal(assigned.AssignedDisplay,detail.AssignedDisplay);Assert.Equal(created.CategoryName,detail.CategoryName);
  await Rejected(403,()=>Incidents(s=>s.GetAsync(seed.Platform,seed.Org.Id,created.Id)));
  var other=await Act(s=>s.CreateOrganizationAsync(seed.Platform,new("Other","ux-other","CL",Account("other"))));
  await Rejected(404,()=>Incidents(s=>s.GetAsync(seed.Admin,seed.Org.Id,System.Guid.NewGuid())));
  await Rejected(403,()=>Incidents(s=>s.GetAsync(seed.Admin,other.Id,created.Id)));
 }
 [Fact, Trait("Feature", "UxDisplay")]
 public async Task UxExecutionNamesRemainScopedAndMatchAssignedMembership()
 {
  var f=await ExecutionSeed(true);var run=await BeginExecution(f);
  var summary=Assert.Single((await Executions(s=>s.ListAsync(f.Admin,f.Org,f.Incident.Id))).Items);
  Assert.Equal(run.VersionTitle,summary.VersionTitle);
  run=await AssignTask(f,run,run.Tasks[0].Id);
  Assert.Equal(Account("alpha").Email,run.Tasks[0].AssignedDisplay);
  var detail=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,run.Id));
  Assert.Equal(run.Tasks[0].AssignedDisplay,detail.Tasks[0].AssignedDisplay);
  await Rejected(403,()=>Executions(s=>s.GetAsync(f.Platform,f.Org,f.Incident.Id,run.Id)));
  await Rejected(403,()=>Executions(s=>s.ListAsync(f.Platform,f.Org,f.Incident.Id)));
 }

}
