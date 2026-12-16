using System.Text.Json.Serialization;
namespace OpenIRP.Application.Assistance;

public sealed record AssistanceCapability(string Code,string Requirement,bool Active,string Availability);
public sealed record AssistanceDependency(string StepCode,string Status);
public sealed record AssistanceInput(string SchemaVersion,string Category,string? Severity,string? MaximumSeverity,
    string? Confidentiality,string? Integrity,string? Availability,string? Scope,string? OperationalImpact,string? Criticality,
    string StepCode,string Phase,string Instructions,string TaskStatus,bool IsRequired,bool RequiresApproval,bool RequiresEvidence,
    IReadOnlyList<AssistanceCapability> Capabilities,IReadOnlyList<AssistanceDependency> Predecessors,
    [property:JsonIgnore(Condition=JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<OpenIRP.Application.Playbooks.PlaybookStepControl>? Controls=null);
public sealed record AssistanceContext(Guid TaskId,long IncidentRevision,long ExecutionRevision,string ContextToken,AssistanceInput Input)
{
    public string Kind { get; init; } = "EXPLAIN_STEP";
}
public sealed record ExplainStep([property:JsonRequired] long ExpectedIncidentRevision,[property:JsonRequired] long ExpectedExecutionRevision,
    string ExpectedContext,string Reason);
public sealed record AdaptStep([property:JsonRequired] long ExpectedIncidentRevision,[property:JsonRequired] long ExpectedExecutionRevision,
    string ExpectedContext,string Reason);
public sealed record StepExplanation(string StepCode,string Guidance,IReadOnlyList<string> Cautions,IReadOnlyList<string> Assumptions);
public sealed record LocalAssistantReply(string Model,string? ModelDigest,string Outcome,string? ErrorCode,StepExplanation? Recommendation)
{
    public IncidentSummary? Summary { get; init; }
    public PlaybookProposalNotes? ProposalNotes { get; init; }
}
public interface ILocalAssistant
{
    Task<LocalAssistantReply> ProposeAsync(PlaybookProposalInput input,CancellationToken ct=default);
    Task<LocalAssistantReply> SummarizeAsync(IncidentSummaryInput input,CancellationToken ct=default);
    Task<LocalAssistantReply> AdaptAsync(AssistanceInput input,CancellationToken ct=default);
    Task<LocalAssistantReply> ExplainAsync(AssistanceInput input,CancellationToken ct=default);
}
public sealed record AssistanceAssessmentItem(Guid Id,Guid TaskId,long IncidentRevision,long ExecutionRevision,
    string ContextToken,string InputHash,string SchemaVersion,string PromptVersion,string Kind,string Model,string? ModelDigest,
    long DurationMs,string Outcome,string? ErrorCode,StepExplanation? Recommendation,Guid ActorUserId,Guid CorrelationId,
    DateTimeOffset OccurredAt,bool IsCurrent)
{
    public AssistanceReviewItem? Review { get; init; }
    public AssistanceReviewContext? ReviewContext { get; init; }
    public string ReviewStatus => Review?.Decision ?? "PENDING";
    public bool IsAcceptanceCurrent => Review?.Decision == "ACCEPTED" && IsCurrent;
    public bool RequiresHumanReview => Review is null;
    public bool AuthorizesExecution => false;
    public bool ManualOperationAvailable => true;
    public bool OriginalResponseStored => false;
}
public sealed record AssistanceAssessmentPage(IReadOnlyList<AssistanceAssessmentItem> Items,int? NextSkip);
public sealed record AssistanceReviewContext(long IncidentRevision,long ExecutionRevision,string ContextToken,bool CanAccept,bool CanReject);
public enum AssistanceDecision { Accepted, Rejected }
public sealed record ReviewAssistance([property:JsonRequired] AssistanceDecision Decision,
    [property:JsonRequired] long ExpectedIncidentRevision,[property:JsonRequired] long ExpectedExecutionRevision,
    string ExpectedContext,string Reason);
public sealed record AssistanceReviewItem(Guid Id,Guid AssessmentId,string Decision,string Reason,bool AssessmentWasCurrent,
    long IncidentRevision,long ExecutionRevision,string ContextToken,Guid ActorUserId,Guid CorrelationId,DateTimeOffset OccurredAt)
{
    public bool AuthorizesExecution => false;
}
public interface IAssistanceService
{
    Task<PlaybookProposalDecisionItem> ConvertProposalAsync(Guid actor,Guid organization,Guid incident,Guid assessment,ConvertPlaybookProposal request,CancellationToken ct=default);
    Task<PlaybookProposalDecisionItem> RejectProposalAsync(Guid actor,Guid organization,Guid incident,Guid assessment,RejectPlaybookProposal request,CancellationToken ct=default);
    Task<PlaybookProposalAssessmentItem> GenerateProposalAsync(Guid actor,Guid organization,Guid incident,GeneratePlaybookProposal request,CancellationToken ct=default);
    Task<PlaybookProposalPage> ProposalHistoryAsync(Guid actor,Guid organization,Guid incident,int skip=0,int limit=50,CancellationToken ct=default);
    Task<PlaybookProposalAssessmentItem> ProposalAssessmentAsync(Guid actor,Guid organization,Guid incident,Guid assessment,CancellationToken ct=default);
    Task<PlaybookProposalContext> ProposalContextAsync(Guid actor,Guid organization,Guid incident,Guid playbook,Guid version,CancellationToken ct=default);
    Task<IncidentSummaryContext> SummaryContextAsync(Guid actor,Guid organization,Guid incident,CancellationToken ct=default);
    Task<IncidentSummaryAssessmentItem> SummarizeIncidentAsync(Guid actor,Guid organization,Guid incident,SummarizeIncident request,CancellationToken ct=default);
    Task<IncidentSummaryPage> SummaryHistoryAsync(Guid actor,Guid organization,Guid incident,int skip=0,int limit=50,CancellationToken ct=default);
    Task<IncidentSummaryAssessmentItem> SummaryAssessmentAsync(Guid actor,Guid organization,Guid incident,Guid assessment,CancellationToken ct=default);
    Task<IncidentSummaryReviewItem> ReviewSummaryAsync(Guid actor,Guid organization,Guid incident,Guid assessment,ReviewIncidentSummary request,CancellationToken ct=default);
    Task<AssistanceReviewItem> ReviewAssistanceAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,ReviewAssistance request,CancellationToken ct=default);
    Task<AssistanceAssessmentItem> AssistanceAssessmentAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,Guid assessment,CancellationToken ct=default);
    Task<AssistanceContext> AdaptationContextAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,CancellationToken ct=default);
    Task<AssistanceAssessmentItem> AdaptStepAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,AdaptStep request,CancellationToken ct=default);
    Task<AssistanceContext> AssistanceContextAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,CancellationToken ct=default);
    Task<AssistanceAssessmentItem> ExplainStepAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,ExplainStep request,CancellationToken ct=default);
    Task<AssistanceAssessmentPage> AssistanceHistoryAsync(Guid actor,Guid organization,Guid incident,Guid execution,Guid task,int skip=0,int limit=50,CancellationToken ct=default);
}
