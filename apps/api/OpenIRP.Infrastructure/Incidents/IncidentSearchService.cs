using System.Data;
using Microsoft.EntityFrameworkCore;
using OpenIRP.Application.Incidents;
using OpenIRP.Domain.Entities;

namespace OpenIRP.Infrastructure.Incidents;

public sealed partial class IncidentService
{
    public Task<IncidentSearchResult> SearchAsync(Guid actor,Guid organization,IncidentSearch query,CancellationToken ct=default)=>
        ReadAsync(actor,organization,null,async()=>
        {
            if(query.Text?.Length>100||query.Skip is <0 or >1000000||query.Limit is <1 or >100
                ||query.Sort is not ("recent" or "oldest" or "urgent")
                ||query.Status is not (null or "REGISTERED" or "UNDER_EVALUATION" or "IN_RESPONSE" or "RESOLVED" or "CLOSED" or "DISCARDED")
                ||query.Severity is not (null or "Pending" or "Low" or "Medium" or "High" or "Critical")
                ||query.From>query.To||query.AssignedMembershipId==Guid.Empty)throw Error(400,"invalid_incident_search");
            await using var tx=await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead,ct);
            await AuthorizeAsync(actor,organization,false,ct);
            var rows=db.Incidents.AsNoTracking().Where(e=>e.OrganizationId==organization);
            if(!string.IsNullOrWhiteSpace(query.Text)){
                var term="%"+query.Text.Trim().Replace("\\","\\\\").Replace("%","\\%").Replace("_","\\_")+"%";
                rows=rows.Where(e=>EF.Functions.ILike(e.Title,term,"\\")||EF.Functions.ILike(e.Description??"",term,"\\"));
            }
            if(query.Status is not null)rows=rows.Where(e=>e.Status==query.Status);
            if(query.Severity=="Pending") rows=rows.Where(e=>e.Severity==null);
            else if(query.Severity is not null){var severity=Enum.Parse<IncidentSeverity>(query.Severity);rows=rows.Where(e=>e.Severity==severity);}
            if(query.AssignedMembershipId is Guid member) rows=rows.Where(e=>e.AssignedMembershipId==member);
            if(query.Mine)rows=rows.Where(e=>db.OrganizationMemberships.Any(m=>m.Id==e.AssignedMembershipId&&m.OrganizationId==organization&&m.UserId==actor&&m.Status==MembershipStatus.Active));
            var from=query.From?.ToUniversalTime();var to=query.To?.ToUniversalTime();
            if(from is not null)rows=rows.Where(e=>e.CreatedAt>=from);
            if(to is not null)rows=rows.Where(e=>e.CreatedAt<=to);
            var count=await rows.LongCountAsync(ct);
            var open=await rows.LongCountAsync(e=>e.Status!="CLOSED"&&e.Status!="DISCARDED",ct);
            var urgent=await rows.LongCountAsync(e=>e.Status!="CLOSED"&&e.Status!="DISCARDED"&&(e.Severity==IncidentSeverity.High||e.Severity==IncidentSeverity.Critical),ct);
            var pending=await rows.LongCountAsync(e=>e.Severity==null,ct);
            var ordered=query.Sort switch{
                "oldest"=>rows.OrderBy(e=>e.CreatedAt).ThenBy(e=>e.Id),
                "urgent"=>rows.OrderByDescending(e=>e.Severity.HasValue).ThenByDescending(e=>e.Severity).ThenByDescending(e=>e.CreatedAt).ThenBy(e=>e.Id),
                _=>rows.OrderByDescending(e=>e.CreatedAt).ThenBy(e=>e.Id)};
            var page=await ordered.Skip(query.Skip).Take(query.Limit+1).ToListAsync(ct);
            var items=await DisplayPageAsync(organization,page.Take(query.Limit).ToList(),ct);
            await tx.CommitAsync(ct);
            return new IncidentSearchResult(organization,items,
                page.Count>query.Limit?query.Skip+query.Limit:null,new(count,open,urgent,pending));
        },ct);
}
