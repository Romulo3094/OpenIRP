using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class HumanAssistanceReviews : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "ak_assistance_assessments_organization_id_incident_id_executio",
                schema: "app",
                table: "assistance_assessments",
                columns: new[] { "organization_id", "incident_id", "execution_id", "task_id", "id" });

            migrationBuilder.CreateTable(
                name: "assistance_reviews",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_id = table.Column<Guid>(type: "uuid", nullable: false),
                    execution_id = table.Column<Guid>(type: "uuid", nullable: false),
                    task_id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_revision = table.Column<long>(type: "bigint", nullable: false),
                    execution_revision = table.Column<long>(type: "bigint", nullable: false),
                    context_token = table.Column<string>(type: "character varying(72)", maxLength: 72, nullable: false),
                    decision = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    reason = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    assessment_was_current = table.Column<bool>(type: "boolean", nullable: false),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    correlation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_assistance_reviews", x => x.id);
                    table.CheckConstraint("ck_assistance_review_values", "decision IN ('ACCEPTED','REJECTED') AND incident_revision>0 AND execution_revision>0 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000 AND (decision<>'ACCEPTED' OR assessment_was_current)");
                    table.ForeignKey(
                        name: "fk_assistance_reviews_asp_net_users_actor_user_id",
                        column: x => x.actor_user_id,
                        principalSchema: "auth",
                        principalTable: "asp_net_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_assistance_reviews_assistance_assessments_organization_id_i",
                        columns: x => new { x.organization_id, x.incident_id, x.execution_id, x.task_id, x.assessment_id },
                        principalSchema: "app",
                        principalTable: "assistance_assessments",
                        principalColumns: new[] { "organization_id", "incident_id", "execution_id", "task_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_assistance_reviews_actor_user_id",
                schema: "app",
                table: "assistance_reviews",
                column: "actor_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_assistance_reviews_assessment_id",
                schema: "app",
                table: "assistance_reviews",
                column: "assessment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_assistance_reviews_organization_id_incident_id_execution_id",
                schema: "app",
                table: "assistance_reviews",
                columns: new[] { "organization_id", "incident_id", "execution_id", "task_id", "assessment_id" });
            migrationBuilder.Sql("""

CREATE FUNCTION app.protect_assistance_review() RETURNS trigger LANGUAGE plpgsql AS $guard$
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'AI reviews are append-only' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(1869636978,26); RETURN NEW;
END;$guard$;
CREATE TRIGGER protect_assistance_review BEFORE INSERT OR UPDATE OR DELETE ON app.assistance_reviews FOR EACH ROW EXECUTE FUNCTION app.protect_assistance_review();
CREATE TRIGGER truncate_assistance_review BEFORE TRUNCATE ON app.assistance_reviews FOR EACH STATEMENT EXECUTE FUNCTION app.protect_assistance_review();
CREATE FUNCTION app.check_assistance_review() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE assessment app.assistance_assessments; parent app.incidents; run app.playbook_executions; task app.execution_tasks; token text; is_current boolean;
BEGIN
 SELECT * INTO assessment FROM app.assistance_assessments WHERE id=NEW.assessment_id AND organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND execution_id=NEW.execution_id AND task_id=NEW.task_id;
 SELECT * INTO parent FROM app.incidents WHERE id=NEW.incident_id AND organization_id=NEW.organization_id;
 SELECT * INTO run FROM app.playbook_executions WHERE id=NEW.execution_id AND organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND version_id=assessment.version_id;
 SELECT * INTO task FROM app.execution_tasks WHERE id=NEW.task_id AND organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND execution_id=NEW.execution_id AND version_id=assessment.version_id;
 token:=app.closure_risk_context(NEW.organization_id,NEW.incident_id);
 is_current:=coalesce(assessment.outcome='VALID' AND parent.status='IN_RESPONSE' AND run.status='IN_PROGRESS' AND task.status IN('PENDING','BLOCKED','IN_PROGRESS')
   AND assessment.incident_revision=parent.revision AND assessment.execution_revision=run.revision AND assessment.context_token=token
   AND assessment.prompt_version='openirp-explain-step-v1' AND assessment.schema_version='openirp-assistance-v1' AND app.execution_version_usable(run.id),false);
 IF assessment.id IS NULL OR parent.id IS NULL OR run.id IS NULL OR task.id IS NULL OR assessment.outcome<>'VALID'
 OR NEW.incident_revision<>parent.revision OR NEW.execution_revision<>run.revision OR NEW.context_token IS DISTINCT FROM token
 OR NEW.assessment_was_current IS DISTINCT FROM is_current OR (NEW.decision='ACCEPTED' AND NOT is_current)
 OR NEW.reason !~ '[^[:space:]]'
 OR NOT EXISTS(SELECT 1 FROM app.playbooks p WHERE p.id=run.playbook_id AND(p.organization_id IS NULL OR p.organization_id=NEW.organization_id))
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id
   WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.status='ACTIVE' AND m.role IN('ORG_ADMIN','ANALYST') AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp())
   AND(m.role='ORG_ADMIN' OR m.id=parent.assigned_membership_id OR m.id=task.assigned_membership_id))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id
   AND a.resource_type='assistance_review' AND a.resource_id=NEW.id AND a.action='ai.assistance.reviewed' AND a.outcome='SUCCESS'
   AND a.details_json->>'assessmentId'=NEW.assessment_id::text AND a.details_json->>'decision'=NEW.decision AND (a.details_json->>'assessmentWasCurrent')::boolean=NEW.assessment_was_current)
 THEN RAISE EXCEPTION 'AI review requires valid scope, actor, current decision context and atomic audit' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;$check$;
CREATE CONSTRAINT TRIGGER check_assistance_review AFTER INSERT ON app.assistance_reviews DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_assistance_review();
""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $down$ BEGIN IF EXISTS(SELECT 1 FROM app.assistance_reviews) THEN RAISE EXCEPTION 'Cannot remove recorded AI reviews'; END IF; END;$down$;
DROP TRIGGER check_assistance_review ON app.assistance_reviews;
DROP TRIGGER protect_assistance_review ON app.assistance_reviews;
DROP TRIGGER truncate_assistance_review ON app.assistance_reviews;
DROP FUNCTION app.check_assistance_review();
DROP FUNCTION app.protect_assistance_review();
""");
            migrationBuilder.DropTable(
                name: "assistance_reviews",
                schema: "app");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_assistance_assessments_organization_id_incident_id_executio",
                schema: "app",
                table: "assistance_assessments");
        }
    }
}
