using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using OpenIRP.Application.Operations;
using OpenIRP.Infrastructure.Persistence;

namespace OpenIRP.Infrastructure.Operations;

// Read-only checks: no migrations, model inference, file creation or repair.
public sealed class OperationalReadinessService(OpenIrpDbContext db, IConfiguration config,
    HttpClient http) : IOperationalReadiness
{
    public async Task<OperationalReadiness> CheckAsync(CancellationToken ct = default)
    {
        using var budget=CancellationTokenSource.CreateLinkedTokenSource(ct);
        budget.CancelAfter(TimeSpan.FromSeconds(3));
        var database="Unavailable";
        try { if(await db.Database.CanConnectAsync(budget.Token).WaitAsync(budget.Token) && !(await db.Database.GetPendingMigrationsAsync(budget.Token)).Any()) database="Ready"; }
        catch(Exception) when(!ct.IsCancellationRequested) { }
        var storage=Storage(config["EvidenceFiles:RootPath"]);
        var ai="Disabled";
        if(bool.TryParse(config["LocalAI:Enabled"],out var enabled)&&enabled)
        {
            ai="Unavailable";
            // Only the explicitly configured loopback service is probed; never follow redirects.
            if(Uri.TryCreate(config["LocalAI:BaseUrl"],UriKind.Absolute,out var address)
                && address.Scheme=="http" && address.IsLoopback && address.UserInfo.Length==0
                && address.AbsolutePath=="/" && address.Query.Length==0 && address.Fragment.Length==0)
            {
                try {
                    using var response=await http.GetAsync(new Uri(address,"api/tags"),budget.Token);
                    if(response.IsSuccessStatusCode) ai="Ready";
                } catch(Exception) when(!ct.IsCancellationRequested) { }
            }
        }
        ct.ThrowIfCancellationRequested();
        var ready=database=="Ready"&&storage=="Ready";
        return new(ready?(ai=="Unavailable"?"Degraded":"Ready"):"NotReady","OpenIRP.Api",
            new Dictionary<string,DependencyReadiness>{["database"]=new(database,true),["evidenceStorage"]=new(storage,true),["localAI"]=new(ai,false)});
    }
    public static string Storage(string? root)
    {
        if(string.IsNullOrWhiteSpace(root)||!Path.IsPathFullyQualified(root)||root.StartsWith(@"\\")) return "NotConfigured";
        try {
            var directory=new DirectoryInfo(root);
            if(!directory.Exists) return "Unavailable";
            for(var p=directory;p is not null;p=p.Parent)
                if((p.Attributes&FileAttributes.ReparsePoint)!=0) return "Unavailable";
            foreach(var name in new[]{"staging","objects"}) {
                var child=new DirectoryInfo(Path.Combine(directory.FullName,name));
                if(!child.Exists||(child.Attributes&FileAttributes.ReparsePoint)!=0)return "Unavailable";
                using var entries=child.EnumerateFileSystemInfos().GetEnumerator();entries.MoveNext();
            }
            return "Ready"; // Reachability only; does not certify write permission, integrity or malware status.
        } catch(IOException){return "Unavailable";}catch(UnauthorizedAccessException){return "Unavailable";}catch(ArgumentException){return "Unavailable";}
    }
}
