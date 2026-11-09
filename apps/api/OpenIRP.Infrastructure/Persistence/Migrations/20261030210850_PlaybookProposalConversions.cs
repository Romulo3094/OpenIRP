using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PlaybookProposalConversions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_proposal_decision_values",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.AddColumn<string>(
                name: "content_hash",
                schema: "app",
                table: "playbook_proposal_decisions",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "target_playbook_id",
                schema: "app",
                table: "playbook_proposal_decisions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "target_version_id",
                schema: "app",
                table: "playbook_proposal_decisions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_decisions_target_playbook_id_target_versi",
                schema: "app",
                table: "playbook_proposal_decisions",
                columns: new[] { "target_playbook_id", "target_version_id" });

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_decisions_target_version_id",
                schema: "app",
                table: "playbook_proposal_decisions",
                column: "target_version_id",
                unique: true,
                filter: "target_version_id IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proposal_decision_values",
                schema: "app",
                table: "playbook_proposal_decisions",
                sql: "decision IN('REJECTED','CONVERTED') AND ((decision='REJECTED' AND target_playbook_id IS NULL AND target_version_id IS NULL AND content_hash IS NULL) OR(decision='CONVERTED' AND target_playbook_id IS NOT NULL AND target_version_id IS NOT NULL AND content_hash ~ '^[0-9a-f]{64}$' AND content_hash IS NOT NULL AND assessment_was_current)) AND incident_revision>0 AND risk_context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000");

            migrationBuilder.AddForeignKey(
                name: "fk_playbook_proposal_decisions_playbook_versions_target_playbo",
                schema: "app",
                table: "playbook_proposal_decisions",
                columns: new[] { "target_playbook_id", "target_version_id" },
                principalSchema: "app",
                principalTable: "playbook_versions",
                principalColumns: new[] { "playbook_id", "id" },
                onDelete: ReferentialAction.Restrict);
            migrationBuilder.Sql("""
CREATE FUNCTION app.compiled_playbook_proposal(p_assessment uuid) RETURNS jsonb LANGUAGE sql STABLE AS $compiled$
 SELECT jsonb_set(a.template_json::jsonb,'{steps}',coalesce((
 SELECT jsonb_agg(CASE WHEN n.guidance IS NULL THEN s.value ELSE jsonb_set(s.value,'{instructions}',to_jsonb((s.value->>'instructions')||E'\n\n[Propuesta de IA pendiente de revisión humana; no sustituye los controles del paso]\n'||n.guidance)) END ORDER BY s.ordinality)
 FROM jsonb_array_elements(a.template_json::jsonb->'steps') WITH ORDINALITY s(value,ordinality)
 LEFT JOIN LATERAL(SELECT note.value->>'guidance' AS guidance FROM jsonb_array_elements(a.notes_json::jsonb->'steps') note(value) WHERE note.value->>'stepCode'=s.value->>'code') n ON true),'[]'::jsonb))
 FROM app.playbook_proposal_assessments a WHERE a.id=p_assessment AND a.outcome='VALID';
$compiled$;
CREATE OR REPLACE FUNCTION app.check_playbook_proposal_decision() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE parent app.incidents; assessment app.playbook_proposal_assessments; token text; is_current boolean; target app.playbooks; ver app.playbook_versions; expected jsonb; born xid; version_born xid; decision_born xid;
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
  AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action=CASE WHEN NEW.decision='REJECTED' THEN 'ai.proposal.rejected' ELSE 'ai.proposal.converted' END AND a.outcome='SUCCESS'
  AND a.details_json->>'assessmentId'=NEW.assessment_id::text AND a.details_json->>'decision'=NEW.decision AND(a.details_json->>'assessmentWasCurrent')::boolean IS NOT DISTINCT FROM NEW.assessment_was_current)
 THEN RAISE EXCEPTION 'Proposal decision requires valid scope, current local admin/context, true freshness and atomic audit' USING ERRCODE='23514'; END IF;
 IF NEW.decision='CONVERTED' THEN
  SELECT xmin INTO decision_born FROM app.playbook_proposal_decisions WHERE id=NEW.id;
  SELECT * INTO target FROM app.playbooks WHERE id=NEW.target_playbook_id;
  SELECT * INTO ver FROM app.playbook_versions WHERE id=NEW.target_version_id AND playbook_id=NEW.target_playbook_id;
  SELECT xmin INTO born FROM app.playbooks WHERE id=NEW.target_playbook_id;
  SELECT xmin INTO version_born FROM app.playbook_versions WHERE id=NEW.target_version_id;
  expected:=app.compiled_playbook_proposal(NEW.assessment_id);
  IF NOT is_current OR target.id IS NULL OR ver.id IS NULL OR expected IS NULL
  OR target.organization_id IS DISTINCT FROM NEW.organization_id OR target.created_by_user_id<>NEW.actor_user_id
  OR target.revision<>1 OR target.current_published_version_id IS NOT NULL OR target.id=assessment.source_playbook_id
  OR target.source_version_id IS DISTINCT FROM assessment.source_version_id OR target.source_revision IS DISTINCT FROM assessment.source_revision OR target.clone_reason IS DISTINCT FROM NEW.reason
  OR ver.status<>'DRAFT' OR ver.version_number<>1 OR ver.published_at IS NOT NULL OR ver.review_request_id IS NOT NULL OR ver.submitted_by_user_id IS NOT NULL OR ver.source_version_id IS NOT NULL
  OR born IS DISTINCT FROM decision_born OR version_born IS DISTINCT FROM decision_born
  OR app.playbook_proposal_template(ver.id) IS DISTINCT FROM expected
  OR NEW.content_hash IS DISTINCT FROM encode(sha256(convert_to(expected::text,'UTF8')),'hex')
  OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.xmin=decision_born AND a.organization_id=NEW.organization_id AND a.actor_user_id=NEW.actor_user_id
   AND a.correlation_id=NEW.correlation_id AND a.resource_id=target.id AND a.resource_type='playbook' AND a.action='playbook.cloned' AND a.outcome='SUCCESS'
   AND a.details_json->>'versionId'=ver.id::text AND a.details_json->>'sourceVersionId'=assessment.source_version_id::text AND(a.details_json->>'sourceRevision')::bigint=assessment.source_revision)
  OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.xmin=decision_born AND a.organization_id=NEW.organization_id AND a.actor_user_id=NEW.actor_user_id
   AND a.correlation_id=NEW.correlation_id AND a.resource_id=NEW.id AND a.resource_type='playbook_proposal_decision' AND a.action='ai.proposal.converted' AND a.outcome='SUCCESS'
   AND a.details_json->>'targetPlaybookId'=target.id::text AND a.details_json->>'targetVersionId'=ver.id::text AND a.details_json->>'contentHash'=NEW.content_hash)
  THEN RAISE EXCEPTION 'Conversion requires an exact newly created private draft, immutable source controls/provenance, current context and atomic audits' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END;$check$;

""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $down$ BEGIN IF EXISTS(SELECT 1 FROM app.playbook_proposal_decisions WHERE decision='CONVERTED') THEN RAISE EXCEPTION 'Cannot remove recorded proposal conversions'; END IF; END;$down$;
CREATE OR REPLACE FUNCTION app.check_playbook_proposal_decision() RETURNS trigger LANGUAGE plpgsql AS $check$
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

DROP FUNCTION app.compiled_playbook_proposal(uuid);
""");
            migrationBuilder.DropForeignKey(
                name: "fk_playbook_proposal_decisions_playbook_versions_target_playbo",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.DropIndex(
                name: "ix_playbook_proposal_decisions_target_playbook_id_target_versi",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.DropIndex(
                name: "ix_playbook_proposal_decisions_target_version_id",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.DropCheckConstraint(
                name: "ck_proposal_decision_values",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.DropColumn(
                name: "content_hash",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.DropColumn(
                name: "target_playbook_id",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.DropColumn(
                name: "target_version_id",
                schema: "app",
                table: "playbook_proposal_decisions");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proposal_decision_values",
                schema: "app",
                table: "playbook_proposal_decisions",
                sql: "decision='REJECTED' AND incident_revision>0 AND risk_context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000");
        }
    }
}
