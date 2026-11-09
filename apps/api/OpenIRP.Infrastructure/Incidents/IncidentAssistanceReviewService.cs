using System.Data;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using OpenIRP.Application.Assistance;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Assistance;
using OpenIRP.Infrastructure.Audit;
namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    private static AssistanceReviewContext AiReviewContext(AssistanceAssessment a,AiScope scope,string token,bool current,AssistanceReview? review) =>
        new(scope.Parent.Revision,scope.Run.Revision,token,review is null&&current,review is null&&a.Outcome=="VALID");

    private static AssistanceReviewItem AiReviewView(AssistanceReview r) => new(r.Id,r.AssessmentId,r.Decision,r.Reason,
        r.AssessmentWasCurrent,r.IncidentRevision,r.ExecutionRevision,r.ContextToken,r.ActorUserId,r.CorrelationId,r.OccurredAt);

    private Task<bool> AssistanceUsable(AiScope scope,CancellationToken ct) => scope.Active
        ? db.Database.SqlQuery<bool>($"""SELECT app.execution_version_usable({scope.Run.Id}) AS "Value" """).SingleAsync(ct)
        : Task.FromResult(false);

    private static bool AiCurrent(AssistanceAssessment a,AiScope scope,string token,bool usable) =>
        usable && a.Outcome=="VALID" && a.ContextToken==token && a.IncidentRevision==scope.Parent.Revision
        && a.ExecutionRevision==scope.Run.Revision && ((a.Kind=="EXPLAIN_STEP"&&a.PromptVersion==OllamaLocalAssistant.PromptVersion)
            || (a.Kind=="ADAPT_STEP"&&a.PromptVersion==OllamaLocalAssistant.AdaptPromptVersion))
        && a.SchemaVersion==OllamaLocalAssistant.SchemaVersion;

    private async Task<AssistanceAssessment> FindAssistance(Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,CancellationToken ct) =>
        await db.AssistanceAssessments.AsNoTracking().SingleOrDefaultAsync(a =>
            a.OrganizationId==organization && a.IncidentId==incident && a.ExecutionId==execution && a.TaskId==task && a.Id==assessment,ct)
            ?? throw Error(404,"ai_assessment_not_found");

    public Task<AssistanceAssessmentItem> AssistanceAssessmentAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,CancellationToken ct=default) =>
        ExecutionRead(actor,organization,incident,async () =>
        {
            var scope=await AuthorizeAssistance(actor,organization,incident,execution,task,false,ct);
            var row=await FindAssistance(organization,incident,execution,task,assessment,ct);
            var review=await db.AssistanceReviews.AsNoTracking().SingleOrDefaultAsync(r=>r.AssessmentId==assessment&&r.OrganizationId==organization&&r.IncidentId==incident&&r.ExecutionId==execution&&r.TaskId==task,ct);
            var token=await RiskContext(organization,incident,ct);
            var current=AiCurrent(row,scope,token,await AssistanceUsable(scope,ct));
            return AiView(row,current,review) with { ReviewContext=AiReviewContext(row,scope,token,current,review) };
        },ct);

    public async Task<AssistanceReviewItem> ReviewAssistanceAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,ReviewAssistance request,CancellationToken ct=default)
    {
        var attempt=new AuditAttempt("ai.assistance.review",actor,organization,"assistance_assessment",assessment);
        try
        {
            if(db.ChangeTracker.HasChanges())throw new InvalidOperationException("Pending changes cannot be included in an AI review.");
            db.ChangeTracker.Clear();
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
            await db.Database.ExecuteSqlRawAsync("SET LOCAL lock_timeout = '5s'",ct);
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1869636978,26)",ct);
            var scope=await AuthorizeAssistance(actor,organization,incident,execution,task,false,ct);
            Reason(request.Reason);
            if(request.Reason.Contains('\0')||!Enum.IsDefined(request.Decision))throw Error(400,"invalid_ai_review");
            var row=await FindAssistance(organization,incident,execution,task,assessment,ct);
            if(row.Outcome!="VALID")throw Error(409,"ai_valid_recommendation_required");
            if(await db.AssistanceReviews.AnyAsync(r=>r.AssessmentId==assessment,ct))throw Error(409,"ai_assessment_already_reviewed");
            var token=await RiskContext(organization,incident,ct);
            if(request.ExpectedIncidentRevision!=scope.Parent.Revision||request.ExpectedExecutionRevision!=scope.Run.Revision||request.ExpectedContext!=token)
                throw Error(409,"stale_ai_review_context");
            var current=AiCurrent(row,scope,token,await AssistanceUsable(scope,ct));
            if(request.Decision==AssistanceDecision.Accepted&&!current)throw Error(409,"ai_current_recommendation_required");
            var review=new AssistanceReview
            {
                OrganizationId=organization,IncidentId=incident,ExecutionId=execution,TaskId=task,AssessmentId=assessment,
                IncidentRevision=scope.Parent.Revision,ExecutionRevision=scope.Run.Revision,ContextToken=token,
                Decision=request.Decision==AssistanceDecision.Accepted?"ACCEPTED":"REJECTED",Reason=request.Reason.Trim(),
                AssessmentWasCurrent=current,ActorUserId=actor,CorrelationId=context.CorrelationId,OccurredAt=EvidenceNow()
            };
            db.AssistanceReviews.Add(review);
            db.AuditEvents.Add(audit.Success(new("ai.assistance.reviewed",actor,organization,"assistance_review",review.Id),
                JsonSerializer.Serialize(new {review.AssessmentId,review.Decision,review.AssessmentWasCurrent},OllamaLocalAssistant.Json)));
            await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);return AiReviewView(review);
        }
        catch(Exception ex)
        {
            Exception effective=ex switch
            {
                DbUpdateException {InnerException:PostgresException {SqlState:"23505"}} => Error(409,"ai_assessment_already_reviewed"),
                DbUpdateException {InnerException:PostgresException {SqlState:"23503" or "23514"}} => Error(400,"invalid_ai_review_reference_or_value"),
                PostgresException {SqlState:"55P03" or "40P01" or "40001"} => Error(409,"concurrent_change_retry"),
                DbUpdateException {InnerException:PostgresException {SqlState:"55P03" or "40P01" or "40001"}} => Error(409,"concurrent_change_retry"),
                _=>ex
            };
            await audit.RejectedAsync(attempt,effective);
            if(ReferenceEquals(ex,effective))throw;
            throw effective;
        }
        finally { db.ChangeTracker.Clear(); }
    }
}
