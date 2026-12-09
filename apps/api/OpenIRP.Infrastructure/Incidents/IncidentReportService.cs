using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Incidents;
using OpenIRP.Domain.Entities;
namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
 private async Task<bool> LocalAdmin(Guid actor,Guid org,CancellationToken ct)=>await db.OrganizationMemberships.AnyAsync(m=>m.UserId==actor&&m.OrganizationId==org&&m.Status==MembershipStatus.Active&&m.Role==OrganizationRole.OrgAdmin,ct);
 public Task<IncidentJourney> JourneyAsync(Guid actor,Guid org,Guid incident,CancellationToken ct=default)=>ExecutionRead(actor,org,incident,async()=>{
  var item=await db.Incidents.AsNoTracking().SingleAsync(i=>i.Id==incident&&i.OrganizationId==org,ct);
  var readiness=await BuildClosureReadiness(actor,org,incident,ct);var admin=await LocalAdmin(actor,org,ct);
  var assets=await db.IncidentAssets.AnyAsync(a=>a.OrganizationId==org&&a.IncidentId==incident,ct);
  var capabilities=await db.IncidentCapabilityAssessments.AnyAsync(a=>a.OrganizationId==org&&a.IncidentId==incident,ct);
  var evidence=await db.IncidentEvidence.AnyAsync(e=>e.OrganizationId==org&&e.IncidentId==incident&&(admin||e.Classification!="RESTRICTED"),ct);
  return new IncidentJourney(org,incident,item.Revision,DateTimeOffset.UtcNow,new Dictionary<string,string>{
   ["assets"]=assets?"Registrados":"Sin registros",["capabilities"]=capabilities?"Registradas":"Pendiente",
   ["evidence"]=evidence?"Registradas":"Sin registros",["risk"]=readiness.RiskReview.AcceptanceCurrent?"Aceptado":"Pendiente",
   ["executions"]=item.Status=="IN_RESPONSE"?"En curso":readiness.Executions.Any(e=>e.Status=="COMPLETED"&&e.Count>0)?"Finalizada":"Sin ejecuciones"});
 },ct);
 public Task<IncidentReport> ReportAsync(Guid actor,Guid org,Guid incident,long revision,CancellationToken ct=default)=>ExecutionRead(actor,org,incident,async()=>{
  var item=await db.Incidents.AsNoTracking().SingleAsync(i=>i.Id==incident&&i.OrganizationId==org,ct);
  if(revision<1||revision!=item.Revision)throw Error(409,"stale_incident_revision");
  var readiness=await BuildClosureReadiness(actor,org,incident,ct);var admin=await LocalAdmin(actor,org,ct);
  var history=await db.IncidentEvents.AsNoTracking().Where(e=>e.OrganizationId==org&&e.IncidentId==incident).OrderBy(e=>e.Revision).Take(501).ToListAsync(ct);
  var actorIds=history.Select(h=>h.ActorUserId).Distinct().ToArray();
  var authors=await(from m in db.OrganizationMemberships.AsNoTracking() join u in db.Users.AsNoTracking() on m.UserId equals u.Id
      where m.OrganizationId==org&&actorIds.Contains(u.Id) select new{u.Id,u.Email}).ToDictionaryAsync(u=>u.Id,u=>u.Email,ct);
  var evidence=await db.IncidentEvidence.AsNoTracking().Where(e=>e.OrganizationId==org&&e.IncidentId==incident&&(admin||e.Classification!="RESTRICTED")).OrderBy(e=>e.CreatedAt).ThenBy(e=>e.Id)
   .Take(501).Select(e=>new IncidentReportEvidence(e.Id,e.Title,e.Kind,e.Classification,e.Status,e.CreatedAt)).ToListAsync(ct);
  var runs=await(from e in db.PlaybookExecutions.AsNoTracking() join v in db.PlaybookVersions.AsNoTracking() on e.VersionId equals v.Id
   where e.OrganizationId==org&&e.IncidentId==incident orderby e.CreatedAt,e.Id select new IncidentReportExecution(e.Id,v.Title,e.Status,e.CreatedAt)).Take(101).ToListAsync(ct);
  var name=await db.Organizations.Where(o=>o.Id==org).Select(o=>o.Name).SingleAsync(ct);
  var report=new IncidentReport(org,incident,item.Revision,DateTimeOffset.UtcNow,name,await DisplayAsync(item,ct),
   history.Take(500).Select(h=>new IncidentReportEvent(h.Revision,h.OccurredAt,h.Action,h.Reason,authors.GetValueOrDefault(h.ActorUserId)??"Cuenta histórica")).ToList(),history.Count>500,
   evidence.Take(500).ToList(),evidence.Count>500,runs.Take(100).ToList(),runs.Count>100,readiness.Blockers,readiness.RiskReview.AcceptanceCurrent);
  db.AuditEvents.Add(audit.Success(new("incident.report",actor,org,"incident",incident),System.Text.Json.JsonSerializer.Serialize(new{revision,historyTruncated=report.HistoryTruncated,evidenceTruncated=report.EvidenceTruncated})));
  await db.SaveChangesAsync(ct);return report;
 },ct);
}
