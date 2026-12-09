using System.Text.Json.Serialization;
using OpenIRP.Domain.Entities;
namespace OpenIRP.Application.Identity;

public sealed record IssueInvitation(string Email,[property:JsonRequired] OrganizationRole Role,string Reason);
public sealed record InvitationView(Guid Id,Guid OrganizationId,string Email,OrganizationRole Role,string Status,long Revision,DateTimeOffset ExpiresAt);
public sealed record InvitationPreview(string Organization,string Email,OrganizationRole Role,DateTimeOffset ExpiresAt);
public sealed record InvitationPage(IReadOnlyList<InvitationView> Items,int? NextSkip);
public sealed record InvitationDelivery(InvitationView Invitation,string Delivery);
public sealed record RevokeInvitation([property:JsonRequired] long ExpectedRevision,string Reason);
public sealed record AcceptInvitation([property:JsonRequired] Guid InvitationId,string Token,string? Password);
public sealed record RequestAccountRecovery(string Email);
public sealed record ResetAccountPassword([property:JsonRequired] Guid UserId,string Token,string Password);
public interface IAccountAccessService
{
 Task<InvitationPreview> PreviewAsync(AcceptInvitation request,CancellationToken ct=default);
 Task<InvitationPage> ListAsync(Guid actor,Guid org,int skip=0,int limit=50,CancellationToken ct=default);
 Task<InvitationDelivery> IssueAsync(Guid actor,Guid org,IssueInvitation request,CancellationToken ct=default);
 Task RevokeAsync(Guid actor,Guid org,Guid id,RevokeInvitation request,CancellationToken ct=default);
 Task AcceptAsync(Guid? actor,AcceptInvitation request,CancellationToken ct=default);
 Task RecoverAsync(RequestAccountRecovery request,CancellationToken ct=default);
 Task ResetAsync(ResetAccountPassword request,CancellationToken ct=default);
}
public interface IAccountMailTransport
{
 bool Configured {get;}
 string PublicOrigin {get;}
 Task SendAsync(string recipient,string subject,string body,CancellationToken ct);
}
