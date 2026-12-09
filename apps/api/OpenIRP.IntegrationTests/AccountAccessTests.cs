using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using OpenIRP.Application.Identity;
using OpenIRP.Domain.Entities;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
 private sealed class TestMail:IAccountMailTransport{
  public bool Configured{get;set;}=true;public string PublicOrigin=>"https://localhost";
  public List<string> Bodies{get;}=[];
  public TaskCompletionSource<bool>? Gate{get;set;}
  public TaskCompletionSource<bool> Entered{get;}=new(TaskCreationOptions.RunContinuationsAsynchronously);
  public Task SendAsync(string recipient,string subject,string body,CancellationToken ct){Bodies.Add(body);Entered.TrySetResult(true);return Gate?.Task.WaitAsync(ct)??Task.CompletedTask;}
 }
 private WebApplicationFactory<Program> MailRuntime(TestMail mail)=>app.WithWebHostBuilder(b=>b.ConfigureServices(s=>{s.RemoveAll<IAccountMailTransport>();s.AddSingleton<IAccountMailTransport>(mail);}));
 private static async Task<T> Access<T>(WebApplicationFactory<Program> runtime,Func<IAccountAccessService,Task<T>> action){using var scope=runtime.Services.CreateScope();return await action(scope.ServiceProvider.GetRequiredService<IAccountAccessService>());}
 private static (Guid Id,string Token) SentToken(TestMail mail){var fragment=new Uri(mail.Bodies.Last().Split('\n').Last()).Fragment.Split('/');return(Guid.Parse(fragment[1]),fragment[2]);}

 [Fact,Trait("Feature","AccountAccess")]
 public async Task InvitationIsPrivateSingleUseAndCannotGrantGlobalPrivileges(){
  var seed=await Seed();var mail=new TestMail();using var runtime=MailRuntime(mail);
  await Rejected(403,()=>Access(runtime,s=>s.IssueAsync(seed.Platform,seed.Org.Id,new("new@example.test",OrganizationRole.OrgAdmin,"No hay membresía local"))));
  var delivery=await Access(runtime,s=>s.IssueAsync(seed.Admin,seed.Org.Id,new("new@example.test",OrganizationRole.Viewer,"Incorporación verificada")));
  Assert.Equal("Requested",delivery.Delivery);var token=SentToken(mail);Assert.Equal(delivery.Invitation.Id,token.Id);
  var preview=await Access(runtime,s=>s.PreviewAsync(new(token.Id,token.Token,null)));Assert.Equal(seed.Org.Name,preview.Organization);Assert.Equal(OrganizationRole.Viewer,preview.Role);
  await Access(runtime,async s=>{await s.AcceptAsync(null,new(token.Id,token.Token,Password));return true;});
  await Rejected(400,()=>Access(runtime,async s=>{await s.AcceptAsync(null,new(token.Id,token.Token,Password));return true;}));
  await InScope(async(_,db)=>{var user=await db.Users.SingleAsync(u=>u.Email=="new@example.test");var member=await db.OrganizationMemberships.SingleAsync(m=>m.UserId==user.Id);Assert.Equal(seed.Org.Id,member.OrganizationId);Assert.Equal(OrganizationRole.Viewer,member.Role);Assert.False(await db.PlatformAdministrators.AnyAsync(p=>p.UserId==user.Id));Assert.DoesNotContain(token.Token,string.Join("",await db.AuditEvents.Select(a=>a.DetailsJson).ToListAsync()));return true;});
 }
 [Fact,Trait("Feature","AccountAccess")]
 public async Task ExistingAccountMustSignInAndInviteDoesNotReplaceItsPassword(){
  var seed=await Seed();var mail=new TestMail();using var runtime=MailRuntime(mail);
  await Access(runtime,s=>s.IssueAsync(seed.Admin,seed.Org.Id,new("platform@example.test",OrganizationRole.Analyst,"Integrante existente")));var token=SentToken(mail);
  await Rejected(403,()=>Access(runtime,async s=>{await s.AcceptAsync(null,new(token.Id,token.Token,"Other!Password2026"));return true;}));
  await Access(runtime,async s=>{await s.AcceptAsync(seed.Platform,new(token.Id,token.Token,null));return true;});
  using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost")});await Login(client,"platform");
  var member=await InScope((_,db)=>db.OrganizationMemberships.SingleAsync(m=>m.UserId==seed.Platform&&m.OrganizationId==seed.Org.Id));Assert.Equal(OrganizationRole.Analyst,member.Role);
 }
 [Fact,Trait("Feature","AccountAccess")]
 public async Task RevocationAndExpirationInvalidateInvitationWithoutCreatingAnAccount(){
  var seed=await Seed();var mail=new TestMail();using var runtime=MailRuntime(mail);
  var delivery=await Access(runtime,s=>s.IssueAsync(seed.Admin,seed.Org.Id,new("revoked@example.test",OrganizationRole.Analyst,"Revisar incorporación")));var token=SentToken(mail);
  await Rejected(409,()=>Access(runtime,async s=>{await s.RevokeAsync(seed.Admin,seed.Org.Id,token.Id,new(2,"Revisión obsoleta"));return true;}));
  await Access(runtime,async s=>{await s.RevokeAsync(seed.Admin,seed.Org.Id,token.Id,new(1,"No corresponde el acceso"));return true;});
  await Rejected(400,()=>Access(runtime,async s=>{await s.AcceptAsync(null,new(token.Id,token.Token,Password));return true;}));
  await Access(runtime,s=>s.IssueAsync(seed.Admin,seed.Org.Id,new("expired@example.test",OrganizationRole.Viewer,"Caducidad")));token=SentToken(mail);
  await InScope(async(_,db)=>{var row=await db.Set<OrganizationInvitation>().SingleAsync(i=>i.Id==token.Id);row.ExpiresAt=DateTimeOffset.UtcNow.AddMinutes(-1);await db.SaveChangesAsync();return true;});
  await Rejected(400,()=>Access(runtime,async s=>{await s.AcceptAsync(null,new(token.Id,token.Token,Password));return true;}));
  Assert.False(await InScope((_,db)=>db.Users.AnyAsync(u=>u.Email=="revoked@example.test"||u.Email=="expired@example.test")));
 }
 [Fact,Trait("Feature","AccountAccess")]
 public async Task DisabledMailCreatesNoInvitationsAndRecoveryDoesNotRevealAccountExistence(){
  var seed=await Seed();var mail=new TestMail{Configured=false};using var runtime=MailRuntime(mail);
  await Rejected(503,()=>Access(runtime,s=>s.IssueAsync(seed.Admin,seed.Org.Id,new("no@example.test",OrganizationRole.Viewer,"Correo pendiente"))));
  Assert.False(await InScope((_,db)=>db.Set<OrganizationInvitation>().AnyAsync()));
  using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
  var csrf=await client.GetFromJsonAsync<JsonElement>("/api/auth/csrf");client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf.GetProperty("token").GetString());
  var known=await client.PostAsJsonAsync("/api/access/recover",new{email="alpha@example.test"});var unknown=await client.PostAsJsonAsync("/api/access/recover",new{email="absent@example.test"});
  Assert.Equal(HttpStatusCode.Accepted,known.StatusCode);Assert.Equal(await known.Content.ReadAsStringAsync(),await unknown.Content.ReadAsStringAsync());Assert.Empty(mail.Bodies);
 }
 [Fact,Trait("Feature","AccountAccess")]
 public async Task RecoveryChangesPasswordOnceAndRevokesThePreviousSession(){
  var seed=await Seed();var mail=new TestMail();using var runtime=MailRuntime(mail);
  using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost")});await Login(client,"alpha");
  await Access(runtime,async s=>{await s.RecoverAsync(new("alpha@example.test"));return true;});var token=SentToken(mail);
  await Access(runtime,async s=>{await s.ResetAsync(new(token.Id,token.Token,"Changed!Password2026"));return true;});
  await Rejected(400,()=>Access(runtime,async s=>{await s.ResetAsync(new(token.Id,token.Token,"Changed!Password2026"));return true;}));
  Assert.Equal(HttpStatusCode.Unauthorized,(await client.GetAsync("/api/organizations")).StatusCode);
 }
 [Fact,Trait("Feature","AccountAccess")]
 public async Task RecoveryAcceptanceDoesNotWaitForSmtpOrRevealAccountExistence(){
  await Seed();var mail=new TestMail{Gate=new(TaskCreationOptions.RunContinuationsAsynchronously)};using var runtime=MailRuntime(mail);
  using var client=runtime.CreateClient(new(){BaseAddress=new Uri("https://localhost")});
  var csrf=await client.GetFromJsonAsync<JsonElement>("/api/auth/csrf");client.DefaultRequestHeaders.Add("X-CSRF-TOKEN",csrf.GetProperty("token").GetString());
  try{
   var response=await client.PostAsJsonAsync("/api/access/recover",new{email="alpha@example.test"}).WaitAsync(TimeSpan.FromSeconds(3));
   await mail.Entered.Task.WaitAsync(TimeSpan.FromSeconds(3));Assert.False(mail.Gate.Task.IsCompleted);Assert.Equal(HttpStatusCode.Accepted,response.StatusCode);
   var unknown=await client.PostAsJsonAsync("/api/access/recover",new{email="absent@example.test"});Assert.Equal(await response.Content.ReadAsStringAsync(),await unknown.Content.ReadAsStringAsync());
  }finally{mail.Gate.TrySetResult(true);}
 }

}
