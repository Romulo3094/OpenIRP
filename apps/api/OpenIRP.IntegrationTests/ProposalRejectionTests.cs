using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Identity;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private static RejectPlaybookProposal RejectCommand(PlaybookProposalAssessmentItem row)=>new(
        row.DecisionContext!.IncidentRevision,row.DecisionContext.RiskContextToken,"PRIVATE_DECISION_REASON");
    private async Task<PlaybookProposalDecisionItem> RejectProposal(WebApplicationFactory<Program> runtime,ExecutionFixture f,Guid id,RejectPlaybookProposal? command=null)
    {command??=RejectCommand(await ReadProposal(runtime,f,id));return await Ai(runtime,s=>s.RejectProposalAsync(f.Admin,f.Org,f.Incident.Id,id,command));}

    [Fact,Trait("Feature","ProposalRejections")]
    public async Task RejectionIsDefinitiveAuditableAndDoesNotChangeSourceIncidentOrAssessment()
    {
        var f=await ExecutionSeed(controls:true);var fake=new FakeProposal();await WithAssistant(fake,async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var source=await InScope((_,db)=>db.PlaybookProposalAssessments.AsNoTracking().SingleAsync());
            var before=JsonSerializer.Serialize(source);var context=await ProposalContext(runtime,f);var audits=await InScope((_,db)=>db.AuditEvents.CountAsync());
            Assert.True(row.DecisionContext!.CanReject);var result=await RejectProposal(runtime,f,row.Id);
            Assert.Equal("REJECTED",result.Decision);Assert.True(result.AssessmentWasCurrent);Assert.False(result.AuthorizesExecution);Assert.False(result.AuthorizesPublication);
            var updated=await ReadProposal(runtime,f,row.Id);Assert.Equal("REJECTED",updated.ProposalStatus);Assert.False(updated.RequiresHumanReview);Assert.False(updated.DecisionContext!.CanReject);
            Assert.Equal(result.Id,updated.Decision!.Id);Assert.NotNull(updated.Notes);Assert.True(updated.IsCurrent);
            Assert.Equal(result.Id,Assert.Single((await ProposalHistory(runtime,f)).Items).Decision!.Id);
            Assert.Equal(before,JsonSerializer.Serialize(await InScope((_,db)=>db.PlaybookProposalAssessments.AsNoTracking().SingleAsync())));
            Assert.Equal(context.ContextToken,(await ProposalContext(runtime,f)).ContextToken);Assert.Equal(audits+1,await InScope((_,db)=>db.AuditEvents.CountAsync()));Assert.Equal(1,fake.Calls);
            var audit=await InScope((_,db)=>db.AuditEvents.SingleAsync(a=>a.Action=="ai.proposal.rejected"));Assert.Equal(result.CorrelationId,audit.CorrelationId);Assert.DoesNotContain("PRIVATE_DECISION_REASON",audit.DetailsJson);
        });
        Assert.Equal(f.Incident.Revision,(await Incidents(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id))).Revision);
        Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.PlaybookVersions.CountAsync()));Assert.Equal(0,await InScope((_,db)=>db.PlaybookExecutions.CountAsync()));
    }
    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("source")] [InlineData("hold")] [InlineData("evidence")]
    public async Task ValidHistoricalProposalCanBeRejectedWithCurrentReviewPreconditions(string changed)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);
            if(changed=="source")await Playbooks(s=>s.NewVersionAsync(f.Platform,null,f.Playbook.Playbook.Id,new(f.Playbook.VersionId,"Nuevo borrador",f.Playbook.Playbook.Revision)));
            else if(changed=="hold")await HoldVersion(f);
            else await Evidence(s=>s.RegisterAsync(f.Admin,f.Org,f.Incident.Id,new(EvidenceKind.Text,EvidenceClassification.Restricted,"Privado","Texto no enviado",null,null,f.Incident.Revision,"Cambio de contexto")));
            var old=await ReadProposal(runtime,f,row.Id);Assert.False(old.IsCurrent);Assert.True(old.DecisionContext!.CanReject);
            var decision=await RejectProposal(runtime,f,row.Id);Assert.False(decision.AssessmentWasCurrent);Assert.Equal("REJECTED",(await ReadProposal(runtime,f,row.Id)).ProposalStatus);
        });
    }
    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("INVALID")] [InlineData("UNAVAILABLE")] [InlineData("STALE")]
    public async Task NonValidEvaluationsCannotReceiveAProposalDecision(string outcome)
    {
        var f=await ExecutionSeed();var fake=new FakeProposal(async(input,_)=>
        {
            if(outcome=="STALE"){await HoldVersion(f);return HealthyProposal(input);}
            return HealthyProposal(input) with{Outcome=outcome,ErrorCode="ai_unavailable"};
        });
        await WithAssistant(fake,async runtime=>
        {
            var row=await GenerateProposal(runtime,f);Assert.False(row.DecisionContext!.CanReject);
            await Rejected(409,()=>RejectProposal(runtime,f,row.Id),"valid_proposal_required");Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
        });
    }
    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("revision")] [InlineData("risk")]
    public async Task RejectionRequiresCurrentIncidentRevisionAndRiskContext(string stale)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var command=RejectCommand(row);
            command=stale=="revision"?command with{ExpectedIncidentRevision=0}:command with{ExpectedRiskContext="risk-v1:"+new string('b',64)};
            await Rejected(409,()=>RejectProposal(runtime,f,row.Id,command),"stale_proposal_decision_context");Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
        });
    }
    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("global")] [InlineData("analyst")] [InlineData("viewer")]
    public async Task RejectionDoesNotGrantImplicitGlobalOrNonAdminPermissions(string role)
    {
        var f=await ExecutionSeed();if(role!="global")await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
        await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);await Rejected(403,()=>Ai(runtime,s=>s.RejectProposalAsync(f.Platform,f.Org,f.Incident.Id,row.Id,RejectCommand(row))));
            Assert.Null((await ReadProposal(runtime,f,row.Id)).Decision);
        });
    }
    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("user")] [InlineData("lockout")] [InlineData("membership")] [InlineData("organization")] [InlineData("role")]
    public async Task RejectionRechecksActualIdentityAndMembershipAfterContextWasRead(string change)
    {
        var f=await ExecutionSeed();await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var command=RejectCommand(row);
            await InScope(async(_,db)=>
            {
                if(change is "user" or "lockout"){var u=await db.Users.SingleAsync(u=>u.Id==f.Admin);if(change=="user")u.IsActive=false;else u.LockoutEnd=DateTimeOffset.UtcNow.AddHours(1);}
                else if(change=="organization")(await db.Organizations.SingleAsync(o=>o.Id==f.Org)).Status=OrganizationStatus.Suspended;
                else{var m=await db.OrganizationMemberships.SingleAsync(m=>m.Id==f.Membership);if(change=="role")m.Role=OrganizationRole.Analyst;else m.Status=MembershipStatus.Suspended;}
                await db.SaveChangesAsync();return true;
            });
            await Rejected(403,()=>RejectProposal(runtime,f,row.Id,command));Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
        });
    }
    [Fact,Trait("Feature","ProposalRejections")]
    public async Task RejectionDecisionIsUniqueForSequentialAndParallelRequests()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var command=RejectCommand(row);
            async Task<bool> Attempt(){try{await RejectProposal(runtime,f,row.Id,command);return true;}catch(IdentityOperationException ex)when(ex.StatusCode==409){return false;}}
            var results=await Task.WhenAll(Attempt(),Attempt());Assert.Single(results,r=>r);Assert.Single(results,r=>!r);
            await Rejected(409,()=>RejectProposal(runtime,f,row.Id,command),"proposal_already_decided");
            Assert.Equal(1,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.AuditEvents.CountAsync(a=>a.Action=="ai.proposal.rejected"&&a.Outcome=="SUCCESS")));
        });
    }
    [Fact,Trait("Feature","ProposalRejections")]
    public async Task RejectionAuditFailureRollsBackAndAllowsAnExplicitRetry()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("CREATE FUNCTION audit.fail_proposal_rejection() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='ai.proposal.rejected' THEN RAISE EXCEPTION 'Injected rejection audit failure'; END IF; RETURN NEW; END;$$; CREATE TRIGGER fail_proposal_rejection BEFORE INSERT ON audit.audit_events FOR EACH ROW EXECUTE FUNCTION audit.fail_proposal_rejection()"));
            await Assert.ThrowsAsync<DbUpdateException>(()=>RejectProposal(runtime,f,row.Id));Assert.Null((await ReadProposal(runtime,f,row.Id)).Decision);
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("DROP TRIGGER fail_proposal_rejection ON audit.audit_events; DROP FUNCTION audit.fail_proposal_rejection()"));
            Assert.Equal("REJECTED",(await RejectProposal(runtime,f,row.Id)).Decision);
        });
    }

    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("update")] [InlineData("delete")] [InlineData("truncate")]
    public async Task ProposalDecisionsAreAppendOnlyInEfAndSql(string operation)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>{var row=await GenerateProposal(runtime,f);await RejectProposal(runtime,f,row.Id);});
        await InScope(async(_,db)=>{var d=await db.PlaybookProposalDecisions.SingleAsync();if(operation=="delete")db.Remove(d);else d.Reason="Alterado";await Assert.ThrowsAsync<InvalidOperationException>(()=>db.SaveChangesAsync());return true;});
        var query=operation switch{"update"=>"UPDATE app.playbook_proposal_decisions SET reason='Alterado'","delete"=>"DELETE FROM app.playbook_proposal_decisions",_=>"TRUNCATE app.playbook_proposal_decisions"};
        Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>InScope((_,db)=>db.Database.ExecuteSqlRawAsync(query)))).SqlState);
    }
    [Theory,Trait("Feature","ProposalRejections")]
    [InlineData("current")] [InlineData("actor")] [InlineData("scope")] [InlineData("audit")]
    [InlineData("revision")] [InlineData("risk")] [InlineData("decision")] [InlineData("reason")]
    public async Task SqlCannotForgeProposalDecisionContextScopeActorFreshnessOrAudit(string invalid)
    {
        var f=await ExecutionSeed();PlaybookProposalAssessmentItem row=null!;await WithAssistant(new FakeProposal(),async runtime=>{row=await GenerateProposal(runtime,f);});
        var ex=await Assert.ThrowsAnyAsync<Exception>(()=>InScope(async(_,db)=>
        {
            var d=new PlaybookProposalDecision{OrganizationId=f.Org,IncidentId=invalid=="scope"?Guid.NewGuid():f.Incident.Id,AssessmentId=row.Id,
                IncidentRevision=invalid=="revision"?row.DecisionContext!.IncidentRevision+1:row.DecisionContext!.IncidentRevision,
                RiskContextToken=invalid=="risk"?"risk-v1:"+new string('b',64):row.DecisionContext.RiskContextToken,
                Decision=invalid=="decision"?"CONVERTED":"REJECTED",Reason=invalid=="reason"?" \n ":"Intento SQL",
                AssessmentWasCurrent=invalid!="current",ActorUserId=invalid=="actor"?f.Platform:f.Admin,CorrelationId=Guid.NewGuid(),OccurredAt=row.OccurredAt};
            db.PlaybookProposalDecisions.Add(d);
            if(invalid!="audit")db.AuditEvents.Add(new AuditEvent{ActorType="USER",ActorUserId=d.ActorUserId,OrganizationId=d.OrganizationId,ResourceId=d.Id,ResourceType="playbook_proposal_decision",Action="ai.proposal.rejected",Outcome="SUCCESS",CorrelationId=d.CorrelationId,OccurredAt=d.OccurredAt,DetailsJson=JsonSerializer.Serialize(new{d.AssessmentId,d.Decision,d.AssessmentWasCurrent},OllamaLocalAssistant.Json)});
            await db.SaveChangesAsync();return true;
        }));
        var pg=ex as PostgresException??ex.InnerException as PostgresException;Assert.NotNull(pg);Assert.Contains(pg.SqlState,new[]{"23503","23514"});Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
    }
    [Fact,Trait("Feature","ProposalRejections")]
    public async Task RejectionCannotBorrowAnAssessmentFromAnotherIncidentOrOrganization()
    {
        var f=await ExecutionSeed();var other=await RegisterIncident(f.Admin,f.Org);
        var beta=await Act(s=>s.CreateOrganizationAsync(f.Platform,new("Beta","beta","CL",Account("beta"))));
        var betaAdmin=await InScope((_,db)=>db.OrganizationMemberships.Where(m=>m.OrganizationId==beta.Id).Select(m=>m.UserId).SingleAsync());var betaIncident=await RegisterIncident(betaAdmin,beta.Id);
        await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var command=RejectCommand(row);
            await Rejected(404,()=>Ai(runtime,s=>s.RejectProposalAsync(f.Admin,f.Org,other.Id,row.Id,command)));
            await Rejected(404,()=>Ai(runtime,s=>s.RejectProposalAsync(betaAdmin,beta.Id,betaIncident.Id,row.Id,command)));
            Assert.Equal("PENDING",(await ReadProposal(runtime,f,row.Id)).ProposalStatus);
        });
    }
    [Fact,Trait("Feature","ProposalRejections")]
    public async Task RejectionMigrationPreservesAssessmentsAndRejectsLossyDowngrade()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);
            await InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261030173101_PlaybookProposalAssessments");await db.Database.MigrateAsync();return true;});
            await RejectProposal(runtime,f,row.Id);
            var ex=await Assert.ThrowsAsync<PostgresException>(()=>InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261030173101_PlaybookProposalAssessments");return true;}));
            Assert.Contains("Cannot remove recorded playbook proposal decisions",ex.MessageText);Assert.Equal(1,await InScope((_,db)=>db.PlaybookProposalAssessments.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
        });
    }
    [Fact,Trait("Feature","ProposalRejections")]
    public async Task RejectionWorksWithoutInferenceAndHttpRequiresCsrfAndExplicitRevision()
    {
        var f=await ExecutionSeed();PlaybookProposalAssessmentItem row=null!;await WithAssistant(new FakeProposal(),async runtime=>{row=await GenerateProposal(runtime,f);});
        var neverInfer=new FakeProposal((_,_)=>throw new InvalidOperationException("Inference must not run"));
        await WithAssistant(neverInfer,async runtime=>
        {
            var path=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}/playbook-proposals/{row.Id}/reject";
            using var anon=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});
            Assert.Equal(HttpStatusCode.Unauthorized,(await anon.PostAsJsonAsync(path,new{})).StatusCode);
            using var client=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
            var current=await ReadProposal(runtime,f,row.Id);var command=RejectCommand(current);
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(path,new{expectedRiskContext=command.ExpectedRiskContext,reason="Sin revision"})).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(path,new{expectedIncidentRevision=command.ExpectedIncidentRevision,expectedRiskContext=command.ExpectedRiskContext,reason="No convertir",decision="CONVERTED"})).StatusCode);
            var csrf=client.DefaultRequestHeaders.GetValues("X-CSRF-TOKEN").Single();client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(path,command)).StatusCode);client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf);
            using var response=await client.PostAsJsonAsync(path,command);Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
            var after=await ReadProposal(runtime,f,row.Id);Assert.Equal("REJECTED",after.ProposalStatus);Assert.False(after.DecisionContext!.CanReject);Assert.Equal(0,neverInfer.Calls);
        });
    }
    [Fact,Trait("Feature","ProposalRejections")]
    public async Task LimitedRuntimeCanRejectAndReadDecisionsButCannotMutateThem()
    {
        var f=await ExecutionSeed();var role="openirp_reject_"+Guid.NewGuid().ToString("N");var password="Runtime!9"+Guid.NewGuid().ToString("N");
        var builder=new NpgsqlConnectionStringBuilder(await InScope((_,db)=>Task.FromResult(db.Database.GetConnectionString())));
        await using var owner=new NpgsqlConnection(builder.ConnectionString);await owner.OpenAsync();
        await using(var create=new NpgsqlCommand($"CREATE ROLE {role} LOGIN NOINHERIT PASSWORD '{password}'",owner))await create.ExecuteNonQueryAsync();
        try
        {
            await using(var setting=new NpgsqlCommand("SELECT set_config('openirp.runtime_role',@role,false)",owner)){setting.Parameters.AddWithValue("role",role);await setting.ExecuteNonQueryAsync();}
            await using(var grants=new NpgsqlCommand(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory,"ci","grant-runtime.sql")),owner))await grants.ExecuteNonQueryAsync();
            builder.Username=role;builder.Password=password;
            await WithAssistant(new FakeProposal(),async runtime=>{var row=await GenerateProposal(runtime,f);await RejectProposal(runtime,f,row.Id);Assert.Equal("REJECTED",(await ReadProposal(runtime,f,row.Id)).ProposalStatus);},builder.ConnectionString);
            await using var sql=new NpgsqlConnection(builder.ConnectionString);await sql.OpenAsync();
            foreach(var statement in new[]{"UPDATE app.playbook_proposal_decisions SET reason='changed'","DELETE FROM app.playbook_proposal_decisions","TRUNCATE app.playbook_proposal_decisions"})
            {await using var command=new NpgsqlCommand(statement,sql);Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>command.ExecuteNonQueryAsync())).SqlState);}
        }
        finally{NpgsqlConnection.ClearAllPools();await using var cleanup=new NpgsqlCommand($"DROP OWNED BY {role}; DROP ROLE {role};",owner);await cleanup.ExecuteNonQueryAsync();}
    }
}
