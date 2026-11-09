using Microsoft.EntityFrameworkCore;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Identity;
namespace OpenIRP.Infrastructure.Persistence.Configurations;

internal static class PlaybookProposalMapping
{
    internal static void Apply(ModelBuilder model)
    {

        model.Entity<PlaybookProposalDecision>(b=>
        {
            b.ToTable("playbook_proposal_decisions","app",t=>t.HasCheckConstraint("ck_proposal_decision_values","decision IN('REJECTED','CONVERTED') AND ((decision='REJECTED' AND target_playbook_id IS NULL AND target_version_id IS NULL AND content_hash IS NULL) OR(decision='CONVERTED' AND target_playbook_id IS NOT NULL AND target_version_id IS NOT NULL AND content_hash ~ '^[0-9a-f]{64}$' AND content_hash IS NOT NULL AND assessment_was_current)) AND incident_revision>0 AND risk_context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000"));
            b.HasKey(x=>x.Id);b.Property(x=>x.Id).ValueGeneratedNever();
            b.Property(x=>x.Decision).HasMaxLength(20);b.Property(x=>x.RiskContextToken).HasMaxLength(72);b.Property(x=>x.Reason).HasMaxLength(2000);
            b.Property(x=>x.ContentHash).HasMaxLength(64);
            b.HasIndex(x=>x.TargetVersionId).IsUnique().HasFilter("target_version_id IS NOT NULL");
            b.HasOne<PlaybookVersion>().WithMany().HasForeignKey(x=>new{x.TargetPlaybookId,x.TargetVersionId}).HasPrincipalKey(x=>new{x.PlaybookId,x.Id}).OnDelete(DeleteBehavior.Restrict);
            b.HasIndex(x=>x.AssessmentId).IsUnique();b.HasIndex(x=>new{x.OrganizationId,x.IncidentId,x.AssessmentId});
            b.HasOne<PlaybookProposalAssessment>().WithMany().HasForeignKey(x=>new{x.OrganizationId,x.IncidentId,x.AssessmentId}).HasPrincipalKey(x=>new{x.OrganizationId,x.IncidentId,x.Id}).OnDelete(DeleteBehavior.Restrict);
            b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x=>x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        });
        model.Entity<PlaybookProposalAssessment>(b=>
        {
            b.ToTable("playbook_proposal_assessments","app",t=>
            {
                t.HasCheckConstraint("ck_proposal_values","schema_version='openirp-playbook-proposal-notes-v1' AND prompt_version='openirp-propose-playbook-notes-v1' AND incident_revision>0 AND source_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^proposal-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND template_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$') AND model IN('qwen3:4b-instruct','unconfigured') AND length(btrim(reason)) BETWEEN 1 AND 2000 AND (error_code IS NULL OR error_code IN('ai_disabled','ai_invalid_configuration','ai_busy','ai_unavailable','ai_invalid_transport','ai_local_model_missing','ai_invalid_output','ai_timeout','ai_invalid_provider_reply','ai_context_too_large','ai_invalid_context','ai_reasoning_output_rejected','ai_context_changed'))");
                t.HasCheckConstraint("ck_proposal_hashes","jsonb_typeof(context_json::jsonb)='object' AND octet_length(context_json)<=16384 AND input_hash=encode(sha256(convert_to(context_json,'UTF8')),'hex') AND jsonb_typeof(template_json::jsonb)='object' AND octet_length(template_json)<=131072 AND template_hash=encode(sha256(convert_to(template_json,'UTF8')),'hex') AND jsonb_typeof(envelope_json::jsonb)='object' AND octet_length(envelope_json)<=2048 AND context_token='proposal-v1:'||encode(sha256(convert_to(envelope_json,'UTF8')),'hex')");
                t.HasCheckConstraint("ck_proposal_outcome","(outcome='VALID' AND error_code IS NULL AND notes_json IS NOT NULL AND jsonb_typeof(notes_json::jsonb)='object' AND octet_length(notes_json)<=16384 AND model='qwen3:4b-instruct' AND model_digest IS NOT NULL) OR(outcome IN('INVALID','UNAVAILABLE','STALE') AND error_code IS NOT NULL AND notes_json IS NULL)");
            });
            b.HasKey(x=>x.Id);b.Property(x=>x.Id).ValueGeneratedNever();b.HasAlternateKey(x=>new{x.OrganizationId,x.IncidentId,x.Id});
            b.Property(x=>x.ContextToken).HasMaxLength(76);b.Property(x=>x.InputHash).HasMaxLength(64);b.Property(x=>x.TemplateHash).HasMaxLength(64);
            b.Property(x=>x.ContextJson).HasColumnType("text");b.Property(x=>x.TemplateJson).HasColumnType("text");b.Property(x=>x.EnvelopeJson).HasColumnType("text");b.Property(x=>x.NotesJson).HasColumnType("text");b.Property(x=>x.ParametersJson).HasColumnType("text");
            b.Property(x=>x.SchemaVersion).HasMaxLength(50);b.Property(x=>x.PromptVersion).HasMaxLength(50);b.Property(x=>x.Model).HasMaxLength(100);b.Property(x=>x.ModelDigest).HasMaxLength(64);b.Property(x=>x.Reason).HasMaxLength(2000);b.Property(x=>x.Outcome).HasMaxLength(20);b.Property(x=>x.ErrorCode).HasMaxLength(60);
            b.HasIndex(x=>new{x.OrganizationId,x.IncidentId,x.OccurredAt,x.Id});
            b.HasOne<Incident>().WithMany().HasForeignKey(x=>new{x.OrganizationId,x.IncidentId}).HasPrincipalKey(x=>new{x.OrganizationId,x.Id}).OnDelete(DeleteBehavior.Restrict);
            b.HasOne<PlaybookVersion>().WithMany().HasForeignKey(x=>new{x.SourcePlaybookId,x.SourceVersionId}).HasPrincipalKey(x=>new{x.PlaybookId,x.Id}).OnDelete(DeleteBehavior.Restrict);
            b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x=>x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
