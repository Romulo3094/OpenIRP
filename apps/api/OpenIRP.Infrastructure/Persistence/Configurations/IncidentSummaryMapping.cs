using Microsoft.EntityFrameworkCore;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Identity;
namespace OpenIRP.Infrastructure.Persistence.Configurations;

internal static class IncidentSummaryMapping
{
    internal static void Apply(ModelBuilder model)
    {
        model.Entity<IncidentSummaryAssessment>(b=>
        {
            b.ToTable("incident_summary_assessments","app",t=>
            {
                t.HasCheckConstraint("ck_summary_values","schema_version='openirp-incident-summary-v1' AND prompt_version='openirp-summarize-incident-v1' AND incident_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$') AND model IN ('qwen3:4b-instruct','unconfigured') AND length(btrim(reason)) BETWEEN 1 AND 2000");
                t.HasCheckConstraint("ck_summary_context","jsonb_typeof(context_json::jsonb)='object' AND octet_length(context_json)<=16384 AND input_hash=encode(sha256(convert_to(context_json,'UTF8')),'hex')");
                t.HasCheckConstraint("ck_summary_outcome","(outcome='VALID' AND error_code IS NULL AND summary_json IS NOT NULL AND jsonb_typeof(summary_json::jsonb)='object' AND octet_length(summary_json)<=16384 AND model='qwen3:4b-instruct' AND model_digest IS NOT NULL) OR (outcome IN ('INVALID','UNAVAILABLE','STALE') AND error_code IS NOT NULL AND summary_json IS NULL)");
            });
            b.HasKey(x=>x.Id);b.Property(x=>x.Id).ValueGeneratedNever();b.HasAlternateKey(x=>new{x.OrganizationId,x.IncidentId,x.Id});
            b.Property(x=>x.ContextToken).HasMaxLength(72);b.Property(x=>x.InputHash).HasMaxLength(64);
            b.Property(x=>x.ContextJson).HasColumnType("text");b.Property(x=>x.SummaryJson).HasColumnType("text");b.Property(x=>x.ParametersJson).HasColumnType("text");
            b.Property(x=>x.SchemaVersion).HasMaxLength(50);b.Property(x=>x.PromptVersion).HasMaxLength(50);
            b.Property(x=>x.Model).HasMaxLength(100);b.Property(x=>x.ModelDigest).HasMaxLength(64);b.Property(x=>x.Reason).HasMaxLength(2000);
            b.Property(x=>x.Outcome).HasMaxLength(20);b.Property(x=>x.ErrorCode).HasMaxLength(60);
            b.HasIndex(x=>new{x.OrganizationId,x.IncidentId,x.OccurredAt,x.Id});
            b.HasOne<Incident>().WithMany().HasForeignKey(x=>new{x.OrganizationId,x.IncidentId}).HasPrincipalKey(x=>new{x.OrganizationId,x.Id}).OnDelete(DeleteBehavior.Restrict);
            b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x=>x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<IncidentSummaryReview>(b=>
        {
            b.ToTable("incident_summary_reviews","app",t=>t.HasCheckConstraint("ck_summary_review_values","decision IN ('ACCEPTED','REJECTED') AND incident_revision>0 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000 AND (decision<>'ACCEPTED' OR assessment_was_current)"));
            b.HasKey(x=>x.Id);b.Property(x=>x.Id).ValueGeneratedNever();b.Property(x=>x.ContextToken).HasMaxLength(72);b.Property(x=>x.Decision).HasMaxLength(20);b.Property(x=>x.Reason).HasMaxLength(2000);
            b.HasIndex(x=>x.AssessmentId).IsUnique();b.HasIndex(x=>new{x.OrganizationId,x.IncidentId,x.AssessmentId});
            b.HasOne<IncidentSummaryAssessment>().WithMany().HasForeignKey(x=>new{x.OrganizationId,x.IncidentId,x.AssessmentId}).HasPrincipalKey(x=>new{x.OrganizationId,x.IncidentId,x.Id}).OnDelete(DeleteBehavior.Restrict);
            b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x=>x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
