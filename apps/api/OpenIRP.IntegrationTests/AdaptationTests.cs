using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;
using OpenIRP.Application.Assistance;
using OpenIRP.Application.Executions;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private Task<AssistanceContext> AdaptContext(WebApplicationFactory<Program> runtime,ExecutionFixture f,ExecutionItem e,Guid? actor=null)=>
        Ai(runtime,s=>s.AdaptationContextAsync(actor??f.Admin,f.Org,f.Incident.Id,e.Id,e.Tasks[0].Id));
    private async Task<AssistanceAssessmentItem> Adapt(WebApplicationFactory<Program> runtime,ExecutionFixture f,ExecutionItem e,AdaptStep? request=null)
    {
        var c=await AdaptContext(runtime,f,e);
        return await Ai(runtime,s=>s.AdaptStepAsync(f.Admin,f.Org,f.Incident.Id,e.Id,e.Tasks[0].Id,request??new(c.IncidentRevision,c.ExecutionRevision,c.ContextToken,"ADAPT_REASON_NOT_SENT_TO_MODEL")));
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationIsMinimalInformationalAndHumanReviewNeverReplacesStepControls()
    {
        var f=await ExecutionSeed(approvals:true,approvalEvidence:true);var e=await BeginExecution(f);
        await Evidence(s=>s.RegisterAsync(f.Admin,f.Org,f.Incident.Id,new(EvidenceKind.Text,EvidenceClassification.Restricted,"RESTRICTED_TITLE","RESTRICTED_BODY",null,null,e.IncidentRevision,"Registro privado")));
        e=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));var fake=new FakeAssistant();var real=Environment.GetEnvironmentVariable("OPENIRP_TEST_ADAPT_AI")=="true";
        await WithAssistant(real?null:fake,async runtime=>
        {
            var c=await AdaptContext(runtime,f,e);Assert.Equal("ADAPT_STEP",c.Kind);Assert.True(c.Input.IsRequired);Assert.True(c.Input.RequiresApproval);Assert.True(c.Input.RequiresEvidence);
            var result=await Adapt(runtime,f,e);if(real)Console.WriteLine($"REAL_ADAPT_RESULT outcome={result.Outcome} error={result.ErrorCode} model={result.Model} durationMs={result.DurationMs}");
            Assert.Equal("VALID",result.Outcome);Assert.Equal("ADAPT_STEP",result.Kind);Assert.Equal(OllamaLocalAssistant.AdaptPromptVersion,result.PromptVersion);Assert.True(result.IsCurrent);Assert.True(result.RequiresHumanReview);Assert.False(result.AuthorizesExecution);Assert.False(result.OriginalResponseStored);
            var input=JsonSerializer.Serialize(real?c.Input:fake.Captured,OllamaLocalAssistant.Json);
            foreach(var secret in new[]{"RESTRICTED_BODY","RESTRICTED_TITLE","ADAPT_REASON_NOT_SENT_TO_MODEL",f.Org.ToString(),f.Admin.ToString(),e.Id.ToString()})Assert.DoesNotContain(secret,input);
            Assert.Null(c.Input.Severity);Assert.Contains(c.Input.Capabilities,x=>x.Availability=="UNKNOWN");
            await ReviewAi(runtime,f,e,result.Id,ReviewCommand(result));Assert.True((await ReadAssessment(runtime,f,e,result.Id)).IsAcceptanceCurrent);
            var after=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));Assert.Equal(e.Revision,after.Revision);Assert.Equal(e.IncidentRevision,after.IncidentRevision);Assert.Equal(e.Tasks,after.Tasks);Assert.Equal(e.Dependencies,after.Dependencies);
            Assert.Equal(c.ContextToken,(await AdaptContext(runtime,f,e)).ContextToken);Assert.Empty(await InScope((_,db)=>db.StepApprovals.ToListAsync()));
            if(!real){Assert.Equal(1,fake.AdaptCalls);Assert.Equal(1,fake.Calls);}
            e=await AssignTask(f,e,e.Tasks[0].Id);await Rejected(409,()=>TaskState(f,e,e.Tasks[0].Id,ExecutionTaskState.InProgress));
        });
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationRejectsUnsupportedAssumptionsFromProviderEvenWhenMarkedValid()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        var fake=new FakeAssistant(input=>Task.FromResult(Healthy(input) with {Recommendation=new(input.StepCode,"Revisar paso",[],["Supuesto no comprobado"])}));
        await WithAssistant(fake,async runtime=>
        {
            var result=await Adapt(runtime,f,e);Assert.Equal("INVALID",result.Outcome);Assert.Null(result.Recommendation);
            Assert.Equal("ai_invalid_output",result.ErrorCode);Assert.Equal(1,fake.Calls);
            Assert.Equal(e.Tasks,(await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id))).Tasks);
        });
    }
    [Theory,Trait("Feature","AdaptStep")]
    [InlineData("openirp-adapt-step-v1")] [InlineData("openirp-adapt-step-v2")] [InlineData("openirp-adapt-step-v3")]
    public async Task AdaptationV4KeepsEarlierPromptsAsValidHistoryWithoutRelabelingOrReusingThem(string legacyPrompt)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var explanation=await Explain(runtime,f,e);
            var legacyId=await InScope(async(_,db)=>
            {
                var legacy=await db.AssistanceAssessments.AsNoTracking().SingleAsync(a=>a.Id==explanation.Id);
                legacy.Id=Guid.NewGuid();legacy.Kind="ADAPT_STEP";legacy.PromptVersion=legacyPrompt;legacy.CorrelationId=Guid.NewGuid();
                db.AssistanceAssessments.Add(legacy);
                db.AuditEvents.Add(new AuditEvent {ActorType="USER",ActorUserId=legacy.ActorUserId,OrganizationId=legacy.OrganizationId,CorrelationId=legacy.CorrelationId,
                    Action="ai.assistance.evaluated",Outcome="SUCCESS",ResourceType="assistance_assessment",ResourceId=legacy.Id,OccurredAt=legacy.OccurredAt,DetailsJson="{\"kind\":\"ADAPT_STEP\",\"outcome\":\"VALID\"}"});
                await db.SaveChangesAsync();return legacy.Id;
            });
            var history=await ReadAssessment(runtime,f,e,legacyId);
            Assert.Equal("VALID",history.Outcome);Assert.Equal(legacyPrompt,history.PromptVersion);Assert.False(history.IsCurrent);
            var current=await Adapt(runtime,f,e);Assert.Equal("openirp-adapt-step-v4",current.PromptVersion);Assert.Equal("VALID",current.Outcome);
            await ReviewAi(runtime,f,e,current.Id,ReviewCommand(current));
            Assert.Equal("VALID",(await ReadAssessment(runtime,f,e,legacyId)).Outcome);
        });
    }
    [Theory,Trait("Feature","AdaptStep")]
    [InlineData("UNAVAILABLE")] [InlineData("INVALID")]
    public async Task FailedAdaptationIsAuditableAndManualResponseRemainsAvailable(string outcome)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(_=>Task.FromResult(new LocalAssistantReply("qwen3:4b-instruct",null,outcome,"ai_unavailable",null))),async runtime=>
        {var result=await Adapt(runtime,f,e);Assert.Equal(outcome,result.Outcome);Assert.Null(result.Recommendation);Assert.False(result.IsCurrent);Assert.Single((await AiHistory(runtime,f,e)).Items);});
        e=await AssignTask(f,e,e.Tasks[0].Id);e=await TaskState(f,e,e.Tasks[0].Id,ExecutionTaskState.InProgress);Assert.Equal("IN_PROGRESS",e.Tasks[0].Status);
    }
    [Theory,Trait("Feature","AdaptStep")]
    [InlineData("incident")] [InlineData("execution")] [InlineData("context")]
    public async Task StaleAdaptationPreconditionsDoNotInvokeTheModel(string field)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var fake=new FakeAssistant();await WithAssistant(fake,async runtime=>
        {
            var c=await AdaptContext(runtime,f,e);var request=new AdaptStep(c.IncidentRevision,c.ExecutionRevision,c.ContextToken,"Adaptar");
            request=field switch {"incident"=>request with{ExpectedIncidentRevision=0},"execution"=>request with{ExpectedExecutionRevision=0},_=>request with{ExpectedContext="old"}};
            await Rejected(409,()=>Adapt(runtime,f,e,request));Assert.Equal(0,fake.AdaptCalls);
        });
    }
    [Theory,Trait("Feature","AdaptStep")]
    [InlineData("viewer")] [InlineData("unassigned")] [InlineData("global")]
    public async Task AdaptationRequiresAnAssignedLocalWriterWithoutGlobalBypass(string role)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var fake=new FakeAssistant();
        if(role!="global")await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
        await WithAssistant(fake,async runtime=>{await Rejected(403,()=>AdaptContext(runtime,f,e,f.Platform));Assert.Equal(0,fake.Calls);});
    }
    [Theory,Trait("Feature","AdaptStep")]
    [InlineData("hold")] [InlineData("assignment")] [InlineData("withdrawal")]
    public async Task AdaptationDiscardsOutputWhenContextChangesDuringInference(string change)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var evidence=await AddEvidence(f);e=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));
        var fake=new FakeAssistant(async input=>{if(change=="hold")await HoldVersion(f);else if(change=="assignment")await AssignTask(f,e,e.Tasks[0].Id);else await Evidence(s=>s.WithdrawAsync(f.Admin,f.Org,f.Incident.Id,evidence.Evidence.Id,new(1,"Cambio de contexto")));return Healthy(input);});
        await WithAssistant(fake,async runtime=>{var result=await Adapt(runtime,f,e);Assert.Equal("STALE",result.Outcome);Assert.Null(result.Recommendation);Assert.False(result.IsCurrent);Assert.Single((await AiHistory(runtime,f,e)).Items);Assert.Equal(1,fake.AdaptCalls);});
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationRevalidatesAccessAfterInferenceAndDoesNotStoreDeniedOutput()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        var fake=new FakeAssistant(async input=>{await InScope(async(_,db)=>{(await db.Users.SingleAsync(u=>u.Id==f.Admin)).IsActive=false;await db.SaveChangesAsync();return true;});return Healthy(input);});
        await WithAssistant(fake,async runtime=>{await Rejected(403,()=>Adapt(runtime,f,e));Assert.Equal(0,await InScope((_,db)=>db.AssistanceAssessments.CountAsync()));});
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationAuditFailureRollsBackAssessment()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("CREATE FUNCTION audit.fail_adapt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='ai.assistance.evaluated' AND NEW.details_json->>'kind'='ADAPT_STEP' THEN RAISE EXCEPTION 'Injected audit failure'; END IF; RETURN NEW; END;$$; CREATE TRIGGER fail_adapt BEFORE INSERT ON audit.audit_events FOR EACH ROW EXECUTE FUNCTION audit.fail_adapt()"));
        await WithAssistant(new FakeAssistant(),async runtime=>{await Assert.ThrowsAsync<DbUpdateException>(()=>Adapt(runtime,f,e));});
        Assert.Equal(0,await InScope((_,db)=>db.AssistanceAssessments.CountAsync()));Assert.Equal(e.Revision,(await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id))).Revision);
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationAndExplanationHaveIndependentDefinitiveReviews()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var explanation=await Explain(runtime,f,e);var adapted=await Adapt(runtime,f,e);
            await ReviewAi(runtime,f,e,explanation.Id,ReviewCommand(explanation,AssistanceDecision.Rejected));
            await ReviewAi(runtime,f,e,adapted.Id,ReviewCommand(adapted));
            var history=await AiHistory(runtime,f,e);Assert.Equal(2,history.Items.Count);Assert.Equal("REJECTED",history.Items.Single(x=>x.Kind=="EXPLAIN_STEP").ReviewStatus);Assert.True(history.Items.Single(x=>x.Kind=="ADAPT_STEP").IsAcceptanceCurrent);
            await Rejected(409,()=>ReviewAi(runtime,f,e,adapted.Id,ReviewCommand(adapted)),"ai_assessment_already_reviewed");
        });
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationCannotBorrowAContextFromAnotherOrganization()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var beta=await Act(s=>s.CreateOrganizationAsync(f.Platform,new("beta","beta","CL",Account("beta"))));
        var admin=await InScope((_,db)=>db.OrganizationMemberships.Where(m=>m.OrganizationId==beta.Id).Select(m=>m.UserId).SingleAsync());
        var fake=new FakeAssistant();await WithAssistant(fake,async runtime=>
        {
            var c=await AdaptContext(runtime,f,e);
            await Rejected(404,()=>Ai(runtime,s=>s.AdaptStepAsync(admin,beta.Id,f.Incident.Id,e.Id,e.Tasks[0].Id,new(c.IncidentRevision,c.ExecutionRevision,c.ContextToken,"Cruce prohibido"))));Assert.Equal(0,fake.AdaptCalls);
        });
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationMigrationPreservesExistingExplanationsAndReviewsAndBlocksLossyDowngrade()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var explanation=await Explain(runtime,f,e);await ReviewAi(runtime,f,e,explanation.Id,ReviewCommand(explanation));
            await InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261028015408_HumanAssistanceReviews");await db.Database.MigrateAsync();return true;});
            Assert.True((await ReadAssessment(runtime,f,e,explanation.Id)).IsAcceptanceCurrent);
            var adapted=await Adapt(runtime,f,e);Assert.Equal("VALID",adapted.Outcome);
            var error=await Assert.ThrowsAsync<PostgresException>(()=>InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261028015408_HumanAssistanceReviews");return true;}));Assert.Contains("Cannot remove recorded step adaptations",error.MessageText);
            Assert.Equal(2,await InScope((_,db)=>db.AssistanceAssessments.CountAsync()));Assert.True((await ReadAssessment(runtime,f,e,explanation.Id)).IsAcceptanceCurrent);
        });
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task AdaptationHttpRequiresAuthenticationCsrfExplicitRevisionsAndReturnsTypedHistory()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var root=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}/executions/{e.Id}/tasks/{e.Tasks[0].Id}";
            using var anonymous=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});Assert.Equal(HttpStatusCode.Unauthorized,(await anonymous.GetAsync(root+"/adaptation-context")).StatusCode);
            using var client=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");
            var c=await AdaptContext(runtime,f,e);var command=new AdaptStep(c.IncidentRevision,c.ExecutionRevision,c.ContextToken,"Adaptar a capacidades declaradas");
            using var context=await client.GetAsync(root+"/adaptation-context");Assert.True(context.Headers.CacheControl!.NoStore);
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(root+"/adaptation",new{expectedContext=c.ContextToken,reason="Faltan revisiones"})).StatusCode);
            var csrf=client.DefaultRequestHeaders.GetValues("X-CSRF-TOKEN").Single();client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(root+"/adaptation",command)).StatusCode);
            client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf);using var response=await client.PostAsJsonAsync(root+"/adaptation",command);Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
            Assert.Equal("ADAPT_STEP",Assert.Single((await AiHistory(runtime,f,e)).Items).Kind);
        });
    }
    [Theory,Trait("Feature","AdaptStep")]
    [InlineData("prompt")] [InlineData("audit-kind")]
    public async Task DatabaseRejectsMismatchedAdaptationPromptOrAuditKind(string invalid)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            await Explain(runtime,f,e);
            var error=await Assert.ThrowsAnyAsync<Exception>(()=>InScope(async(_,db)=>
            {
                var row=await db.AssistanceAssessments.AsNoTracking().SingleAsync();row.Id=Guid.NewGuid();row.Kind="ADAPT_STEP";
                if(invalid!="prompt")row.PromptVersion=OllamaLocalAssistant.AdaptPromptVersion;
                db.AssistanceAssessments.Add(row);db.AuditEvents.Add(new AuditEvent {ActorType="USER",ActorUserId=row.ActorUserId,OrganizationId=row.OrganizationId,CorrelationId=row.CorrelationId,
                    Action="ai.assistance.evaluated",Outcome="SUCCESS",ResourceType="assistance_assessment",ResourceId=row.Id,OccurredAt=row.OccurredAt,DetailsJson="{\"kind\":\"EXPLAIN_STEP\",\"outcome\":\"VALID\"}"});
                await db.SaveChangesAsync();return true;
            }));
            var pg=error as PostgresException??error.InnerException as PostgresException;Assert.NotNull(pg);Assert.Equal("23514",pg.SqlState);
            Assert.Equal(1,await InScope((_,db)=>db.AssistanceAssessments.CountAsync()));
        });
    }
    [Fact,Trait("Feature","AdaptStep")]
    public async Task StaleAdaptationMustBeRegeneratedOrExplicitlyRejected()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Adapt(runtime,f,e);e=await AssignTask(f,e,e.Tasks[0].Id);var stale=await ReadAssessment(runtime,f,e,row.Id);
            Assert.False(stale.IsCurrent);await Rejected(409,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(stale)),"ai_current_recommendation_required");
            var review=await ReviewAi(runtime,f,e,row.Id,ReviewCommand(stale,AssistanceDecision.Rejected));Assert.False(review.AssessmentWasCurrent);
            var fresh=await Adapt(runtime,f,e);await ReviewAi(runtime,f,e,fresh.Id,ReviewCommand(fresh));Assert.True((await ReadAssessment(runtime,f,e,fresh.Id)).IsAcceptanceCurrent);
        });
    }

}
