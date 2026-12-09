using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using OpenIRP.Application.Identity;
namespace OpenIRP.Infrastructure.Identity;

public sealed class SmtpAccountMailTransport(IConfiguration config):IAccountMailTransport
{
 public string PublicOrigin=>config["Smtp:PublicOrigin"]??"";
 public bool Configured=>bool.TryParse(config["Smtp:Enabled"],out var enabled)&&enabled
   &&Uri.TryCreate(PublicOrigin,UriKind.Absolute,out var origin)&&origin.Scheme=="https"&&origin.UserInfo.Length==0
   &&origin.AbsolutePath=="/"&&origin.Query.Length==0&&origin.Fragment.Length==0
   &&!string.IsNullOrWhiteSpace(config["Smtp:Host"])&&int.TryParse(config["Smtp:Port"],out var port)&&port is >0 and <=65535
   &&MailAddress.TryCreate(config["Smtp:From"],out _);
 public async Task SendAsync(string recipient,string subject,string body,CancellationToken ct)
 {
  if(!Configured)throw new IdentityOperationException(503,"smtp_not_configured");
  using var deadline=CancellationTokenSource.CreateLinkedTokenSource(ct);deadline.CancelAfter(TimeSpan.FromSeconds(15));
  using var message=new MailMessage(config["Smtp:From"]!,recipient,subject,body){IsBodyHtml=false};
  using var smtp=new SmtpClient(config["Smtp:Host"],int.Parse(config["Smtp:Port"]!)){EnableSsl=true,UseDefaultCredentials=false,DeliveryMethod=SmtpDeliveryMethod.Network};
  if(!string.IsNullOrWhiteSpace(config["Smtp:Username"]))smtp.Credentials=new NetworkCredential(config["Smtp:Username"],config["Smtp:Password"]);
  await smtp.SendMailAsync(message,deadline.Token);
 }
}
