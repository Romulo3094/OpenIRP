using OpenIRP.Application.Playbooks;
using System.Text.Json.Serialization;
namespace OpenIRP.Application.Assistance;

// Identifiers, names, narrative and evidence are intentionally absent from model input.
public sealed record ProposalIncidentInput(string Category, string Status, string? Severity,
    string? MaximumSeverity, string? Confidentiality, string? Integrity, string? Availability,
    string? Scope, string? OperationalImpact, string? Criticality);
public sealed record ProposalRequirement(string Code, string? StepCode, string Level);
public sealed record PlaybookProposalInput(string SchemaVersion, ProposalIncidentInput Incident,
    IReadOnlyList<PlaybookStepInput> Steps, IReadOnlyList<PlaybookDependencyInput> Dependencies,
    IReadOnlyList<ProposalRequirement> Requirements);
public sealed record PlaybookProposalContext(Guid IncidentId, long IncidentRevision,
    Guid PlaybookId, Guid VersionId, long PlaybookRevision, string TemplateHash,
    string InputHash, string ContextToken, PlaybookProposalInput Input)
{
    public string Kind => PlaybookProposalProtocol.Kind;
    public string PromptVersion => PlaybookProposalProtocol.PromptVersion;
    public bool AuthorizesExecution => false;
    public bool AuthorizesPublication => false;
}

public sealed record GeneratePlaybookProposal([property:JsonRequired] Guid PlaybookId,
    [property:JsonRequired] Guid VersionId,[property:JsonRequired] long ExpectedIncidentRevision,
    [property:JsonRequired] long ExpectedPlaybookRevision,string ExpectedContext,string Reason);
public sealed record PlaybookProposalAssessmentItem(Guid Id,Guid IncidentId,Guid SourcePlaybookId,
    Guid SourceVersionId,long IncidentRevision,long SourceRevision,string ContextToken,string InputHash,
    string TemplateHash,string SchemaVersion,string PromptVersion,string Model,string? ModelDigest,
    long DurationMs,string Outcome,string? ErrorCode,PlaybookProposalNotes? Notes,Guid ActorUserId,
    Guid CorrelationId,DateTimeOffset OccurredAt,bool IsCurrent)
{
    public string Kind=>PlaybookProposalProtocol.Kind;
    public PlaybookProposalDecisionItem? Decision {get;init;}
    public PlaybookProposalDecisionContext? DecisionContext {get;init;}
    public string ProposalStatus=>Decision?.Decision??(Outcome=="VALID"?"PENDING":"NOT_APPLICABLE");
    public bool RequiresHumanReview=>Outcome=="VALID"&&Decision is null;
    public bool AuthorizesExecution=>false;
    public bool AuthorizesPublication=>false;
    public bool OriginalResponseStored=>false;
    public bool ManualOperationAvailable=>true;
}
public sealed record PlaybookProposalPage(IReadOnlyList<PlaybookProposalAssessmentItem> Items,int? NextSkip);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record RejectPlaybookProposal([property:JsonRequired] long ExpectedIncidentRevision,
    string ExpectedRiskContext,string Reason);
public sealed record PlaybookProposalDecisionContext(long IncidentRevision,string RiskContextToken,bool CanReject)
{
    public bool CanConvert {get;init;}
}
public sealed record PlaybookProposalDecisionItem(Guid Id,Guid AssessmentId,string Decision,string Reason,
    bool AssessmentWasCurrent,long IncidentRevision,string RiskContextToken,Guid ActorUserId,
    Guid CorrelationId,DateTimeOffset OccurredAt)
{
    public Guid? TargetPlaybookId {get;init;}
    public Guid? TargetVersionId {get;init;}
    public string? ContentHash {get;init;}
    public bool AuthorizesExecution=>false;
    public bool AuthorizesPublication=>false;
}

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ConvertPlaybookProposal([property:JsonRequired] long ExpectedIncidentRevision,
    [property:JsonRequired] long ExpectedPlaybookRevision,string ExpectedRiskContext,
    string ExpectedProposalContext,string Reason);
