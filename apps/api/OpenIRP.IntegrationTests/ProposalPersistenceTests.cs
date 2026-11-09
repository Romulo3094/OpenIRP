using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Playbooks;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private sealed class FakeProposal(Func<PlaybookProposalInput,CancellationToken,Task<LocalAssistantReply>>? act=null):ILocalAssistant
    {
        public int Calls;public PlaybookProposalInput? Captured;
        public Task<LocalAssistantReply> ProposeAsync(PlaybookProposalInput input,CancellationToken ct=default)
        {Interlocked.Increment(ref Calls);Captured=input;return act is null?Task.FromResult(HealthyProposal(input)):act(input,ct);}
        public Task<LocalAssistantReply> ExplainAsync(AssistanceInput input,CancellationToken ct=default)=>throw new InvalidOperationException("Wrong kind");
        public Task<LocalAssistantReply> AdaptAsync(AssistanceInput input,CancellationToken ct=default)=>throw new InvalidOperationException("Wrong kind");
        public Task<LocalAssistantReply> SummarizeAsync(IncidentSummaryInput input,CancellationToken ct=default)=>throw new InvalidOperationException("Wrong kind");
    }
    private static LocalAssistantReply HealthyProposal(PlaybookProposalInput input)=>new("qwen3:4b-instruct",new string('a',64),"VALID",null,null)
    {ProposalNotes=new([new(input.Steps[0].Code,"Verificar el alcance con el responsable antes de actuar.")],["Mantener controles y revisión humana"],["Disponibilidad no verificada"])};
    private static GeneratePlaybookProposal ProposalCommand(PlaybookProposalContext c)=>new(c.PlaybookId,c.VersionId,c.IncidentRevision,c.PlaybookRevision,c.ContextToken,"PRIVATE_PROPOSAL_REASON");
    private async Task<PlaybookProposalAssessmentItem> GenerateProposal(WebApplicationFactory<Program> runtime,ExecutionFixture f,GeneratePlaybookProposal? command=null,CancellationToken ct=default)
    {command??=ProposalCommand(await ProposalContext(runtime,f));return await Ai(runtime,s=>s.GenerateProposalAsync(f.Admin,f.Org,f.Incident.Id,command,ct));}
    private Task<PlaybookProposalPage> ProposalHistory(WebApplicationFactory<Program> runtime,ExecutionFixture f,int skip=0,int limit=50)=>Ai(runtime,s=>s.ProposalHistoryAsync(f.Admin,f.Org,f.Incident.Id,skip,limit));
    private Task<PlaybookProposalAssessmentItem> ReadProposal(WebApplicationFactory<Program> runtime,ExecutionFixture f,Guid id)=>Ai(runtime,s=>s.ProposalAssessmentAsync(f.Admin,f.Org,f.Incident.Id,id));

    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalGenerationPersistsPendingNotesAtomicallyWithoutChangingBusinessState()
    {
        var f=await ExecutionSeed(controls:true);var fake=new FakeProposal();
        var real=Environment.GetEnvironmentVariable("OPENIRP_TEST_PROPOSAL_PERSISTENCE_AI")=="true";
        await WithAssistant(real?null:fake,async runtime=>
        {
            var c=await ProposalContext(runtime,f);var before=await InScope((_,db)=>db.AuditEvents.CountAsync());
            var row=await GenerateProposal(runtime,f);Assert.Equal("VALID",row.Outcome);Assert.Equal("PENDING",row.ProposalStatus);Assert.True(row.IsCurrent);Assert.True(row.RequiresHumanReview);
            Assert.False(row.AuthorizesExecution);Assert.False(row.AuthorizesPublication);Assert.False(row.OriginalResponseStored);Assert.NotNull(row.Notes);
            var stored=await InScope((_,db)=>db.PlaybookProposalAssessments.AsNoTracking().SingleAsync());
            Assert.Equal(row.InputHash,Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(stored.ContextJson))));
            Assert.Equal(row.TemplateHash,Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(stored.TemplateJson))));
            Assert.Equal(c.ContextToken,(await ProposalContext(runtime,f)).ContextToken);Assert.True((await ReadProposal(runtime,f,row.Id)).IsCurrent);Assert.Single((await ProposalHistory(runtime,f)).Items);
            Assert.Equal(before+1,await InScope((_,db)=>db.AuditEvents.CountAsync()));
            var audit=await InScope((_,db)=>db.AuditEvents.SingleAsync(a=>a.Action=="ai.proposal.evaluated"));Assert.Equal(row.CorrelationId,audit.CorrelationId);
            Assert.DoesNotContain(row.Notes!.Steps[0].Guidance,audit.DetailsJson);Assert.DoesNotContain("PRIVATE_PROPOSAL_REASON",audit.DetailsJson);
            if(real)Console.WriteLine($"REAL_PROPOSAL_PERSISTENCE_RESULT model={row.Model} digest={row.ModelDigest} outcome={row.Outcome} durationMs={row.DurationMs}");
            var sent=JsonSerializer.Serialize(real?c.Input:fake.Captured,OllamaLocalAssistant.Json);Assert.DoesNotContain(f.Org.ToString(),sent);Assert.DoesNotContain("PRIVATE_PROPOSAL_REASON",sent);
        });
        Assert.Equal(f.Incident.Revision,(await Incidents(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id))).Revision);
        Assert.Equal(1,await InScope((_,db)=>db.Playbooks.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.PlaybookVersions.CountAsync()));Assert.Equal(0,await InScope((_,db)=>db.PlaybookExecutions.CountAsync()));
    }
    [Theory,Trait("Feature","ProposalPersistence")]
    [InlineData("incident")] [InlineData("source")] [InlineData("token")]
    public async Task ProposalStalePreconditionsNeverInvokeTheModel(string changed)
    {
        var f=await ExecutionSeed();var fake=new FakeProposal();await WithAssistant(fake,async runtime=>
        {
            var c=await ProposalContext(runtime,f);var command=ProposalCommand(c);
            command=changed switch{"incident"=>command with{ExpectedIncidentRevision=0},"source"=>command with{ExpectedPlaybookRevision=0},_=>command with{ExpectedContext="old"}};
            await Rejected(409,()=>GenerateProposal(runtime,f,command),"stale_proposal_context");Assert.Equal(0,fake.Calls);Assert.Empty((await ProposalHistory(runtime,f)).Items);
        });
    }
    [Theory,Trait("Feature","ProposalPersistence")]
    [InlineData("UNAVAILABLE")] [InlineData("INVALID")] [InlineData("throw")]
    [InlineData("unknown-step")] [InlineData("mixed")] [InlineData("digest")] [InlineData("model")] [InlineData("outcome")]
    public async Task ProposalFailuresAreRecordedWithoutNotesOrRawProviderDetails(string failure)
    {
        var f=await ExecutionSeed();var fake=new FakeProposal((input,_)=>
        {
            if(failure=="throw")throw new HttpRequestException("PRIVATE_PROVIDER_DETAIL");
            var healthy=HealthyProposal(input);
            return Task.FromResult(failure switch
            {
                "UNAVAILABLE" or "INVALID"=>healthy with{Outcome=failure,ErrorCode="PRIVATE_PROVIDER_DETAIL"},
                "outcome"=>healthy with{Outcome="OTHER"},
                "unknown-step"=>healthy with{ProposalNotes=new([new("OTHER","PRIVATE_PROVIDER_DETAIL")],[],[])},
                "mixed"=>healthy with{Summary=new("PRIVATE_PROVIDER_DETAIL",[],[])},"digest"=>healthy with{ModelDigest="bad"},_=>healthy with{Model="cloud"}
            });
        });
        await WithAssistant(fake,async runtime=>
        {
            var row=await GenerateProposal(runtime,f);Assert.NotEqual("VALID",row.Outcome);Assert.Equal("NOT_APPLICABLE",row.ProposalStatus);Assert.Null(row.Notes);Assert.False(row.IsCurrent);Assert.False(row.RequiresHumanReview);
            Assert.DoesNotContain("PRIVATE_PROVIDER_DETAIL",JsonSerializer.Serialize(row));Assert.Null(await InScope((_,db)=>db.PlaybookProposalAssessments.Select(a=>a.NotesJson).SingleAsync()));
        });
    }
    [Theory,Trait("Feature","ProposalPersistence")]
    [InlineData("revision")] [InlineData("hold")] [InlineData("evidence")]
    public async Task ProposalContextChangesDuringInferenceDiscardNotesAndKeepAuditableStaleHistory(string change)
    {
        var f=await ExecutionSeed();var fake=new FakeProposal(async(input,_)=>
        {
            if(change=="revision")await Playbooks(s=>s.NewVersionAsync(f.Platform,null,f.Playbook.Playbook.Id,new(f.Playbook.VersionId,"Nuevo borrador",f.Playbook.Playbook.Revision)));
            else if(change=="hold")await HoldVersion(f);
            else await Evidence(s=>s.RegisterAsync(f.Admin,f.Org,f.Incident.Id,new(EvidenceKind.Text,EvidenceClassification.Restricted,"PRIVATE_EVIDENCE","PRIVATE_BODY",null,null,f.Incident.Revision,"Cambio de contexto")));
            return HealthyProposal(input);
        });
        await WithAssistant(fake,async runtime=>{var row=await GenerateProposal(runtime,f);Assert.Equal("STALE",row.Outcome);Assert.Null(row.Notes);Assert.False(row.IsCurrent);Assert.Equal("STALE",(await ReadProposal(runtime,f,row.Id)).Outcome);});
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalPermissionLossDuringInferencePreventsPersistingOrReturningTheResult()
    {
        var f=await ExecutionSeed();await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        var fake=new FakeProposal(async(input,_)=>{await InScope(async(_,db)=>{(await db.Users.SingleAsync(u=>u.Id==f.Admin)).IsActive=false;await db.SaveChangesAsync();return true;});return HealthyProposal(input);});
        await WithAssistant(fake,async runtime=>await Rejected(403,()=>GenerateProposal(runtime,f)));
        Assert.Equal(0,await InScope((_,db)=>db.PlaybookProposalAssessments.CountAsync()));
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ValidProposalHistoryRemainsReadableAfterSourceRetirementButBecomesNotCurrent()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var row=await GenerateProposal(runtime,f);await HoldVersion(f);
            var old=await ReadProposal(runtime,f,row.Id);Assert.False(old.IsCurrent);Assert.Equal("PENDING",old.ProposalStatus);Assert.NotNull(old.Notes);
            Assert.False(Assert.Single((await ProposalHistory(runtime,f)).Items).IsCurrent);
        });
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalAuditFailureRollsBackTheAssessmentAndAllowsASeparateRetry()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("CREATE FUNCTION audit.fail_proposal() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='ai.proposal.evaluated' THEN RAISE EXCEPTION 'Injected audit failure'; END IF; RETURN NEW; END;$$; CREATE TRIGGER fail_proposal BEFORE INSERT ON audit.audit_events FOR EACH ROW EXECUTE FUNCTION audit.fail_proposal()"));
            await Assert.ThrowsAsync<DbUpdateException>(()=>GenerateProposal(runtime,f));Assert.Empty((await ProposalHistory(runtime,f)).Items);
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("DROP TRIGGER fail_proposal ON audit.audit_events; DROP FUNCTION audit.fail_proposal()"));
            Assert.Equal("VALID",(await GenerateProposal(runtime,f)).Outcome);
        });
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ParallelInferenceDoesNotHoldTheWriteGateAndBothChangedSnapshotsAreStale()
    {
        var f=await ExecutionSeed();var entered=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);var calls=0;
        var fake=new FakeProposal(async(input,ct)=>{if(Interlocked.Increment(ref calls)==2)entered.TrySetResult();await release.Task.WaitAsync(ct);return HealthyProposal(input);});
        await WithAssistant(fake,async runtime=>
        {
            var command=ProposalCommand(await ProposalContext(runtime,f));var a=GenerateProposal(runtime,f,command);var b=GenerateProposal(runtime,f,command);
            try{await entered.Task.WaitAsync(TimeSpan.FromSeconds(30));await Playbooks(s=>s.NewVersionAsync(f.Platform,null,f.Playbook.Playbook.Id,new(f.Playbook.VersionId,"Cambio mientras se infiere",f.Playbook.Playbook.Revision)));}
            finally{release.TrySetResult();}
            var rows=await Task.WhenAll(a,b);Assert.All(rows,r=>{Assert.Equal("STALE",r.Outcome);Assert.Null(r.Notes);});Assert.NotEqual(rows[0].Id,rows[1].Id);Assert.Equal(2,(await ProposalHistory(runtime,f)).Items.Count);
        });
    }

    [Theory,Trait("Feature","ProposalPersistence")]
    [InlineData("update")] [InlineData("delete")] [InlineData("truncate")]
    public async Task ProposalHistoryCannotBeEditedDeletedOrTruncatedInEfOrSql(string mutation)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>{await GenerateProposal(runtime,f);});
        await InScope(async(_,db)=>{var row=await db.PlaybookProposalAssessments.SingleAsync();if(mutation=="delete")db.Remove(row);else row.Reason="Alterado";await Assert.ThrowsAsync<InvalidOperationException>(()=>db.SaveChangesAsync());return true;});
        var sql=mutation switch{"update"=>"UPDATE app.playbook_proposal_assessments SET reason='Alterado'","delete"=>"DELETE FROM app.playbook_proposal_assessments",_=>"TRUNCATE app.playbook_proposal_assessments,app.playbook_proposal_decisions"};
        Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>InScope((_,db)=>db.Database.ExecuteSqlRawAsync(sql)))).SqlState);
    }
    [Theory,Trait("Feature","ProposalPersistence")]
    [InlineData("input")] [InlineData("template")] [InlineData("envelope")] [InlineData("actor")] [InlineData("audit")]
    [InlineData("flags")] [InlineData("extra-note")] [InlineData("parameters")] [InlineData("html")] [InlineData("error")]
    public async Task SqlCannotForgeProposalSourceContextControlsActorOrAudit(string invalid)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>{await GenerateProposal(runtime,f);});
        var ex=await Assert.ThrowsAnyAsync<Exception>(()=>InScope(async(_,db)=>
        {
            var copy=await db.PlaybookProposalAssessments.AsNoTracking().SingleAsync();copy.Id=Guid.NewGuid();
            if(invalid=="input"){var json=JsonNode.Parse(copy.ContextJson)!;json["incident"]!["status"]="CLOSED";copy.ContextJson=json.ToJsonString();}
            if(invalid=="template"){var json=JsonNode.Parse(copy.TemplateJson)!;json["steps"]![0]!["isRequired"]=false;copy.TemplateJson=json.ToJsonString();}
            if(invalid=="actor")copy.ActorUserId=f.Platform;
            if(invalid=="parameters")copy.ParametersJson="{\"think\":true}";
            if(invalid is "flags" or "extra-note" or "html")
            {var json=JsonNode.Parse(copy.NotesJson!)!;if(invalid=="flags")json["steps"]![0]!["requiresApproval"]=false;else if(invalid=="extra-note")json["publish"]=true;else json["steps"]![0]!["guidance"]="<script>INVALID</script>";copy.NotesJson=json.ToJsonString();}
            if(invalid=="error"){copy.Outcome="INVALID";copy.NotesJson=null;copy.ErrorCode="PRIVATE_ERROR";}
            copy.InputHash=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(copy.ContextJson)));
            copy.TemplateHash=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(copy.TemplateJson)));
            var env=JsonNode.Parse(copy.EnvelopeJson)!;env["inputHash"]=copy.InputHash;env["templateHash"]=copy.TemplateHash;if(invalid=="envelope")env["org"]=Guid.NewGuid();copy.EnvelopeJson=env.ToJsonString();
            copy.ContextToken="proposal-v1:"+Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(copy.EnvelopeJson)));
            db.PlaybookProposalAssessments.Add(copy);
            if(invalid!="audit")db.AuditEvents.Add(new AuditEvent{ActorType="USER",ActorUserId=copy.ActorUserId,OrganizationId=copy.OrganizationId,ResourceId=copy.Id,ResourceType="playbook_proposal_assessment",Action="ai.proposal.evaluated",Outcome="SUCCESS",CorrelationId=copy.CorrelationId,OccurredAt=copy.OccurredAt,DetailsJson=JsonSerializer.Serialize(new{kind=PlaybookProposalProtocol.Kind,copy.Outcome,copy.SourcePlaybookId,copy.SourceVersionId},OllamaLocalAssistant.Json)});
            await db.SaveChangesAsync();return true;
        }));
        var pg=ex as PostgresException??ex.InnerException as PostgresException;Assert.NotNull(pg);Assert.Contains(pg.SqlState,new[]{"23514","23503"});Assert.Equal(1,await InScope((_,db)=>db.PlaybookProposalAssessments.CountAsync()));
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalMigrationPreservesPriorSummaryHistoryAndRejectsLossyDowngrade()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeSummary(),async runtime=>{await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);});
        await InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261029164137_IncidentSummaryAssistance");await db.Database.MigrateAsync();return true;});
        await WithAssistant(new FakeProposal(),async runtime=>{await GenerateProposal(runtime,f);});
        var ex=await Assert.ThrowsAsync<PostgresException>(()=>InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261029164137_IncidentSummaryAssistance");return true;}));
        Assert.Contains("Cannot remove recorded playbook proposal assessments",ex.MessageText);Assert.Equal(1,await InScope((_,db)=>db.IncidentSummaryAssessments.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.PlaybookProposalAssessments.CountAsync()));
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalHttpRequiresAuthenticationCsrfAndExplicitPreconditions()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeProposal(),async runtime=>
        {
            var root=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}/playbook-proposals";
            using var anon=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});
            Assert.Equal(HttpStatusCode.Unauthorized,(await anon.PostAsJsonAsync(root,new{})).StatusCode);Assert.Equal(HttpStatusCode.Unauthorized,(await anon.GetAsync(root)).StatusCode);
            using var client=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
            var c=await ProposalContext(runtime,f);var command=ProposalCommand(c);
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(root,new{playbookId=c.PlaybookId,versionId=c.VersionId,expectedContext=c.ContextToken,reason="Sin revisiones"})).StatusCode);
            var csrf=client.DefaultRequestHeaders.GetValues("X-CSRF-TOKEN").Single();client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(root,command)).StatusCode);client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf);
            using var response=await client.PostAsJsonAsync(root,command);Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
            var row=Assert.Single((await ProposalHistory(runtime,f)).Items);using var detail=await client.GetAsync(root+"/"+row.Id);Assert.Equal(HttpStatusCode.OK,detail.StatusCode);Assert.True(detail.Headers.CacheControl!.NoStore);
            Assert.Equal(HttpStatusCode.OK,(await client.GetAsync(root)).StatusCode);
        });
    }
    [Theory,Trait("Feature","ProposalPersistence")]
    [InlineData("viewer")] [InlineData("analyst")] [InlineData("global")]
    public async Task ProposalGenerationAndHistoryDoNotGrantGlobalOrNonAdminAccess(string role)
    {
        var f=await ExecutionSeed();if(role!="global")await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
        var fake=new FakeProposal();await WithAssistant(fake,async runtime=>
        {
            var command=ProposalCommand(await ProposalContext(runtime,f));
            await Rejected(403,()=>Ai(runtime,s=>s.GenerateProposalAsync(f.Platform,f.Org,f.Incident.Id,command)));
            await Rejected(403,()=>Ai(runtime,s=>s.ProposalHistoryAsync(f.Platform,f.Org,f.Incident.Id)));
            Assert.Equal(0,fake.Calls);
        });
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalHistoryIsScopedAndPaginatedWithoutBorrowingAnotherIncident()
    {
        var f=await ExecutionSeed();var other=await RegisterIncident(f.Admin,f.Org);
        await WithAssistant(new FakeProposal(),async runtime=>
        {
            var a=await GenerateProposal(runtime,f);await GenerateProposal(runtime,f);
            var page=await ProposalHistory(runtime,f,limit:1);Assert.Single(page.Items);Assert.Equal(1,page.NextSkip);Assert.Single((await ProposalHistory(runtime,f,1,1)).Items);
            await Rejected(400,()=>ProposalHistory(runtime,f,-1));
            await Rejected(404,()=>Ai(runtime,s=>s.ProposalAssessmentAsync(f.Admin,f.Org,other.Id,a.Id)));
            Assert.Empty((await Ai(runtime,s=>s.ProposalHistoryAsync(f.Admin,f.Org,other.Id))).Items);
        });
    }
    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task LimitedRuntimeCanRecordAndReadProposalsButCannotChangeHistory()
    {
        var f=await ExecutionSeed();var role="openirp_proposal_"+Guid.NewGuid().ToString("N");var password="Runtime!9"+Guid.NewGuid().ToString("N");
        var builder=new NpgsqlConnectionStringBuilder(await InScope((_,db)=>Task.FromResult(db.Database.GetConnectionString())));
        await using var owner=new NpgsqlConnection(builder.ConnectionString);await owner.OpenAsync();
        await using(var create=new NpgsqlCommand($"CREATE ROLE {role} LOGIN NOINHERIT PASSWORD '{password}'",owner))await create.ExecuteNonQueryAsync();
        try
        {
            await using(var setting=new NpgsqlCommand("SELECT set_config('openirp.runtime_role',@role,false)",owner)){setting.Parameters.AddWithValue("role",role);await setting.ExecuteNonQueryAsync();}
            await using(var grants=new NpgsqlCommand(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory,"ci","grant-runtime.sql")),owner))await grants.ExecuteNonQueryAsync();
            builder.Username=role;builder.Password=password;
            await WithAssistant(new FakeProposal(),async runtime=>{var row=await GenerateProposal(runtime,f);Assert.True((await ReadProposal(runtime,f,row.Id)).IsCurrent);},builder.ConnectionString);
            await using var sql=new NpgsqlConnection(builder.ConnectionString);await sql.OpenAsync();
            foreach(var command in new[]{"UPDATE app.playbook_proposal_assessments SET reason='changed'","DELETE FROM app.playbook_proposal_assessments","TRUNCATE app.playbook_proposal_assessments"})
            {await using var write=new NpgsqlCommand(command,sql);Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>write.ExecuteNonQueryAsync())).SqlState);}
        }
        finally{NpgsqlConnection.ClearAllPools();await using var cleanup=new NpgsqlCommand($"DROP OWNED BY {role}; DROP ROLE {role};",owner);await cleanup.ExecuteNonQueryAsync();}
    }

    [Fact,Trait("Feature","ProposalPersistence")]
    public async Task ProposalCallerCancellationDoesNotPersistAnAssessment()
    {
        var f=await ExecutionSeed();using var cancel=new CancellationTokenSource();
        var fake=new FakeProposal((_,ct)=>{cancel.Cancel();ct.ThrowIfCancellationRequested();throw new InvalidOperationException();});
        await WithAssistant(fake,async runtime=>
        {
            var command=ProposalCommand(await ProposalContext(runtime,f));
            await Assert.ThrowsAnyAsync<OperationCanceledException>(()=>GenerateProposal(runtime,f,command,cancel.Token));
            Assert.Empty((await ProposalHistory(runtime,f)).Items);
        });
    }
}
