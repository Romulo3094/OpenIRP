namespace OpenIRP.Application.Incidents;

public sealed record IncidentJourney(Guid OrganizationId,Guid IncidentId,long Revision,DateTimeOffset CheckedAt,
    IReadOnlyDictionary<string,string> Stages);
public sealed record IncidentReportEvent(long Revision,DateTimeOffset OccurredAt,string Action,string? Reason,string Actor);
public sealed record IncidentReportEvidence(Guid Id,string Title,string Kind,string Classification,string Status,DateTimeOffset CreatedAt);
public sealed record IncidentReportExecution(Guid Id,string Title,string Status,DateTimeOffset CreatedAt);
public sealed record IncidentReport(Guid OrganizationId,Guid IncidentId,long Revision,DateTimeOffset GeneratedAt,
    string Organization,IncidentItem Incident,IReadOnlyList<IncidentReportEvent> History,bool HistoryTruncated,
    IReadOnlyList<IncidentReportEvidence> Evidence,bool EvidenceTruncated,IReadOnlyList<IncidentReportExecution> Executions,
    bool ExecutionsTruncated,IReadOnlyList<string> ClosureBlockers,bool RiskAcceptanceCurrent)
{
 public string SchemaVersion=>"openirp-incident-report-v1";
 public string Scope=>"AUTHORIZED_METADATA_NO_FILE_BYTES_NO_AI_ORIGINALS";
 public bool CertifiesClosure=>false;
}
