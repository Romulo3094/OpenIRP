using System.Net;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using OpenIRP.Application.Incidents;
using OpenIRP.Domain.Entities;
using Xunit;
namespace OpenIRP.IntegrationTests;

public sealed partial class IdentityAdministrationTests
{
 [Fact,Trait("Feature","IncidentReports")]
 public async Task ReportsAndJourneyUseCurrentRevisionAndHideRestrictedEvidenceFromLocalViewers(){
  var seed=await Seed();var incident=await RegisterIncident(seed.Admin,seed.Org.Id);
  await Rejected(403,()=>Incidents(s=>s.ReportAsync(seed.Platform,seed.Org.Id,incident.Id,incident.Revision)));
  using var scope=app.Services.CreateScope();var evidence=await scope.ServiceProvider.GetRequiredService<IEvidenceService>().RegisterAsync(seed.Admin,seed.Org.Id,incident.Id,
   new(EvidenceKind.Text,EvidenceClassification.Restricted,"Título solo para administradores","Contenido privado no exportable",null,null,incident.Revision,"Evidencia clasificada"));
  var admin=await Incidents(s=>s.ReportAsync(seed.Admin,seed.Org.Id,incident.Id,evidence.IncidentRevision));
  Assert.Equal("Título solo para administradores",Assert.Single(admin.Evidence).Title);Assert.False(admin.CertifiesClosure);Assert.DoesNotContain("Contenido privado no exportable",JsonSerializer.Serialize(admin));
  await Act(s=>s.AddMemberAsync(seed.Admin,seed.Org.Id,new(seed.Platform,OrganizationRole.Viewer)));
  var viewer=await Incidents(s=>s.ReportAsync(seed.Platform,seed.Org.Id,incident.Id,evidence.IncidentRevision));Assert.Empty(viewer.Evidence);Assert.DoesNotContain("Título solo para administradores",JsonSerializer.Serialize(viewer));
  var journey=await Incidents(s=>s.JourneyAsync(seed.Platform,seed.Org.Id,incident.Id));Assert.Equal(evidence.IncidentRevision,journey.Revision);Assert.Equal("Sin registros",journey.Stages["evidence"]);Assert.Equal("Pendiente",journey.Stages["risk"]);
  await Rejected(409,()=>Incidents(s=>s.ReportAsync(seed.Admin,seed.Org.Id,incident.Id,incident.Revision)));
  Assert.Equal(evidence.IncidentRevision,(await Incidents(s=>s.GetAsync(seed.Admin,seed.Org.Id,incident.Id))).Revision);
  using var anonymous=Client();Assert.Equal(HttpStatusCode.Unauthorized,(await anonymous.GetAsync($"/api/organizations/{seed.Org.Id}/incidents/{incident.Id}/report?revision=2")).StatusCode);
 }
}
