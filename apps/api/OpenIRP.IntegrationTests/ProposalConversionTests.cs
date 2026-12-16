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
    private static ConvertPlaybookProposal ConversionCommand(PlaybookProposalAssessmentItem row)=>new(
        row.DecisionContext!.IncidentRevision,row.SourceRevision,row.DecisionContext.RiskContextToken,row.ContextToken,"Conversión privada autorizada");
    private async Task<PlaybookProposalDecisionItem> ConvertProposal(WebApplicationFactory<Program> runtime,ExecutionFixture f,Guid id,ConvertPlaybookProposal? command=null)
    {command??=ConversionCommand(await ReadProposal(runtime,f,id));return await Ai(runtime,s=>s.ConvertProposalAsync(f.Admin,f.Org,f.Incident.Id,id,command));}
    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData(false)] [InlineData(true)]
    public async Task ConversionCreatesPrivateDraftWithExactControlsProvenanceAndOneDecision(bool privateSource)
    {
        var f=await ExecutionSeed(privatePlaybook:privateSource,controls:true);var fake=new FakeProposal();await WithAssistant(fake,async runtime=>
        {
            var row=await GenerateProposal(runtime,f);Assert.True(row.DecisionContext!.CanConvert);var before=await InScope((_,db)=>db.AuditEvents.CountAsync());
            var stored=await InScope((_,db)=>db.PlaybookProposalAssessments.AsNoTracking().SingleAsync());var original=JsonSerializer.Serialize(stored);
            var expected=PlaybookProposalCompiler.Compile(JsonSerializer.Deserialize<PlaybookDraftContent>(stored.TemplateJson,OllamaLocalAssistant.Json)!,stored.NotesJson!).Content;
            var decision=await ConvertProposal(runtime,f,row.Id);Assert.Equal("CONVERTED",decision.Decision);Assert.True(decision.AssessmentWasCurrent);Assert.Equal(64,decision.ContentHash!.Length);
            var target=await Playbooks(s=>s.GetAsync(f.Admin,f.Org,decision.TargetPlaybookId!.Value));Assert.Equal("PRIVATE",target.Playbook.Visibility);Assert.Equal(f.Org,target.Playbook.OrganizationId);
            Assert.Equal("DRAFT",target.Status);Assert.Equal(1,target.VersionNumber);Assert.Equal(1,target.Playbook.Revision);Assert.Null(target.Playbook.CurrentPublishedVersionId);
            Assert.Equal(f.Playbook.VersionId,target.Playbook.SourceVersionId);Assert.Equal(f.Playbook.Playbook.Revision,target.Playbook.SourceRevision);Assert.Equal(decision.TargetVersionId,target.VersionId);
            Assert.Equal(expected.Title,target.Playbook.Title);Assert.Equal(expected.Objective,target.Objective);Assert.Equal(expected.Instructions,target.Instructions);
            Assert.Equal(JsonSerializer.Serialize(expected.Steps),JsonSerializer.Serialize(target.Steps.Select(s=>new PlaybookStepInput(s.Code,s.Position,s.Phase,s.Instructions,s.IsRequired,s.RequiresApproval,s.RequiresEvidence,PlaybookStepControls.Normalize(s.Controls)))));
            Assert.Contains(target.Steps,s=>s.Controls.Count==1);Assert.DoesNotContain("capacidad de aislamiento",stored.ContextJson);
            var codes=target.Steps.ToDictionary(s=>s.Id,s=>s.Code);
            Assert.Equal(expected.Dependencies.OrderBy(d=>d.PredecessorCode).ThenBy(d=>d.SuccessorCode),target.Dependencies.Select(d=>new PlaybookDependencyInput(codes[d.PredecessorId],codes[d.SuccessorId])).OrderBy(d=>d.PredecessorCode).ThenBy(d=>d.SuccessorCode));
            Assert.Equal(expected.Requirements.OrderBy(r=>r.StepCode).ThenBy(r=>r.CapabilityId),target.Requirements.Select(r=>new PlaybookRequirementInput(r.CapabilityId,r.StepId is null?null:codes[r.StepId.Value],r.Level)).OrderBy(r=>r.StepCode).ThenBy(r=>r.CapabilityId));
            Assert.DoesNotContain(target.Steps[0].Id,f.Playbook.Steps.Select(s=>s.Id));Assert.False(decision.AuthorizesExecution);Assert.False(decision.AuthorizesPublication);
            var updated=await ReadProposal(runtime,f,row.Id);Assert.Equal("CONVERTED",updated.ProposalStatus);Assert.False(updated.RequiresHumanReview);Assert.False(updated.DecisionContext!.CanConvert);Assert.False(updated.DecisionContext.CanReject);
            Assert.Equal(original,JsonSerializer.Serialize(await InScope((_,db)=>db.PlaybookProposalAssessments.AsNoTracking().SingleAsync())));
            Assert.Equal(before+2,await InScope((_,db)=>db.AuditEvents.CountAsync()));Assert.Equal(1,fake.Calls);
            await Rejected(409,()=>ConvertProposal(runtime,f,row.Id),"proposal_already_decided");await Rejected(409,()=>RejectProposal(runtime,f,row.Id),"proposal_already_decided");
        });
        Assert.Equal(f.Incident.Revision,(await Incidents(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id))).Revision);Assert.Equal(0,await InScope((_,db)=>db.PlaybookExecutions.CountAsync()));
    }
    [Fact,Trait("Feature","ProposalConversions")]
    public async Task ConversionPreservesValidatedWhitespaceExactlyWithoutSilentlyEditingInstructions()
    {
        var f=await ExecutionSeed();var fake=new FakeProposal((input,_)=>Task.FromResult(HealthyProposal(input) with{ProposalNotes=new([new(input.Steps[0].Code," Verificar alcance.\n\t")],[],[])}));
        await WithAssistant(fake,async runtime=>{var row=await GenerateProposal(runtime,f);var d=await ConvertProposal(runtime,f,row.Id);var target=await Playbooks(s=>s.GetAsync(f.Admin,f.Org,d.TargetPlaybookId!.Value));Assert.EndsWith(" Verificar alcance.\n\t",target.Steps[0].Instructions);});
    }
    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData("source")] [InlineData("hold")] [InlineData("evidence")]
    public async Task ConversionRequiresTheOriginalProposalContextToRemainCurrent(string change)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);
            if(change=="source")await Playbooks(s=>s.NewVersionAsync(f.Platform,null,f.Playbook.Playbook.Id,new(f.Playbook.VersionId,"Nueva revision",f.Playbook.Playbook.Revision)));
            else if(change=="hold")await HoldVersion(f);
            else await Evidence(s=>s.RegisterAsync(f.Admin,f.Org,f.Incident.Id,new(EvidenceKind.Text,EvidenceClassification.Restricted,"Privado","Dato no enviado",null,null,f.Incident.Revision,"Cambio")));
            var old=await ReadProposal(runtime,f,row.Id);Assert.False(old.DecisionContext!.CanConvert);Assert.True(old.DecisionContext.CanReject);
            await Rejected(409,()=>ConvertProposal(runtime,f,row.Id),"current_proposal_required");Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
        });
    }
    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData("incident")] [InlineData("risk")] [InlineData("source")] [InlineData("proposal")]
    public async Task ConversionRejectsStaleExplicitPreconditionsWithoutCreatingADraft(string changed)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var c=ConversionCommand(row);c=changed switch{"incident"=>c with{ExpectedIncidentRevision=0},"risk"=>c with{ExpectedRiskContext="old"},"source"=>c with{ExpectedPlaybookRevision=0},_=>c with{ExpectedProposalContext="old"}};
            await Rejected(409,()=>ConvertProposal(runtime,f,row.Id,c));Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));Assert.Null((await ReadProposal(runtime,f,row.Id)).Decision);
        });
    }
    [Fact,Trait("Feature","ProposalConversions")]
    public async Task RejectedProposalCannotBeConverted()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>{var row=await GenerateProposal(runtime,f);await RejectProposal(runtime,f,row.Id);await Rejected(409,()=>ConvertProposal(runtime,f,row.Id),"proposal_already_decided");Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));});
    }
    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData("global")] [InlineData("analyst")] [InlineData("viewer")]
    public async Task ConversionOnlyAllowsAnActualLocalOrgAdmin(string role)
    {
        var f=await ExecutionSeed();if(role!="global")await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
        await WithAssistant(new FakeProposal(),async runtime=>{var row=await GenerateProposal(runtime,f);await Rejected(403,()=>Ai(runtime,s=>s.ConvertProposalAsync(f.Platform,f.Org,f.Incident.Id,row.Id,ConversionCommand(row))));Assert.Null((await ReadProposal(runtime,f,row.Id)).Decision);});
    }
    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData(false)] [InlineData(true)]
    public async Task ConcurrentConversionAndRejectionHaveExactlyOneWinner(bool rejectOther)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var c=ConversionCommand(row);var r=RejectCommand(row);
            async Task<string?> Attempt(bool reject){try{return reject?(await RejectProposal(runtime,f,row.Id,r)).Decision:(await ConvertProposal(runtime,f,row.Id,c)).Decision;}catch(IdentityOperationException e)when(e.StatusCode==409){return null;}}
            var results=await Task.WhenAll(Attempt(false),Attempt(rejectOther));var result=Assert.Single(results,x=>x is not null);Assert.Equal(1,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
            Assert.Equal(result=="CONVERTED"?2:1,await InScope((_,db)=>db.Playbooks.CountAsync()));
        });
    }
    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData("playbook.cloned")] [InlineData("ai.proposal.converted")]
    public async Task FailureOfEitherAuditRollsBackDraftGraphAndDecisionTogether(string action)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("CREATE TABLE audit.conversion_failure_target(action text NOT NULL); CREATE FUNCTION audit.fail_conversion() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action=(SELECT action FROM audit.conversion_failure_target LIMIT 1) THEN RAISE EXCEPTION 'Injected conversion failure'; END IF; RETURN NEW; END;$$; CREATE TRIGGER fail_conversion BEFORE INSERT ON audit.audit_events FOR EACH ROW EXECUTE FUNCTION audit.fail_conversion()"));
            await InScope((_,db)=>db.Database.ExecuteSqlInterpolatedAsync($"INSERT INTO audit.conversion_failure_target(action) VALUES({action})"));
            await Assert.ThrowsAsync<DbUpdateException>(()=>ConvertProposal(runtime,f,row.Id));Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.PlaybookVersions.CountAsync()));Assert.Null((await ReadProposal(runtime,f,row.Id)).Decision);
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("DROP TRIGGER fail_conversion ON audit.audit_events; DROP FUNCTION audit.fail_conversion(); DROP TABLE audit.conversion_failure_target"));Assert.Equal("CONVERTED",(await ConvertProposal(runtime,f,row.Id)).Decision);
        });
    }

    [Theory,Trait("Feature","ProposalConversions")]
    [InlineData("required")] [InlineData("approval")] [InlineData("evidence")] [InlineData("instructions")]
    [InlineData("dependencies")] [InlineData("requirements")] [InlineData("scope")] [InlineData("origin")]
    [InlineData("hash")] [InlineData("audit")]
    public async Task SqlCannotConvertAWeakenedGraphWrongScopeOrUnauditedTarget(string invalid)
    {
        var f=await ExecutionSeed(controls:true);PlaybookProposalAssessmentItem row=null!;await WithAssistant(new FakeProposal(),async runtime=>{row=await GenerateProposal(runtime,f);});
        var ex=await Assert.ThrowsAnyAsync<Exception>(()=>InScope(async(_,db)=>
        {
            var stored=await db.PlaybookProposalAssessments.SingleAsync();var content=PlaybookProposalCompiler.Compile(JsonSerializer.Deserialize<PlaybookDraftContent>(stored.TemplateJson,OllamaLocalAssistant.Json)!,stored.NotesJson!).Content;
            var pb=new Playbook{OrganizationId=invalid=="scope"?null:f.Org,CategoryId=content.CategoryId,Title=content.Title,CreatedByUserId=f.Admin,SourceVersionId=invalid=="origin"?null:f.Playbook.VersionId,SourceRevision=invalid=="origin"?null:f.Playbook.Playbook.Revision,CloneReason=invalid=="origin"?null:"SQL conversion"};
            var ver=new PlaybookVersion{PlaybookId=pb.Id,Title=content.Title,CategoryId=content.CategoryId,Objective=content.Objective,Instructions=content.Instructions};db.Playbooks.Add(pb);db.PlaybookVersions.Add(ver);
            var steps=content.Steps.Select(x=>new PlaybookStep{VersionId=ver.Id,Code=x.Code,Position=x.Position,Phase=x.Phase,Instructions=invalid=="instructions"?"Replaced":x.Instructions,IsRequired=invalid=="required"?false:x.IsRequired,RequiresApproval=invalid=="approval"?false:x.RequiresApproval,RequiresEvidence=invalid=="evidence"?false:x.RequiresEvidence}).ToArray();db.PlaybookSteps.AddRange(steps);var ids=steps.ToDictionary(x=>x.Code,x=>x.Id);
            if(invalid!="dependencies")db.PlaybookStepDependencies.AddRange(content.Dependencies.Select(x=>new PlaybookStepDependency{VersionId=ver.Id,PredecessorId=ids[x.PredecessorCode],SuccessorId=ids[x.SuccessorCode]}));
            if(invalid!="requirements")db.PlaybookCapabilityRequirements.AddRange(content.Requirements.Select(x=>new PlaybookCapabilityRequirement{VersionId=ver.Id,CapabilityId=x.CapabilityId,StepId=x.StepCode is null?null:ids[x.StepCode],Level=x.Level}));
            var hash=await db.Database.SqlQuery<string>($"""SELECT encode(sha256(convert_to(app.compiled_playbook_proposal({row.Id})::text,'UTF8')),'hex') AS "Value" """).SingleAsync();
            var d=new PlaybookProposalDecision{OrganizationId=f.Org,IncidentId=f.Incident.Id,AssessmentId=row.Id,Decision="CONVERTED",IncidentRevision=row.DecisionContext!.IncidentRevision,RiskContextToken=row.DecisionContext.RiskContextToken,AssessmentWasCurrent=true,ActorUserId=f.Admin,CorrelationId=Guid.NewGuid(),OccurredAt=row.OccurredAt,Reason="SQL conversion",TargetPlaybookId=pb.Id,TargetVersionId=ver.Id,ContentHash=invalid=="hash"?new string('b',64):hash};db.PlaybookProposalDecisions.Add(d);
            if(invalid!="audit")db.AuditEvents.Add(new AuditEvent{ActorType="USER",ActorUserId=f.Admin,OrganizationId=f.Org,ResourceType="playbook",ResourceId=pb.Id,CorrelationId=d.CorrelationId,OccurredAt=d.OccurredAt,Action="playbook.cloned",Outcome="SUCCESS",DetailsJson=JsonSerializer.Serialize(new{versionId=ver.Id,sourceVersionId=f.Playbook.VersionId,sourceRevision=f.Playbook.Playbook.Revision})});
            db.AuditEvents.Add(new AuditEvent{ActorType="USER",ActorUserId=f.Admin,OrganizationId=f.Org,ResourceType="playbook_proposal_decision",ResourceId=d.Id,CorrelationId=d.CorrelationId,OccurredAt=d.OccurredAt,Action="ai.proposal.converted",Outcome="SUCCESS",DetailsJson=JsonSerializer.Serialize(new{d.AssessmentId,d.Decision,d.AssessmentWasCurrent,d.TargetPlaybookId,d.TargetVersionId,d.ContentHash},OllamaLocalAssistant.Json)});
            await db.SaveChangesAsync();return true;
        }));
        var pg=ex as PostgresException??ex.InnerException as PostgresException;Assert.NotNull(pg);Assert.Contains(pg.SqlState,new[]{"23514","23503"});Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
    }
    [Fact,Trait("Feature","ProposalConversions")]
    public async Task ConvertedDraftUsesOrdinaryPublicationAndInheritsSecurityWithdrawal()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var d=await ConvertProposal(runtime,f,row.Id);var draft=await Playbooks(s=>s.GetAsync(f.Admin,f.Org,d.TargetPlaybookId!.Value));
            await Rejected(409,()=>BeginExecution(f with{Playbook=draft}));
            var published=await DecidePlaybook(f.Admin,f.Org,await SubmitPlaybook(f.Admin,f.Org,draft));
            Assert.Equal("PUBLISHED",published.Status);await HoldVersion(f);
            await Rejected(409,()=>BeginExecution(f with{Playbook=published}),"security_held_source");
            Assert.Equal("CONVERTED",(await ReadProposal(runtime,f,row.Id)).ProposalStatus);Assert.False((await ReadProposal(runtime,f,row.Id)).IsCurrent);
        });
    }
    [Fact,Trait("Feature","ProposalConversions")]
    public async Task ConversionMigrationPreservesRejectionsAndRejectsLossyDowngrade()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var a=await GenerateProposal(runtime,f);await RejectProposal(runtime,f,a.Id);
            await InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261030203356_PlaybookProposalRejections");await db.Database.MigrateAsync();return true;});
            var b=await GenerateProposal(runtime,f);await ConvertProposal(runtime,f,b.Id);
            var ex=await Assert.ThrowsAsync<PostgresException>(()=>InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261030203356_PlaybookProposalRejections");return true;}));Assert.Contains("Cannot remove recorded proposal conversions",ex.MessageText);
            Assert.Equal(2,await InScope((_,db)=>db.PlaybookProposalDecisions.CountAsync()));
        });
    }
    [Fact,Trait("Feature","ProposalConversions")]
    public async Task ConversionHttpRequiresCsrfExplicitPreconditionsAndNoTargetScopeOverride()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);var command=ConversionCommand(row);var url=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}/playbook-proposals/{row.Id}/convert";
            using var anon=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});Assert.Equal(HttpStatusCode.Unauthorized,(await anon.PostAsJsonAsync(url,new{})).StatusCode);
            using var client=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(url,new{reason="Missing preconditions"})).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(url,new{expectedIncidentRevision=command.ExpectedIncidentRevision,expectedPlaybookRevision=command.ExpectedPlaybookRevision,expectedRiskContext=command.ExpectedRiskContext,expectedProposalContext=command.ExpectedProposalContext,reason="Invalid scope",organizationId=(Guid?)null})).StatusCode);
            var csrf=client.DefaultRequestHeaders.GetValues("X-CSRF-TOKEN").Single();client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(url,command)).StatusCode);client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf);
            using var response=await client.PostAsJsonAsync(url,command);Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
        });
    }
    [Fact,Trait("Feature","ProposalConversions")]
    public async Task LimitedRuntimeCanConvertButCannotRewriteTheDecision()
    {
        var f=await ExecutionSeed();var role="openirp_convert_"+Guid.NewGuid().ToString("N");var password="Runtime!9"+Guid.NewGuid().ToString("N");var builder=new NpgsqlConnectionStringBuilder(await InScope((_,db)=>Task.FromResult(db.Database.GetConnectionString())));
        await using var owner=new NpgsqlConnection(builder.ConnectionString);await owner.OpenAsync();await using(var c=new NpgsqlCommand($"CREATE ROLE {role} LOGIN NOINHERIT PASSWORD '{password}'",owner))await c.ExecuteNonQueryAsync();
        try
        {
            await using(var c=new NpgsqlCommand("SELECT set_config('openirp.runtime_role',@role,false)",owner)){c.Parameters.AddWithValue("role",role);await c.ExecuteNonQueryAsync();}
            await using(var c=new NpgsqlCommand(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory,"ci","grant-runtime.sql")),owner))await c.ExecuteNonQueryAsync();builder.Username=role;builder.Password=password;
            await WithAssistant(new FakeProposal(),async runtime=>{var row=await GenerateProposal(runtime,f);Assert.Equal("CONVERTED",(await ConvertProposal(runtime,f,row.Id)).Decision);},builder.ConnectionString);
            await using var limited=new NpgsqlConnection(builder.ConnectionString);await limited.OpenAsync();await using var change=new NpgsqlCommand("UPDATE app.playbook_proposal_decisions SET decision='REJECTED'",limited);Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>change.ExecuteNonQueryAsync())).SqlState);
        }
        finally{NpgsqlConnection.ClearAllPools();await using var c=new NpgsqlCommand($"DROP OWNED BY {role}; DROP ROLE {role};",owner);await c.ExecuteNonQueryAsync();}
    }
}
