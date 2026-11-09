using System.Text.Json.Serialization;
namespace OpenIRP.Application.Assistance;

public static class IncidentSummaryProtocol
{
    public const string Kind="SUMMARIZE_INCIDENT";
    public const string SchemaVersion="openirp-incident-summary-v1";
    public const string PromptVersion="openirp-summarize-incident-v1";
}
public sealed record SummaryExecutionCounts(long Total,long Active,long Completed,long Cancelled);
public sealed record SummaryTaskCounts(long Total,long Pending,long Blocked,long InProgress,long Completed,long Skipped);
public sealed record IncidentSummaryInput(string SchemaVersion,string Category,string Status,string? Severity,string? MaximumSeverity,
    string? Confidentiality,string? Integrity,string? Availability,string? Scope,string? OperationalImpact,string? Criticality,
    SummaryExecutionCounts Executions,SummaryTaskCounts Tasks);
public sealed record IncidentSummaryContext(Guid IncidentId,long IncidentRevision,string ContextToken,IncidentSummaryInput Input)
{
    public string Kind=>IncidentSummaryProtocol.Kind;
}
public sealed record SummarizeIncident([property:JsonRequired] long ExpectedIncidentRevision,string ExpectedContext,string Reason);
public sealed record IncidentSummary(string Overview,IReadOnlyList<string> Cautions,IReadOnlyList<string> Unknowns);
public sealed record ReviewIncidentSummary([property:JsonRequired] AssistanceDecision Decision,[property:JsonRequired] long ExpectedIncidentRevision,string ExpectedContext,string Reason);
public sealed record SummaryReviewContext(long IncidentRevision,string ContextToken,bool CanAccept,bool CanReject);
public sealed record IncidentSummaryReviewItem(Guid Id,Guid AssessmentId,string Decision,string Reason,bool AssessmentWasCurrent,
    long IncidentRevision,string ContextToken,Guid ActorUserId,Guid CorrelationId,DateTimeOffset OccurredAt)
{
    public bool AuthorizesExecution=>false;
    public bool AuthorizesClosure=>false;
}
public sealed record IncidentSummaryAssessmentItem(Guid Id,Guid IncidentId,long IncidentRevision,string ContextToken,string InputHash,
    string SchemaVersion,string PromptVersion,string Model,string? ModelDigest,long DurationMs,string Outcome,string? ErrorCode,
    IncidentSummary? Summary,Guid ActorUserId,Guid CorrelationId,DateTimeOffset OccurredAt,bool IsCurrent,
    IncidentSummaryReviewItem? Review,SummaryReviewContext ReviewContext)
{
    public string Kind=>IncidentSummaryProtocol.Kind;
    public string ReviewStatus=>Outcome!="VALID"?"NOT_APPLICABLE":Review?.Decision??"PENDING";
    public bool IsAcceptanceCurrent=>Review?.Decision=="ACCEPTED"&&IsCurrent;
    public bool RequiresHumanReview=>Outcome=="VALID"&&Review is null;
    public bool AuthorizesExecution=>false;
    public bool AuthorizesClosure=>false;
    public bool OriginalResponseStored=>false;
    public bool ManualOperationAvailable=>true;
}
public sealed record IncidentSummaryPage(IReadOnlyList<IncidentSummaryAssessmentItem> Items,int? NextSkip);
