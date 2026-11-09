using Microsoft.EntityFrameworkCore;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Identity;
namespace OpenIRP.Infrastructure.Persistence.Configurations;

internal static class AssistanceReviewMapping
{
    internal static void Apply(ModelBuilder model) => model.Entity<AssistanceReview>(b =>
    {
        b.ToTable("assistance_reviews", "app", t =>
        {
            t.HasCheckConstraint("ck_assistance_review_values", "decision IN ('ACCEPTED','REJECTED') AND incident_revision>0 AND execution_revision>0 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000 AND (decision<>'ACCEPTED' OR assessment_was_current)");
        });
        b.HasKey(x => x.Id); b.Property(x => x.Id).ValueGeneratedNever();
        b.Property(x => x.ContextToken).HasMaxLength(72);
        b.Property(x => x.Decision).HasMaxLength(20); b.Property(x => x.Reason).HasMaxLength(2000);
        b.HasIndex(x => x.AssessmentId).IsUnique();
        b.HasIndex(x => new { x.OrganizationId,x.IncidentId,x.ExecutionId,x.TaskId,x.AssessmentId });
        b.HasOne<AssistanceAssessment>().WithMany()
            .HasForeignKey(x => new { x.OrganizationId,x.IncidentId,x.ExecutionId,x.TaskId,x.AssessmentId })
            .HasPrincipalKey(x => new { x.OrganizationId,x.IncidentId,x.ExecutionId,x.TaskId,x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorUserId).OnDelete(DeleteBehavior.Restrict);
    });
}
