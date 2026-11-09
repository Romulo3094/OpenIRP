using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Incidents;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private Task<PlaybookProposalContext> ProposalContext(WebApplicationFactory<Program> runtime,ExecutionFixture f,
        Guid? actor=null,Guid? organization=null,Guid? incident=null,Guid? playbook=null,Guid? version=null)=>
        Ai(runtime,s=>s.ProposalContextAsync(actor??f.Admin,organization??f.Org,incident??f.Incident.Id,playbook??f.Playbook.Playbook.Id,version??f.Playbook.VersionId));

    [Theory,Trait("Feature","ProposalContext")]
    [InlineData(false)] [InlineData(true)]
    public async Task ProposalContextUsesPublishedTemplateAndMinimalIncidentFieldsWithoutInference(bool privateSource)
    {
        var f=await ExecutionSeed(privatePlaybook:privateSource,controls:true);var before=await InScope((_,db)=>db.AuditEvents.CountAsync());var fake=new FakeAssistant();
        await WithAssistant(fake,async runtime=>
        {
            var c=await ProposalContext(runtime,f);var repeated=await ProposalContext(runtime,f);
            Assert.Equal(c.ContextToken,repeated.ContextToken);Assert.StartsWith("proposal-v1:",c.ContextToken);
            Assert.Equal(f.Incident.Revision,c.IncidentRevision);Assert.Equal(f.Playbook.Playbook.Revision,c.PlaybookRevision);
            Assert.Equal(64,c.InputHash.Length);Assert.Equal(64,c.TemplateHash.Length);Assert.Null(c.Input.Incident.Severity);
            Assert.Equal(3,c.Input.Steps.Count);Assert.Equal(2,c.Input.Dependencies.Count);Assert.Equal(2,c.Input.Requirements.Count);
            Assert.True(c.Input.Steps[1].RequiresApproval);Assert.True(c.Input.Steps[1].RequiresEvidence);Assert.True(c.Input.Steps[1].IsRequired);
            Assert.Contains(c.Input.Requirements,r=>r.Code=="BACKUPS"&&r.Level=="REQUIRED"&&r.StepCode is null);
            Assert.False(c.AuthorizesExecution);Assert.False(c.AuthorizesPublication);Assert.True(OllamaLocalAssistant.FitsProposalBudget(c.Input));
            var sent=JsonSerializer.Serialize(c.Input,OllamaLocalAssistant.Json);
            foreach(var value in new[]{f.Admin.ToString(),f.Org.ToString(),f.Incident.Id.ToString(),f.Playbook.Playbook.Id.ToString(),f.Playbook.VersionId.ToString(),
                "Procedimiento privado","Objetivo confidencial","Instrucciones privadas","Correo sospechoso privado","Descripción confidencial"})Assert.DoesNotContain(value,sent);
            using var data=JsonDocument.Parse(sent);Assert.Equal(5,data.RootElement.EnumerateObject().Count());
            Assert.Equal(0,fake.Calls);Assert.Equal(before,await InScope((_,db)=>db.AuditEvents.CountAsync()));
        });
        Assert.Equal(f.Incident.Revision,(await Incidents(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id))).Revision);
        Assert.Empty(await InScope((_,db)=>db.PlaybookExecutions.ToListAsync()));
    }

    [Theory,Trait("Feature","ProposalContext")]
    [InlineData("global")] [InlineData("analyst")] [InlineData("viewer")] [InlineData("assigned-analyst")]
    public async Task ProposalContextRequiresActualLocalOrgAdminEvenForAssignedOrGlobalActors(string role)
    {
        var f=await ExecutionSeed();
        if(role!="global")
        {
            var member=await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
            if(role=="assigned-analyst")await Incidents(s=>s.AssignAsync(f.Admin,f.Org,f.Incident.Id,new(member.Id,"Asignación",f.Incident.Revision)));
        }
        await WithAssistant(new FakeAssistant(),async runtime=>await Rejected(403,()=>ProposalContext(runtime,f,f.Platform)));
    }

    [Fact,Trait("Feature","ProposalContext")]
    public async Task PlatformAdminWithAnExplicitActiveLocalOrgAdminMembershipCanRead()
    {
        var f=await ExecutionSeed();await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        await WithAssistant(new FakeAssistant(),async runtime=>Assert.NotNull(await ProposalContext(runtime,f,f.Platform)));
    }

    [Theory,Trait("Feature","ProposalContext")]
    [InlineData("user")] [InlineData("lockout")] [InlineData("membership")] [InlineData("organization")] [InlineData("role")]
    public async Task ProposalContextRechecksCurrentIdentityAndOrganizationEligibility(string disabled)
    {
        var f=await ExecutionSeed();await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            Assert.NotNull(await ProposalContext(runtime,f));
            await InScope(async(_,db)=>
            {
                if(disabled is "user" or "lockout")
                {var u=await db.Users.SingleAsync(u=>u.Id==f.Admin);if(disabled=="user")u.IsActive=false;else u.LockoutEnd=DateTimeOffset.UtcNow.AddHours(1);}
                else if(disabled=="organization")(await db.Organizations.SingleAsync(o=>o.Id==f.Org)).Status=OrganizationStatus.Suspended;
                else {var m=await db.OrganizationMemberships.SingleAsync(m=>m.Id==f.Membership);if(disabled=="role")m.Role=OrganizationRole.Analyst;else m.Status=MembershipStatus.Suspended;}
                await db.SaveChangesAsync();return true;
            });
            await Rejected(403,()=>ProposalContext(runtime,f));
        });
    }

    [Theory,Trait("Feature","ProposalContext")]
    [InlineData("private-source")] [InlineData("incident")] [InlineData("version")]
    public async Task ProposalContextRejectsForeignSourcesIncidentsAndMismatchedVersions(string crossed)
    {
        var f=await ExecutionSeed();var beta=await Act(s=>s.CreateOrganizationAsync(f.Platform,new("Beta","beta","CL",Account("beta"))));
        var betaActor=await InScope((_,db)=>db.OrganizationMemberships.Where(m=>m.OrganizationId==beta.Id).Select(m=>m.UserId).SingleAsync());
        var source=await PublishedPlaybook(betaActor,beta.Id);
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            if(crossed=="private-source")await Rejected(404,()=>ProposalContext(runtime,f,playbook:source.Playbook.Id,version:source.VersionId));
            else if(crossed=="version")await Rejected(404,()=>ProposalContext(runtime,f,version:source.VersionId));
            else
            {
                await Act(s=>s.AddMemberAsync(betaActor,beta.Id,new(f.Admin,OrganizationRole.OrgAdmin)));
                await Rejected(404,()=>ProposalContext(runtime,f,organization:beta.Id));
            }
        });
    }

    [Theory,Trait("Feature","ProposalContext")]
    [InlineData("draft")] [InlineData("archived")] [InlineData("non-current")] [InlineData("hold")]
    public async Task ProposalTemplateMustBePublishedCurrentAndFreeOfSecurityHolds(string invalid)
    {
        var f=await ExecutionSeed();var source=f.Playbook;
        if(invalid=="draft")source=await Playbooks(async s=>await s.CreateAsync(f.Admin,f.Org,new(await DraftContent())));
        else if(invalid=="archived")await Playbooks(s=>s.WithdrawAsync(f.Platform,null,source.Playbook.Id,source.VersionId,new("Retirada",source.Playbook.Revision)));
        else if(invalid=="hold")await HoldVersion(f);
        else
        {
            var next=await Playbooks(s=>s.NewVersionAsync(f.Platform,null,source.Playbook.Id,new(source.VersionId,"Nueva versión",source.Playbook.Revision)));
            await DecidePlaybook(f.Platform,null,await SubmitPlaybook(f.Platform,null,next));
        }
        await WithAssistant(new FakeAssistant(),async runtime=>await Rejected(409,()=>ProposalContext(runtime,f,playbook:source.Playbook.Id,version:source.VersionId),invalid=="hold"?"security_held_source":"proposal_template_not_current"));
    }

    [Theory,Trait("Feature","ProposalContext")]
    [InlineData("category")] [InlineData("capability")]
    public async Task ProposalTemplateRejectsInactiveCatalogReferences(string inactive)
    {
        var f=await ExecutionSeed();
        await InScope(async(_,db)=>
        {
            if(inactive=="category")(await db.IncidentCategories.SingleAsync(c=>c.Id==f.Playbook.Playbook.CategoryId)).IsActive=false;
            else (await db.CapabilityCatalog.SingleAsync(c=>c.Code=="BACKUPS")).IsActive=false;
            await db.SaveChangesAsync();return true;
        });
        await WithAssistant(new FakeAssistant(),async runtime=>await Rejected(409,()=>ProposalContext(runtime,f)));
    }

    [Fact,Trait("Feature","ProposalContext")]
    public async Task ProposalContextRejectsCategoryMismatch()
    {
        var f=await ExecutionSeed();var other=await InScope((_,db)=>db.IncidentCategories.Where(c=>c.Id!=f.Playbook.Playbook.CategoryId&&c.IsActive).Select(c=>c.Id).FirstAsync());
        var content=(await DraftContent()) with{CategoryId=other};var source=await Playbooks(s=>s.CreateAsync(f.Platform,null,new(content)));
        source=await DecidePlaybook(f.Platform,null,await SubmitPlaybook(f.Platform,null,source));
        await WithAssistant(new FakeAssistant(),async runtime=>await Rejected(409,()=>ProposalContext(runtime,f,playbook:source.Playbook.Id,version:source.VersionId),"proposal_template_category_mismatch_or_inactive"));
    }

    [Fact,Trait("Feature","ProposalContext")]
    public async Task ProposalContextBudgetRefusesLargeTemplatesWithoutTruncation()
    {
        var f=await ExecutionSeed(customize:c=>c with{Steps=c.Steps.Select(s=>s with{Instructions=new string('a',6000)}).ToArray()});
        await WithAssistant(new FakeAssistant(),async runtime=>await Rejected(409,()=>ProposalContext(runtime,f),"ai_context_too_large"));
    }

    [Fact,Trait("Feature","ProposalContext")]
    public async Task ProposalContextBindsSourceRevisionEvenWhenPublishedContentIsUnchanged()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var before=await ProposalContext(runtime,f);
            await Playbooks(s=>s.NewVersionAsync(f.Platform,null,f.Playbook.Playbook.Id,new(f.Playbook.VersionId,"Preparar borrador nuevo",f.Playbook.Playbook.Revision)));
            var after=await ProposalContext(runtime,f);Assert.NotEqual(before.ContextToken,after.ContextToken);
            Assert.Equal(before.InputHash,after.InputHash);Assert.Equal(before.TemplateHash,after.TemplateHash);Assert.Equal(before.PlaybookRevision+1,after.PlaybookRevision);
        });
    }

    [Fact,Trait("Feature","ProposalContext")]
    public async Task ProposalContextHttpIsAuthenticatedNoStoreAndDoesNotGenerateOrWrite()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var url=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}/playbook-proposal-context?playbook={f.Playbook.Playbook.Id}&version={f.Playbook.VersionId}";
            using var anon=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});
            Assert.Equal(HttpStatusCode.Unauthorized,(await anon.GetAsync(url)).StatusCode);
            using var client=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
            var audits=await InScope((_,db)=>db.AuditEvents.CountAsync());using var response=await client.GetAsync(url);
            Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
            using var body=JsonDocument.Parse(await response.Content.ReadAsStringAsync());Assert.Equal("PROPOSE_PLAYBOOK",body.RootElement.GetProperty("kind").GetString());
            Assert.Equal(audits,await InScope((_,db)=>db.AuditEvents.CountAsync()));
        });
    }
}
