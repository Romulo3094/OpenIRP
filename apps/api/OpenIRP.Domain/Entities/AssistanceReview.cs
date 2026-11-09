namespace OpenIRP.Domain.Entities;

public sealed class AssistanceReview
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrganizationId { get; set; }
    public Guid IncidentId { get; set; }
    public Guid ExecutionId { get; set; }
    public Guid TaskId { get; set; }
    public Guid AssessmentId { get; set; }
    public long IncidentRevision { get; set; }
    public long ExecutionRevision { get; set; }
    public string ContextToken { get; set; } = "";
    public string Decision { get; set; } = "";
    public string Reason { get; set; } = "";
    public bool AssessmentWasCurrent { get; set; }
    public Guid ActorUserId { get; set; }
    public Guid CorrelationId { get; set; }
    public DateTimeOffset OccurredAt { get; set; }
}
