using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PlaybookProposalRejections : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "playbook_proposal_decisions",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_revision = table.Column<long>(type: "bigint", nullable: false),
                    risk_context_token = table.Column<string>(type: "character varying(72)", maxLength: 72, nullable: false),
                    decision = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    reason = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    assessment_was_current = table.Column<bool>(type: "boolean", nullable: false),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    correlation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_playbook_proposal_decisions", x => x.id);
                    table.CheckConstraint("ck_proposal_decision_values", "decision='REJECTED' AND incident_revision>0 AND risk_context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000");
                    table.ForeignKey(
                        name: "fk_playbook_proposal_decisions_asp_net_users_actor_user_id",
                        column: x => x.actor_user_id,
                        principalSchema: "auth",
                        principalTable: "asp_net_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_playbook_proposal_decisions_playbook_proposal_assessments_o",
                        columns: x => new { x.organization_id, x.incident_id, x.assessment_id },
                        principalSchema: "app",
                        principalTable: "playbook_proposal_assessments",
                        principalColumns: new[] { "organization_id", "incident_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_decisions_actor_user_id",
                schema: "app",
                table: "playbook_proposal_decisions",
                column: "actor_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_decisions_assessment_id",
                schema: "app",
                table: "playbook_proposal_decisions",
                column: "assessment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_decisions_organization_id_incident_id_ass",
                schema: "app",
                table: "playbook_proposal_decisions",
                columns: new[] { "organization_id", "incident_id", "assessment_id" });
            migrationBuilder.Sql("""
CREATE TRIGGER protect_proposal_decision BEFORE INSERT OR UPDATE OR DELETE ON app.playbook_proposal_decisions FOR EACH ROW EXECUTE FUNCTION app.protect_playbook_proposal_history();
CREATE TRIGGER truncate_proposal_decision BEFORE TRUNCATE ON app.playbook_proposal_decisions FOR EACH STATEMENT EXECUTE FUNCTION app.protect_playbook_proposal_history();
CREATE FUNCTION app.check_playbook_proposal_decision() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE parent app.incidents; assessment app.playbook_proposal_assessments; token text; is_current boolean;
BEGIN
 SELECT * INTO parent FROM app.incidents WHERE organization_id=NEW.organization_id AND id=NEW.incident_id;
 SELECT * INTO assessment FROM app.playbook_proposal_assessments WHERE organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND id=NEW.assessment_id;
 token:=app.closure_risk_context(NEW.organization_id,NEW.incident_id);
 is_current:=app.proposal_assessment_current(NEW.assessment_id);
 IF parent.id IS NULL OR assessment.id IS NULL OR assessment.outcome<>'VALID'
 OR NEW.incident_revision<>parent.revision OR NEW.risk_context_token IS DISTINCT FROM token
 OR NEW.assessment_was_current IS DISTINCT FROM is_current OR NEW.reason !~ '[^[:space:]]'
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id
  WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.role='ORG_ADMIN' AND m.status='ACTIVE' AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp()))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.resource_id=NEW.id AND a.resource_type='playbook_proposal_decision'
  AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action='ai.proposal.rejected' AND a.outcome='SUCCESS'
  AND a.details_json->>'assessmentId'=NEW.assessment_id::text AND a.details_json->>'decision'=NEW.decision AND(a.details_json->>'assessmentWasCurrent')::boolean IS NOT DISTINCT FROM NEW.assessment_was_current)
 THEN RAISE EXCEPTION 'Proposal decision requires valid scope, current local admin/context, true freshness and atomic audit' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;$check$;
CREATE CONSTRAINT TRIGGER check_proposal_decision AFTER INSERT ON app.playbook_proposal_decisions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_playbook_proposal_decision();

""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $down$ BEGIN IF EXISTS(SELECT 1 FROM app.playbook_proposal_decisions) THEN RAISE EXCEPTION 'Cannot remove recorded playbook proposal decisions'; END IF; END;$down$;
DROP TRIGGER check_proposal_decision ON app.playbook_proposal_decisions;
DROP TRIGGER protect_proposal_decision ON app.playbook_proposal_decisions;
DROP TRIGGER truncate_proposal_decision ON app.playbook_proposal_decisions;
DROP FUNCTION app.check_playbook_proposal_decision();
""");
            migrationBuilder.DropTable(
                name: "playbook_proposal_decisions",
                schema: "app");
        }
    }
}
