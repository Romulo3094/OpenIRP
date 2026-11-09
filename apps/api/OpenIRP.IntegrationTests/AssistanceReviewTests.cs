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
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Entities;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
    private Task<AssistanceAssessmentItem> ReadAssessment(WebApplicationFactory<Program> runtime,ExecutionFixture f,ExecutionItem e,Guid assessment,Guid? actor=null) =>
        Ai(runtime,s=>s.AssistanceAssessmentAsync(actor??f.Admin,f.Org,f.Incident.Id,e.Id,e.Tasks[0].Id,assessment));
    private static ReviewAssistance ReviewCommand(AssistanceAssessmentItem row,AssistanceDecision decision=AssistanceDecision.Accepted) =>
        new(decision,row.ReviewContext!.IncidentRevision,row.ReviewContext.ExecutionRevision,row.ReviewContext.ContextToken,"Criterio humano documentado");
    private Task<AssistanceReviewItem> ReviewAi(WebApplicationFactory<Program> runtime,ExecutionFixture f,ExecutionItem e,Guid assessment,ReviewAssistance request,Guid? actor=null) =>
        Ai(runtime,s=>s.ReviewAssistanceAsync(actor??f.Admin,f.Org,f.Incident.Id,e.Id,e.Tasks[0].Id,assessment,request));

    [Theory,Trait("Feature","AiReviews")]
    [InlineData(AssistanceDecision.Accepted)] [InlineData(AssistanceDecision.Rejected)]
    public async Task HumanReviewIsDefinitiveAuditedAndDoesNotExecuteOrInfer(AssistanceDecision decision)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var fake=new FakeAssistant();
        await WithAssistant(fake,async runtime=>
        {
            var row=await Explain(runtime,f,e);var before=await AiContext(runtime,f,e);
            var review=await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row,decision));
            Assert.Equal(decision==AssistanceDecision.Accepted?"ACCEPTED":"REJECTED",review.Decision);
            Assert.True(review.AssessmentWasCurrent);Assert.False(review.AuthorizesExecution);
            var item=await ReadAssessment(runtime,f,e,row.Id);Assert.Equal(review.Id,item.Review!.Id);Assert.False(item.RequiresHumanReview);
            Assert.Equal(review.Decision,item.ReviewStatus);Assert.Equal(decision==AssistanceDecision.Accepted,item.IsAcceptanceCurrent);
            Assert.False(item.ReviewContext!.CanAccept);Assert.False(item.ReviewContext.CanReject);
            Assert.Equal(review.Id,Assert.Single((await AiHistory(runtime,f,e)).Items).Review!.Id);
            var audit=await InScope((_,db)=>db.AuditEvents.SingleAsync(a=>a.Action=="ai.assistance.reviewed"));
            Assert.Equal(review.Id,audit.ResourceId);Assert.Equal(review.CorrelationId,audit.CorrelationId);
            Assert.DoesNotContain(review.Reason,audit.DetailsJson);
            var after=await Executions(s=>s.GetAsync(f.Admin,f.Org,f.Incident.Id,e.Id));
            Assert.Equal(e.Revision,after.Revision);Assert.Equal(e.IncidentRevision,after.IncidentRevision);Assert.Equal(e.Tasks,after.Tasks);
            Assert.Equal(before.ContextToken,(await AiContext(runtime,f,e)).ContextToken);Assert.Equal(1,fake.Calls);
            await Rejected(409,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(row)),"ai_assessment_already_reviewed");
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("incident")] [InlineData("execution")] [InlineData("context")]
    public async Task ReviewRequiresExplicitCurrentPreconditions(string stale)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);var command=ReviewCommand(row);
            command=stale switch {"incident"=>command with {ExpectedIncidentRevision=0},"execution"=>command with {ExpectedExecutionRevision=0},_=>command with {ExpectedContext="risk-v1:"+new string('0',64)}};
            await Rejected(409,()=>ReviewAi(runtime,f,e,row.Id,command),"stale_ai_review_context");
            Assert.Empty(await InScope((_,db)=>db.AssistanceReviews.ToListAsync()));
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData(" ")] [InlineData("nul")] [InlineData("long")] [InlineData("enum")]
    public async Task ReviewRejectsMissingOrMalformedHumanDecision(string invalid)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);var command=ReviewCommand(row);
            command=invalid=="enum"?command with {Decision=(AssistanceDecision)99}:command with {Reason=invalid switch {"nul"=>"bad\0reason","long"=>new string('a',2001),_=>invalid}};
            await Rejected(400,()=>ReviewAi(runtime,f,e,row.Id,command));
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("UNAVAILABLE")] [InlineData("INVALID")] [InlineData("STALE")]
    public async Task NonRecommendationsCannotBeReviewed(string outcome)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        var fake=new FakeAssistant(async input=>{if(outcome=="STALE")e=await AssignTask(f,e,e.Tasks[0].Id);return outcome=="STALE"?Healthy(input):new("qwen3:4b-instruct",null,outcome,"ai_unavailable",null);});
        await WithAssistant(fake,async runtime=>
        {
            var row=await Explain(runtime,f,e);Assert.Equal(outcome,row.Outcome);
            await Rejected(409,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(row,AssistanceDecision.Rejected)),"ai_valid_recommendation_required");
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData(false)] [InlineData(true)]
    public async Task StaleOrTerminalRecommendationCanOnlyBeRejectedUsingFreshReadContext(bool terminal)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);
            if(terminal)e=await Executions(s=>s.CancelAsync(f.Admin,f.Org,f.Incident.Id,e.Id,new(e.Revision,e.IncidentRevision,"Cancelar ejecucion")));
            else e=await AssignTask(f,e,e.Tasks[0].Id);
            var fresh=await ReadAssessment(runtime,f,e,row.Id);Assert.False(fresh.IsCurrent);Assert.False(fresh.ReviewContext!.CanAccept);Assert.True(fresh.ReviewContext.CanReject);
            await Rejected(409,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(fresh)),"ai_current_recommendation_required");
            var review=await ReviewAi(runtime,f,e,row.Id,ReviewCommand(fresh,AssistanceDecision.Rejected));Assert.False(review.AssessmentWasCurrent);
            Assert.Equal("REJECTED",(await ReadAssessment(runtime,f,e,row.Id)).ReviewStatus);
        });
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task AcceptedDecisionRemainsHistoricalWhenBusinessContextChanges()
    {
        var f=await ExecutionSeed(approvals:true);var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row));
            e=await AssignTask(f,e,e.Tasks[0].Id);var historical=await ReadAssessment(runtime,f,e,row.Id);
            Assert.Equal("ACCEPTED",historical.ReviewStatus);Assert.True(historical.Review!.AssessmentWasCurrent);Assert.False(historical.IsAcceptanceCurrent);
            await Rejected(409,()=>TaskState(f,e,e.Tasks[0].Id,ExecutionTaskState.InProgress));
            Assert.Empty(await InScope((_,db)=>db.StepApprovals.ToListAsync()));
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("viewer")] [InlineData("unassigned")] [InlineData("global")]
    public async Task ReviewAndReadsRequireCurrentAssignedWriterOrLocalAdmin(string role)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        if(role!="global")await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,role=="viewer"?OrganizationRole.Viewer:OrganizationRole.Analyst)));
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);await Rejected(403,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(row),f.Platform));
            await Rejected(403,()=>ReadAssessment(runtime,f,e,row.Id,f.Platform));
        });
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task CurrentlyAssignedAnalystMayReviewWithoutGainingExecutionAuthority()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);var member=await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.Analyst)));e=await AssignTask(f,e,e.Tasks[0].Id,member.Id);
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);var review=await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row),f.Platform);
            Assert.Equal(f.Platform,review.ActorUserId);Assert.False(review.AuthorizesExecution);
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("account")] [InlineData("membership")] [InlineData("lockout")]
    public async Task ReviewRevalidatesRevokedAccess(string change)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await Act(s=>s.AddMemberAsync(f.Admin,f.Org,new(f.Platform,OrganizationRole.OrgAdmin)));
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);await InScope(async(_,db)=>
            {
                if(change=="membership")(await db.OrganizationMemberships.SingleAsync(m=>m.Id==f.Membership)).Status=MembershipStatus.Suspended;
                else {var u=await db.Users.SingleAsync(u=>u.Id==f.Admin);if(change=="account")u.IsActive=false;else u.LockoutEnd=DateTimeOffset.UtcNow.AddHours(1);}
                await db.SaveChangesAsync();return true;
            });
            await Rejected(403,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(row)));
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("assessment")] [InlineData("task")] [InlineData("execution")] [InlineData("incident")]
    public async Task AssessmentReviewCannotBorrowAnotherRouteScope(string other)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);
            await Rejected(404,()=>Ai(runtime,s=>s.ReviewAssistanceAsync(f.Admin,f.Org,other=="incident"?Guid.NewGuid():f.Incident.Id,other=="execution"?Guid.NewGuid():e.Id,other=="task"?e.Tasks[1].Id:e.Tasks[0].Id,other=="assessment"?Guid.NewGuid():row.Id,ReviewCommand(row))));
        });
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task ConcurrentOpposingDecisionsHaveExactlyOneWinner()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);
            async Task<int> Attempt(AssistanceDecision decision){try{await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row,decision));return 200;}catch(IdentityOperationException ex){return ex.StatusCode;}}
            var results=await Race(()=>Attempt(AssistanceDecision.Accepted),()=>Attempt(AssistanceDecision.Rejected));
            Assert.Equal(new[]{200,409},results.Order().ToArray());Assert.Equal(1,await InScope((_,db)=>db.AssistanceReviews.CountAsync()));
            Assert.Equal(1,await InScope((_,db)=>db.AuditEvents.CountAsync(a=>a.Action=="ai.assistance.reviewed")));
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("update")] [InlineData("delete")] [InlineData("truncate")]
    public async Task HumanReviewHistoryIsAppendOnlyInEfAndSql(string operation)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>{var row=await Explain(runtime,f,e);await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row));});
        await InScope(async(_,db)=>{var row=await db.AssistanceReviews.SingleAsync();if(operation=="delete")db.AssistanceReviews.Remove(row);else row.Reason="alterado";await Assert.ThrowsAsync<InvalidOperationException>(()=>db.SaveChangesAsync());return true;});
        var sql=operation switch {"update"=>"UPDATE app.assistance_reviews SET reason='alterado'","delete"=>"DELETE FROM app.assistance_reviews",_=>"TRUNCATE app.assistance_reviews"};
        Assert.Equal("42501",(await Assert.ThrowsAsync<PostgresException>(()=>InScope((_,db)=>db.Database.ExecuteSqlRawAsync(sql)))).SqlState);
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task HumanReviewAuditFailureRollsBackDecisionAndAllowsRetry()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);await InScope(async(_,db)=>{await db.Database.ExecuteSqlRawAsync("CREATE FUNCTION audit.fail_review() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='ai.assistance.reviewed' THEN RAISE EXCEPTION 'Injected audit failure'; END IF; RETURN NEW; END;$$; CREATE TRIGGER fail_review BEFORE INSERT ON audit.audit_events FOR EACH ROW EXECUTE FUNCTION audit.fail_review()");return true;});
            await Assert.ThrowsAsync<DbUpdateException>(()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(row)));
            Assert.Equal(0,await InScope((_,db)=>db.AssistanceReviews.CountAsync()));
            await InScope((_,db)=>db.Database.ExecuteSqlRawAsync("DROP TRIGGER fail_review ON audit.audit_events; DROP FUNCTION audit.fail_review()"));
            await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row));
        });
    }
    [Theory,Trait("Feature","AiReviews")]
    [InlineData("audit")] [InlineData("actor")] [InlineData("current")] [InlineData("scope")]
    public async Task DirectSqlCannotForgeReviewScopeActorOrAtomicAudit(string invalid)
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);var error=await Assert.ThrowsAnyAsync<Exception>(()=>InScope(async(_,db)=>
            {
                var review=new AssistanceReview {OrganizationId=f.Org,IncidentId=f.Incident.Id,ExecutionId=e.Id,TaskId=invalid=="scope"?e.Tasks[1].Id:e.Tasks[0].Id,AssessmentId=row.Id,
                    IncidentRevision=row.IncidentRevision,ExecutionRevision=row.ExecutionRevision,ContextToken=row.ContextToken,Decision="REJECTED",Reason="Intento SQL",AssessmentWasCurrent=invalid!="current",
                    ActorUserId=invalid=="actor"?f.Platform:f.Admin,CorrelationId=Guid.NewGuid(),OccurredAt=DateTimeOffset.UtcNow};
                db.AssistanceReviews.Add(review);
                if(invalid!="audit")db.AuditEvents.Add(new AuditEvent {OrganizationId=f.Org,ActorType="USER",ActorUserId=review.ActorUserId,Action="ai.assistance.reviewed",Outcome="SUCCESS",ResourceType="assistance_review",ResourceId=review.Id,CorrelationId=review.CorrelationId,
                    DetailsJson=JsonSerializer.Serialize(new {assessmentId=row.Id,decision=review.Decision,assessmentWasCurrent=review.AssessmentWasCurrent}),OccurredAt=review.OccurredAt});
                await db.SaveChangesAsync();return true;
            }));
            var pg=error as PostgresException??error.InnerException as PostgresException;Assert.NotNull(pg);Assert.Contains(pg.SqlState,new[]{"23503","23514"});
            Assert.Equal(0,await InScope((_,db)=>db.AssistanceReviews.CountAsync()));
        });
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task ReviewMigrationPreservesAssessmentsAndRejectsLossyRollback()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);
            await InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261027235738_LocalAssistanceAssessments");await db.Database.MigrateAsync();return true;});
            Assert.Equal(row.InputHash,(await ReadAssessment(runtime,f,e,row.Id)).InputHash);
            await ReviewAi(runtime,f,e,row.Id,ReviewCommand(row));
            var error=await Assert.ThrowsAsync<PostgresException>(()=>InScope(async(_,db)=>{await db.GetService<IMigrator>().MigrateAsync("20261027235738_LocalAssistanceAssessments");return true;}));
            Assert.Contains("Cannot remove recorded AI reviews",error.MessageText);Assert.Equal(1,await InScope((_,db)=>db.AssistanceReviews.CountAsync()));
        });
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task ReviewWorksWithModelDisabledAndHttpRequiresCsrfAndExplicitDecision()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);AssistanceAssessmentItem row=null!;
        await WithAssistant(new FakeAssistant(),async runtime=>{row=await Explain(runtime,f,e);});
        var path=$"/api/organizations/{f.Org}/incidents/{f.Incident.Id}/executions/{e.Id}/tasks/{e.Tasks[0].Id}/assistance-assessments/{row.Id}";
        using var anonymous=app.CreateClient(new WebApplicationFactoryClientOptions {BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});
        Assert.Equal(HttpStatusCode.Unauthorized,(await anonymous.GetAsync(path)).StatusCode);
        using var admin=app.CreateClient(new WebApplicationFactoryClientOptions {BaseAddress=new Uri("https://localhost"),AllowAutoRedirect=false});await Login(admin,"alpha");
        using var read=await admin.GetAsync(path);Assert.Equal(HttpStatusCode.OK,read.StatusCode);Assert.True(read.Headers.CacheControl!.NoStore);
        var command=ReviewCommand(row);Assert.Equal(HttpStatusCode.BadRequest,(await admin.PostAsJsonAsync(path+"/review",new {expectedIncidentRevision=command.ExpectedIncidentRevision,expectedExecutionRevision=command.ExpectedExecutionRevision,expectedContext=command.ExpectedContext,reason="Sin decision"})).StatusCode);
        var csrf=admin.DefaultRequestHeaders.GetValues("X-CSRF-TOKEN").Single();admin.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");
        Assert.Equal(HttpStatusCode.BadRequest,(await admin.PostAsJsonAsync(path+"/review",command)).StatusCode);
        admin.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf);
        using var response=await admin.PostAsJsonAsync(path+"/review",command);Assert.Equal(HttpStatusCode.OK,response.StatusCode);Assert.True(response.Headers.CacheControl!.NoStore);
        Assert.Equal("ACCEPTED",(await ReadAssessment(app,f,e,row.Id)).ReviewStatus);
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task CrossOrganizationReviewerCannotReadOrReviewAnotherOrganizationsAssessment()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);
        var beta=await Act(s=>s.CreateOrganizationAsync(f.Platform,new("beta","beta","CL",Account("beta"))));
        var betaAdmin=await InScope((_,db)=>db.OrganizationMemberships.Where(m=>m.OrganizationId==beta.Id).Select(m=>m.UserId).SingleAsync());
        var membership=await Act(s=>s.AddMemberAsync(betaAdmin,beta.Id,new(f.Admin,OrganizationRole.OrgAdmin)));
        var incident=await RegisterIncident(f.Admin,beta.Id);
        incident=await MoveWorkflow(f.Admin,beta.Id,incident,IncidentState.UnderEvaluation);
        incident=await MoveWorkflow(f.Admin,beta.Id,incident,IncidentState.InResponse);
        var betaFixture=f with {Org=beta.Id,Membership=membership.Id,Incident=incident};var betaRun=await BeginExecution(betaFixture);
        await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);
            await Rejected(404,()=>ReadAssessment(runtime,betaFixture,betaRun,row.Id));
            await Rejected(404,()=>ReviewAi(runtime,betaFixture,betaRun,row.Id,ReviewCommand(row)));
            Assert.Equal("PENDING",(await ReadAssessment(runtime,f,e,row.Id)).ReviewStatus);
        });
    }
    [Fact,Trait("Feature","AiReviews")]
    public async Task SecurityHoldPreventsAcceptanceWithoutErasingTheRecommendation()
    {
        var f=await ExecutionSeed();var e=await BeginExecution(f);await WithAssistant(new FakeAssistant(),async runtime=>
        {
            var row=await Explain(runtime,f,e);await HoldVersion(f);
            var fresh=await ReadAssessment(runtime,f,e,row.Id);
            Assert.False(fresh.IsCurrent);Assert.NotNull(fresh.Recommendation);Assert.False(fresh.ReviewContext!.CanAccept);
            await Rejected(409,()=>ReviewAi(runtime,f,e,row.Id,ReviewCommand(fresh)),"ai_current_recommendation_required");
            var rejected=await ReviewAi(runtime,f,e,row.Id,ReviewCommand(fresh,AssistanceDecision.Rejected));Assert.False(rejected.AssessmentWasCurrent);
        });
    }

}
