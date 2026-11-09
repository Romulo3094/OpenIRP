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
using OpenIRP.Application.Executions;
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private sealed class FakeSummary(Func<IncidentSummaryInput,Task<LocalAssistantReply>>? act=null):ILocalAssistant
    {
        public int Calls;public IncidentSummaryInput? Captured;
        public Task<LocalAssistantReply> ProposeAsync(PlaybookProposalInput input,CancellationToken ct=default)=>throw new InvalidOperationException("Wrong assistance kind");
        public Task<LocalAssistantReply> SummarizeAsync(IncidentSummaryInput input,CancellationToken ct=default){Calls++;Captured=input;return act is null?Task.FromResult(HealthySummary()):act(input);}
        public Task<LocalAssistantReply> ExplainAsync(AssistanceInput input,CancellationToken ct=default)=>throw new InvalidOperationException("Wrong assistance kind");
        public Task<LocalAssistantReply> AdaptAsync(AssistanceInput input,CancellationToken ct=default)=>throw new InvalidOperationException("Wrong assistance kind");
    }
    private static LocalAssistantReply HealthySummary()=>new("qwen3:4b-instruct",new string('a',64),"VALID",null,null){Summary=new("Estado declarado sujeto a revision humana",["No certifica eficacia ni cierre"],["Se conservan datos desconocidos"])};
    private Task<IncidentSummaryContext> SummaryContext(WebApplicationFactory<Program> runtime,Guid actor,Guid org,Guid incident)=>Ai(runtime,s=>s.SummaryContextAsync(actor,org,incident));
    private async Task<IncidentSummaryAssessmentItem> Summarize(WebApplicationFactory<Program> runtime,Guid actor,Guid org,Guid incident,SummarizeIncident? command=null)
    {var c=await SummaryContext(runtime,actor,org,incident);return await Ai(runtime,s=>s.SummarizeIncidentAsync(actor,org,incident,command??new(c.IncidentRevision,c.ContextToken,"PRIVATE_SUMMARY_REASON")));}
    private Task<IncidentSummaryAssessmentItem> ReadSummary(WebApplicationFactory<Program> runtime,Guid actor,Guid org,Guid incident,Guid id)=>Ai(runtime,s=>s.SummaryAssessmentAsync(actor,org,incident,id));
    private static ReviewIncidentSummary SummaryDecision(IncidentSummaryAssessmentItem row,AssistanceDecision decision=AssistanceDecision.Accepted)=>new(decision,row.ReviewContext.IncidentRevision,row.ReviewContext.ContextToken,"Criterio humano de pertinencia");
    private Task<IncidentSummaryReviewItem> DecideSummary(WebApplicationFactory<Program> runtime,Guid actor,Guid org,Guid incident,Guid id,ReviewIncidentSummary command)=>Ai(runtime,s=>s.ReviewSummaryAsync(actor,org,incident,id,command));

    [Fact,Trait("Feature","IncidentSummary")]
    public async Task SummaryUsesOnlyStructuredStateAndNeverAuthorizesActionsOrClosure()
    {
        var f=await ExecutionSeed(customize:c=>c with{Steps=c.Steps.Select(s=>s with{Instructions="PRIVATE_STEP_INSTRUCTIONS"}).ToArray()});var e=await BeginExecution(f);
        await Evidence(s=>s.RegisterAsync(f.Admin,f.Org,f.Incident.Id,new(EvidenceKind.Text,EvidenceClassification.Restricted,"PRIVATE_EVIDENCE_TITLE","PRIVATE_EVIDENCE_BODY",null,null,e.IncidentRevision,"Dato privado")));
        e=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));var fake=new FakeSummary();var real=Environment.GetEnvironmentVariable("OPENIRP_TEST_SUMMARY_AI")=="true";
        await WithAssistant(real?null:fake,async runtime=>
        {
            var context=await SummaryContext(runtime,f.Admin,f.Org,f.Incident.Id);Assert.Equal(1,context.Input.Executions.Total);Assert.Equal(1,context.Input.Executions.Active);Assert.Equal(3,context.Input.Tasks.Pending);Assert.Null(context.Input.Severity);
            var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);if(real)Console.WriteLine($"REAL_SUMMARY_RESULT outcome={row.Outcome} error={row.ErrorCode} model={row.Model} digest={row.ModelDigest} durationMs={row.DurationMs}");
            Assert.Equal("VALID",row.Outcome);Assert.NotNull(row.Summary);Assert.True(row.IsCurrent);Assert.True(row.RequiresHumanReview);Assert.False(row.AuthorizesExecution);Assert.False(row.AuthorizesClosure);Assert.False(row.OriginalResponseStored);
            var sent=JsonSerializer.Serialize(real?context.Input:fake.Captured,OllamaLocalAssistant.Json);
            foreach(var value in new[]{"PRIVATE_STEP_INSTRUCTIONS","PRIVATE_EVIDENCE_BODY","PRIVATE_EVIDENCE_TITLE","PRIVATE_SUMMARY_REASON",f.Admin.ToString(),f.Org.ToString(),e.Id.ToString()})Assert.DoesNotContain(value,sent);
            Assert.Equal(Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(sent))),row.InputHash);
            var review=await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row));Assert.False(review.AuthorizesClosure);Assert.True((await ReadSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id)).IsAcceptanceCurrent);
            Assert.Equal(context.ContextToken,(await SummaryContext(runtime,f.Admin,f.Org,f.Incident.Id)).ContextToken);
            var after=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));Assert.Equal(e.Revision,after.Revision);Assert.Equal(e.IncidentRevision,after.IncidentRevision);Assert.Equal(e.Tasks,after.Tasks);
            var audit=await InScope((_,db)=>db.AuditEvents.SingleAsync(a=>a.Action=="ai.summary.reviewed"));Assert.Equal(review.CorrelationId,audit.CorrelationId);Assert.DoesNotContain(review.Reason,audit.DetailsJson);
            await Rejected(409,()=>DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row)),"summary_already_reviewed");
        });
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task RegisteredIncidentWithoutExecutionsCanBeSummarizedAndReviewedWithModelDisabled()
    {
        var seed=await Seed();var incident=await RegisterIncident(seed.Admin,seed.Org.Id);IncidentSummaryAssessmentItem row=null!;
        await WithAssistant(new FakeSummary(),async runtime=>{var c=await SummaryContext(runtime,seed.Admin,seed.Org.Id,incident.Id);Assert.Equal(0,c.Input.Executions.Total);Assert.Equal(0,c.Input.Tasks.Total);row=await Summarize(runtime,seed.Admin,seed.Org.Id,incident.Id);});
        var review=await DecideSummary(app,seed.Admin,seed.Org.Id,incident.Id,row.Id,SummaryDecision(row));Assert.Equal("ACCEPTED",review.Decision);
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task CancelledExecutionsRemainInHistoricalTaskCountsWithoutAuthorizingPendingTasks()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await Executions(s=>s.CancelAsync(f.Admin,f.Org,f.Incident.Id,e.Id,new(e.Revision,e.IncidentRevision,"Cancelar respuesta")));
        await WithAssistant(new FakeSummary(),async runtime=>{var c=await SummaryContext(runtime,f.Admin,f.Org,f.Incident.Id);Assert.Equal(1,c.Input.Executions.Cancelled);Assert.Equal(0,c.Input.Executions.Active);Assert.Equal(3,c.Input.Tasks.Pending);Assert.Equal("VALID",(await Summarize(runtime,f.Admin,f.Org,f.Incident.Id)).Outcome);});
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("viewer")] [InlineData("unassigned")] [InlineData("global")] [InlineData("task-only")]
    public async Task SummaryRequiresIncidentAssignmentRatherThanOnlyOneTask(string role)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        if(role!="global")
        {var member=await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));if(role=="task-only")e=await AssignTask(f,e,e.Tasks[0].Id,member.Id);}
        var fake=new FakeSummary();await WithAssistant(fake,async runtime=>{await Rejected(403,()=>SummaryContext(runtime,f.Platform,f.Org,f.Incident.Id));Assert.Equal(0,fake.Calls);});
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task AssignedIncidentAnalystCanSummarizeWithoutGlobalDecisionPowers()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var member=await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.Analyst)));
        await Incidents(s=>s.AssignAsync(f.Admin,f.Org,f.Incident.Id,new(member.Id,"Responsable del incidente",e.IncidentRevision)));
        await WithAssistant(new FakeSummary(),async runtime=>{var row=await Summarize(runtime,f.Platform,f.Org,f.Incident.Id);await DecideSummary(runtime,f.Platform,f.Org,f.Incident.Id,row.Id,SummaryDecision(row));Assert.True((await ReadSummary(runtime,f.Platform,f.Org,f.Incident.Id,row.Id)).IsAcceptanceCurrent);});
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("revision")] [InlineData("context")]
    public async Task StaleSummaryRequestsNeverInvokeTheModel(string field)
    {
        var f=await ExecutionSeed();var fake=new FakeSummary();await WithAssistant(fake,async runtime=>{var c=await SummaryContext(runtime,f.Admin,f.Org,f.Incident.Id);var command=new SummarizeIncident(field=="revision"?0:c.IncidentRevision,field=="context"?"old":c.ContextToken,"Resumir");await Rejected(409,()=>Summarize(runtime,f.Admin,f.Org,f.Incident.Id,command));Assert.Equal(0,fake.Calls);});
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("assignment")] [InlineData("hold")] [InlineData("evidence")]
    public async Task SummaryBecomesStaleWhenContextChangesDuringInference(string change)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var evidence=await AddEvidence(f);e=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));
        var fake=new FakeSummary(async _=>{if(change=="assignment")await AssignTask(f,e,e.Tasks[0].Id);else if(change=="hold")await HoldVersion(f);else await Evidence(s=>s.WithdrawAsync(f.Admin,f.Org,f.Incident.Id,evidence.Evidence.Id,new(1,"Cambio")));return HealthySummary();});
        await WithAssistant(fake,async runtime=>{var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);Assert.Equal("STALE",row.Outcome);Assert.Null(row.Summary);Assert.False(row.IsCurrent);});
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("account")] [InlineData("membership")] [InlineData("lockout")]
    public async Task SummaryRevalidatesAccessAfterInference(string change)
    {
        var f=await ExecutionSeed();await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        var fake=new FakeSummary(async _=>{await InScope(async(_,db)=>{if(change=="membership")(await db.OrganizationMemberships.SingleAsync(m=>m.Id==f.Membership)).Status=MembershipStatus.Suspended;else{var u=await db.Users.SingleAsync(u=>u.Id==f.Admin);if(change=="account")u.IsActive=false;else u.LockoutEnd=DateTimeOffset.UtcNow.AddHours(1);}await db.SaveChangesAsync();return true;});return HealthySummary();});
        await WithAssistant(fake,async runtime=>{await Rejected(403,()=>Summarize(runtime,f.Admin,f.Org,f.Incident.Id));Assert.Equal(0,await InScope((_,db)=>db.IncidentSummaryAssessments.CountAsync()));});
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("UNAVAILABLE")] [InlineData("INVALID")]
    public async Task FailedSummaryIsAuditableAndDoesNotBlockManualResponse(string outcome)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeSummary(_=>Task.FromResult(new LocalAssistantReply("qwen3:4b-instruct",null,outcome,"ai_unavailable",null))),async runtime=>
        {var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);Assert.Equal(outcome,row.Outcome);Assert.Null(row.Summary);Assert.Equal("NOT_APPLICABLE",row.ReviewStatus);await Rejected(409,()=>DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row)),"valid_summary_required");});
        e=await AssignTask(f,e,e.Tasks[0].Id);await TaskState(f,e,e.Tasks[0].Id,ExecutionTaskState.InProgress);
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task SummaryHistoryIsPaginatedAndStaleAcceptanceCannotBeReused()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeSummary(),async runtime=>
        {
            var first=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);var second=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);
            var page=await Ai(runtime,s=>s.SummaryHistoryAsync(f.Admin,f.Org,f.Incident.Id,0,1));Assert.Equal(first.Id,Assert.Single(page.Items).Id);Assert.Equal(1,page.NextSkip);
            await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,first.Id,SummaryDecision(first));e=await AssignTask(f,e,e.Tasks[0].Id);
            var stale=await ReadSummary(runtime,f.Admin,f.Org,f.Incident.Id,second.Id);Assert.False(stale.IsCurrent);Assert.False((await ReadSummary(runtime,f.Admin,f.Org,f.Incident.Id,first.Id)).IsAcceptanceCurrent);
            await Rejected(409,()=>DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,second.Id,SummaryDecision(stale)),"current_summary_required");
            var rejected=await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,second.Id,SummaryDecision(stale,AssistanceDecision.Rejected));Assert.False(rejected.AssessmentWasCurrent);
            await Rejected(400,()=>Ai(runtime,s=>s.SummaryHistoryAsync(f.Admin,f.Org,f.Incident.Id,-1,1)));
        });
    }

    [Fact,Trait("Feature","IncidentSummary")]
    public async Task SummaryRoutesAndReviewCannotBorrowAnotherOrganizationScope()
    {
        var f=await ExecutionSeed();var beta=await Act(s=>s.CreateOrganizationAsync(f.Platform,new("beta","beta","CL",Account("beta"))));var actor=await InScope((_,db)=>db.OrganizationMemberships.Where(m=>m.OrganizationId==beta.Id).Select(m=>m.UserId).SingleAsync());var incident=await RegisterIncident(actor,beta.Id);
        await WithAssistant(new FakeSummary(),async runtime=>
        {
            var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);await Rejected(404,()=>SummaryContext(runtime,actor,beta.Id,f.Incident.Id));
            await Rejected(404,()=>ReadSummary(runtime,actor,beta.Id,incident.Id,row.Id));var c=await SummaryContext(runtime,actor,beta.Id,incident.Id);
            await Rejected(404,()=>DecideSummary(runtime,actor,beta.Id,incident.Id,row.Id,new(AssistanceDecision.Accepted,c.IncidentRevision,c.ContextToken,"Cruce prohibido")));
        });
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task ConcurrentSummaryReviewsHaveOneDefinitiveWinner()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeSummary(),async runtime=>
        {
            var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);async Task<int> Attempt(AssistanceDecision d){try{await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row,d));return 200;}catch(IdentityOperationException ex){return ex.StatusCode;}}
            Assert.Equal(new[]{200,409},(await Race(()=>Attempt(AssistanceDecision.Accepted),()=>Attempt(AssistanceDecision.Rejected))).Order().ToArray());
            Assert.Equal(1,await InScope((_,db)=>db.IncidentSummaryReviews.CountAsync()));Assert.Equal(1,await InScope((_,db)=>db.AuditEvents.CountAsync(a=>a.Action=="ai.summary.reviewed")));
        });
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("assessment","update")] [InlineData("assessment","delete")] [InlineData("assessment","truncate")]
    [InlineData("review","update")] [InlineData("review","delete")] [InlineData("review","truncate")]
    public async Task SummaryHistoryIsAppendOnlyInEfAndSql(string table,string operation)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeSummary(),async runtime=>{var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row));});
        await InScope(async(_,db)=>{if(table=="assessment"){var row=await db.IncidentSummaryAssessments.SingleAsync();if(operation=="delete")db.Remove(row);else row.Reason="alterado";}else{var row=await db.IncidentSummaryReviews.SingleAsync();if(operation=="delete")db.Remove(row);else row.Reason="alterado";}await Assert.ThrowsAsync<InvalidOperationException>(()=>db.SaveChangesAsync());return true;});
        var target=table=="assessment"?"app.incident_summary_assessments":"app.incident_summary_reviews";
        var sql=operation switch {"update"=>$"UPDATE {target} SET reason='alterado'","delete"=>$"DELETE FROM {target}",_=>table=="assessment"?"TRUNCATE app.incident_summary_reviews,app.incident_summary_assessments":"TRUNCATE app.incident_summary_reviews"};
        Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>InScope((_,db)=>db.Database.ExecuteSqlRawAsync(sql)))).SqlState);
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("evaluated")] [InlineData("reviewed")]
    public async Task SummaryAuditFailureRollsBackAndAllowsRetry(string sink)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeSummary(),async runtime=>
        {
            IncidentSummaryAssessmentItem? row=sink=="reviewed"?await Summarize(runtime,f.Admin,f.Org,f.Incident.Id):null;
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("CREATE FUNCTION audit.fail_summary() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action IN('ai.summary.evaluated','ai.summary.reviewed') THEN RAISE EXCEPTION 'Injected audit failure'; END IF; RETURN NEW; END;$$; CREATE TRIGGER fail_summary BEFORE INSERT ON audit.audit_events FOR EACH ROW EXECUTE FUNCTION audit.fail_summary()"));
            if(row is null)await Assert.ThrowsAsync<DbUpdateException>(()=>Summarize(runtime,f.Admin,f.Org,f.Incident.Id));else await Assert.ThrowsAsync<DbUpdateException>(()=>DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row)));
            Assert.Equal(sink=="reviewed"?1:0,await InScope((_,db)=>db.IncidentSummaryAssessments.CountAsync()));Assert.Equal(0,await InScope((_,db)=>db.IncidentSummaryReviews.CountAsync()));
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("DROP TRIGGER fail_summary ON audit.audit_events; DROP FUNCTION audit.fail_summary()"));
            if(row is null)await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);else await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row));
        });
    }
    [Theory,Trait("Feature","IncidentSummary")]
    [InlineData("assessment","context")] [InlineData("assessment","audit")] [InlineData("assessment","actor")]
    [InlineData("review","current")] [InlineData("review","audit")] [InlineData("review","scope")]
    public async Task SqlCannotForgeSummaryContextActorScopeOrAtomicAudit(string table,string invalid)
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeSummary(),async runtime=>
        {
            var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);
            var ex=await Assert.ThrowsAnyAsync<Exception>(()=>InScope(async(_,db)=>
            {
                Guid id;Guid actor=f.Admin;bool current=true;
                if(table=="assessment")
                {
                    var copy=await db.IncidentSummaryAssessments.AsNoTracking().SingleAsync();copy.Id=Guid.NewGuid();id=copy.Id;
                    if(invalid=="context"){var json=JsonNode.Parse(copy.ContextJson)!;json["status"]="CLOSED";copy.ContextJson=json.ToJsonString();copy.InputHash=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(copy.ContextJson)));}
                    if(invalid=="actor")copy.ActorUserId=actor=f.Platform;db.IncidentSummaryAssessments.Add(copy);
                }
                else
                {
                    id=Guid.NewGuid();current=invalid!="current";db.IncidentSummaryReviews.Add(new(){Id=id,OrganizationId=f.Org,IncidentId=invalid=="scope"?Guid.NewGuid():f.Incident.Id,AssessmentId=row.Id,IncidentRevision=row.IncidentRevision,ContextToken=row.ContextToken,Decision="REJECTED",Reason="Intento SQL",AssessmentWasCurrent=current,ActorUserId=actor,CorrelationId=row.CorrelationId,OccurredAt=row.OccurredAt});
                }
                if(invalid!="audit")db.AuditEvents.Add(new AuditEvent{ActorType="USER",ActorUserId=actor,OrganizationId=f.Org,ResourceId=id,ResourceType=table=="assessment"?"incident_summary_assessment":"incident_summary_review",Action=table=="assessment"?"ai.summary.evaluated":"ai.summary.reviewed",Outcome="SUCCESS",CorrelationId=row.CorrelationId,OccurredAt=row.OccurredAt,DetailsJson=table=="assessment"?"{\"kind\":\"SUMMARIZE_INCIDENT\",\"outcome\":\"VALID\"}":JsonSerializer.Serialize(new{assessmentId=row.Id,decision="REJECTED",assessmentWasCurrent=current})});
                await db.SaveChangesAsync();return true;
            }));
            var pg=ex as PostgresException??ex.InnerException as PostgresException;Assert.NotNull(pg);Assert.Contains(pg.SqlState,new[]{"23503","23514"});Assert.Equal(1,await InScope((_,db)=>db.IncidentSummaryAssessments.CountAsync()));Assert.Equal(0,await InScope((_,db)=>db.IncidentSummaryReviews.CountAsync()));
        });
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task SummaryMigrationPreservesStepAssistanceAndRejectsLossyDowngrade()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);AssistanceAssessmentItem step=null!;await WithAssistant(new FakeAssistant(),async runtime=>{step=await Explain(runtime,f,e);await ReviewAi(runtime,f,e,step.Id,ReviewCommand(step));});
        await InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261029152711_StepAdaptationAssistance");await db.Database.MigrateAsync();return true;});
        await WithAssistant(new FakeSummary(),async runtime=>{await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);});
        var error=await Assert.ThrowsAsync<PostgresException>(()=>InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261029152711_StepAdaptationAssistance");return true;}));Assert.Contains("Cannot remove recorded incident summaries",error.MessageText);
        Assert.Equal(step.InputHash,await InScope((_,db)=>db.AssistanceAssessments.Select(a=>a.InputHash).SingleAsync()));Assert.Equal(1,await InScope((_,db)=>db.AssistanceReviews.CountAsync()));
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task SummaryHttpRequiresAuthenticationCsrfAndExplicitReviewDecision()
    {
        var f=await ExecutionSeed();await WithAssistant(new FakeSummary(),async runtime=>
        {
            var root=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}";
            using var anon=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});Assert.Equal(HttpStatusCode.Unauthorized,(await anon.GetAsync(root+"/summary-context")).StatusCode);
            using var client=runtime.CreateClient(new WebApplicationFactoryClientOptions{BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(client,"alpha");var c=await SummaryContext(runtime,f.Admin,f.Org,f.Incident.Id);
            using var context=await client.GetAsync(root+"/summary-context");Assert.True(context.Headers.CacheControl!.NoStore);
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(root+"/summaries",new{expectedContext=c.ContextToken,reason="Sin revision"})).StatusCode);
            var command=new SummarizeIncident(c.IncidentRevision,c.ContextToken,"Resumen");var csrf=client.DefaultRequestHeaders.GetValues("X-CSRF-TOKEN").Single();client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(root+"/summaries",command)).StatusCode);client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf);
            using var response=await client.PostAsJsonAsync(root+"/summaries",command);Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
            var row=(await Ai(runtime,s=>s.SummaryHistoryAsync(f.Admin,f.Org,f.Incident.Id))).Items.Single();var path=root+"/summaries/"+row.Id+"/review";
            Assert.Equal(HttpStatusCode.BadRequest,(await client.PostAsJsonAsync(path,new{expectedIncidentRevision=c.IncidentRevision,expectedContext=c.ContextToken,reason="Sin decision"})).StatusCode);
            Assert.Equal(HttpStatusCode.OK,(await client.PostAsJsonAsync(path,SummaryDecision(row))).StatusCode);
        });
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task DiscardedIncidentCanBeSummarizedWithoutReopeningOrChangingIt()
    {
        var seed=await Seed();var incident=await RegisterIncident(seed.Admin,seed.Org.Id);
        incident=await MoveWorkflow(seed.Admin,seed.Org.Id,incident,IncidentState.UnderEvaluation);
        incident=await MoveWorkflow(seed.Admin,seed.Org.Id,incident,IncidentState.Discarded);
        await WithAssistant(new FakeSummary(),async runtime=>{var row=await Summarize(runtime,seed.Admin,seed.Org.Id,incident.Id);await DecideSummary(runtime,seed.Admin,seed.Org.Id,incident.Id,row.Id,SummaryDecision(row));});
        var after=await Incidents(s=>s.GetAsync(seed.Admin,seed.Org.Id,incident.Id));Assert.Equal(incident.Revision,after.Revision);Assert.Equal("DISCARDED",after.Status);
    }
    [Fact,Trait("Feature","IncidentSummary")]
    public async Task LimitedRuntimeCanRecordAndReviewSummariesButCannotMutateHistory()
    {
        var f=await ExecutionSeed();var role="openirp_summary_"+Guid.NewGuid().ToString("N");var password="Runtime!9"+Guid.NewGuid().ToString("N");
        var builder=new NpgsqlConnectionStringBuilder(await InScope((_,db)=>Task.FromResult(db.Database.GetConnectionString())));
        await using var owner=new NpgsqlConnection(builder.ConnectionString);await owner.OpenAsync();
        await using(var create=new NpgsqlCommand($"CREATE ROLE {role} LOGIN NOINHERIT PASSWORD '{password}'",owner))await create.ExecuteNonQueryAsync();
        try
        {
            await using(var setting=new NpgsqlCommand("SELECT set_config('openirp.runtime_role',@role,false)",owner)){setting.Parameters.AddWithValue("role",role);await setting.ExecuteNonQueryAsync();}
            await using(var grants=new NpgsqlCommand(await File.ReadAllTextAsync(Path.Combine(AppContext.BaseDirectory,"ci","grant-runtime.sql")),owner))await grants.ExecuteNonQueryAsync();
            builder.Username=role;builder.Password=password;
            await WithAssistant(new FakeSummary(),async runtime=>{var row=await Summarize(runtime,f.Admin,f.Org,f.Incident.Id);await DecideSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id,SummaryDecision(row));Assert.True((await ReadSummary(runtime,f.Admin,f.Org,f.Incident.Id,row.Id)).IsAcceptanceCurrent);},builder.ConnectionString);
            await using var sql=new NpgsqlConnection(builder.ConnectionString);await sql.OpenAsync();
            foreach(var command in new[]{"UPDATE app.incident_summary_assessments SET reason='changed'","DELETE FROM app.incident_summary_reviews"})
            {await using var write=new NpgsqlCommand(command,sql);Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>write.ExecuteNonQueryAsync())).SqlState);}
        }
        finally{NpgsqlConnection.ClearAllPools();await using var cleanup=new NpgsqlCommand($"DROP OWNED BY {role}; DROP ROLE {role};",owner);await cleanup.ExecuteNonQueryAsync();}
    }

}
