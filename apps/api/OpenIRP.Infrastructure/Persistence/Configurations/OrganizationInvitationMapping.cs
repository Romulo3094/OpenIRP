using Microsoft.EntityFrameworkCore;
using OpenIRP.Domain.Entities;
using OpenIRP.Infrastructure.Identity;
namespace OpenIRP.Infrastructure.Persistence.Configurations;

internal static class OrganizationInvitationMapping
{
 internal static void Apply(ModelBuilder model)=>model.Entity<OrganizationInvitation>(b=>{
  b.ToTable("organization_invitations","app",t=>{
   t.HasCheckConstraint("ck_invitation_state","status IN ('PENDING','ACCEPTED','REVOKED') AND revision > 0");
   t.HasCheckConstraint("ck_invitation_role","role IN (0,1,2)");
  });
  b.HasKey(i=>i.Id);b.Property(i=>i.Email).HasMaxLength(254);b.Property(i=>i.NormalizedEmail).HasMaxLength(254);
  b.Property(i=>i.TokenHash).HasMaxLength(64);b.Property(i=>i.Status).HasMaxLength(16);b.Property(i=>i.Revision).IsConcurrencyToken();
  b.HasIndex(i=>new{i.OrganizationId,i.NormalizedEmail}).IsUnique().HasFilter("status = 'PENDING'");
  b.HasOne<Organization>().WithMany().HasForeignKey(i=>i.OrganizationId).OnDelete(DeleteBehavior.Restrict);
  b.HasOne<ApplicationUser>().WithMany().HasForeignKey(i=>i.InvitedByUserId).OnDelete(DeleteBehavior.Restrict);
 });
}
