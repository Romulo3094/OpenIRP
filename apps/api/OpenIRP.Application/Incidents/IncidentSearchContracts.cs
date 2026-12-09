namespace OpenIRP.Application.Incidents;

public sealed record IncidentSearch(string? Text=null,string? Status=null,string? Severity=null,
    Guid? AssignedMembershipId=null,bool Mine=false,DateTimeOffset? From=null,DateTimeOffset? To=null,
    string Sort="recent",int Skip=0,int Limit=50);
public sealed record IncidentTotals(long Count,long Open,long Urgent,long Pending);
public sealed record IncidentSearchResult(Guid OrganizationId,IReadOnlyList<IncidentItem> Items,
    int? NextSkip,IncidentTotals Totals);
