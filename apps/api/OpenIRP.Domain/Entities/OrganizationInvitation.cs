namespace OpenIRP.Domain.Entities;

public sealed class OrganizationInvitation
{
    public Guid Id {get;set;}=Guid.NewGuid();
    public Guid OrganizationId {get;set;}
    public Guid InvitedByUserId {get;set;}
    public string Email {get;set;}="";
    public string NormalizedEmail {get;set;}="";
    public OrganizationRole Role {get;set;}
    public string TokenHash {get;set;}="";
    public string Status {get;set;}="PENDING";
    public long Revision {get;set;}=1;
    public DateTimeOffset ExpiresAt {get;set;}
    public DateTimeOffset? FinishedAt {get;set;}
}
