namespace OpenIRP.Domain.Entities;

public sealed class PlaybookProposalDecision
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public Guid OrganizationId {get;set;}
    public Guid IncidentId {get;set;}
    public Guid AssessmentId {get;set;}
    public Guid? TargetPlaybookId {get;set;}
    public Guid? TargetVersionId {get;set;}
    public string? ContentHash {get;set;}
    public long IncidentRevision {get;set;}
    public string RiskContextToken {get;set;}="";
    public string Decision {get;set;}="REJECTED";
    public string Reason {get;set;}="";
    public bool AssessmentWasCurrent {get;set;}
    public Guid ActorUserId {get;set;}
    public Guid CorrelationId {get;set;}
    public DateTimeOffset OccurredAt {get;set;}
}
