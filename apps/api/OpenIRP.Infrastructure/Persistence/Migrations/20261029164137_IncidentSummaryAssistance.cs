using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class IncidentSummaryAssistance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "incident_summary_assessments",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_revision = table.Column<long>(type: "bigint", nullable: false),
                    context_token = table.Column<string>(type: "character varying(72)", maxLength: 72, nullable: false),
                    context_json = table.Column<string>(type: "text", nullable: false),
                    input_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    schema_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    prompt_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    model = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    model_digest = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    parameters_json = table.Column<string>(type: "text", nullable: false),
                    reason = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    duration_ms = table.Column<long>(type: "bigint", nullable: false),
                    outcome = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    error_code = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    summary_json = table.Column<string>(type: "text", nullable: true),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    correlation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_incident_summary_assessments", x => x.id);
                    table.UniqueConstraint("ak_incident_summary_assessments_organization_id_incident_id_id", x => new { x.organization_id, x.incident_id, x.id });
                    table.CheckConstraint("ck_summary_context", "jsonb_typeof(context_json::jsonb)='object' AND octet_length(context_json)<=16384 AND input_hash=encode(sha256(convert_to(context_json,'UTF8')),'hex')");
                    table.CheckConstraint("ck_summary_outcome", "(outcome='VALID' AND error_code IS NULL AND summary_json IS NOT NULL AND jsonb_typeof(summary_json::jsonb)='object' AND octet_length(summary_json)<=16384 AND model='qwen3:4b-instruct' AND model_digest IS NOT NULL) OR (outcome IN ('INVALID','UNAVAILABLE','STALE') AND error_code IS NOT NULL AND summary_json IS NULL)");
                    table.CheckConstraint("ck_summary_values", "schema_version='openirp-incident-summary-v1' AND prompt_version='openirp-summarize-incident-v1' AND incident_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$') AND model IN ('qwen3:4b-instruct','unconfigured') AND length(btrim(reason)) BETWEEN 1 AND 2000");
                    table.ForeignKey(
                        name: "fk_incident_summary_assessments_asp_net_users_actor_user_id",
                        column: x => x.actor_user_id,
                        principalSchema: "auth",
                        principalTable: "asp_net_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_incident_summary_assessments_incidents_organization_id_inci",
                        columns: x => new { x.organization_id, x.incident_id },
                        principalSchema: "app",
                        principalTable: "incidents",
                        principalColumns: new[] { "organization_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "incident_summary_reviews",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_id = table.Column<Guid>(type: "uuid", nullable: false),
                    assessment_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_revision = table.Column<long>(type: "bigint", nullable: false),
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
                    table.PrimaryKey("pk_incident_summary_reviews", x => x.id);
                    table.CheckConstraint("ck_summary_review_values", "decision IN ('ACCEPTED','REJECTED') AND incident_revision>0 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND length(btrim(reason)) BETWEEN 1 AND 2000 AND (decision<>'ACCEPTED' OR assessment_was_current)");
                    table.ForeignKey(
                        name: "fk_incident_summary_reviews_asp_net_users_actor_user_id",
                        column: x => x.actor_user_id,
                        principalSchema: "auth",
                        principalTable: "asp_net_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_incident_summary_reviews_incident_summary_assessments_organ",
                        columns: x => new { x.organization_id, x.incident_id, x.assessment_id },
                        principalSchema: "app",
                        principalTable: "incident_summary_assessments",
                        principalColumns: new[] { "organization_id", "incident_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_incident_summary_assessments_actor_user_id",
                schema: "app",
                table: "incident_summary_assessments",
                column: "actor_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_incident_summary_assessments_organization_id_incident_id_oc",
                schema: "app",
                table: "incident_summary_assessments",
                columns: new[] { "organization_id", "incident_id", "occurred_at", "id" });

            migrationBuilder.CreateIndex(
                name: "ix_incident_summary_reviews_actor_user_id",
                schema: "app",
                table: "incident_summary_reviews",
                column: "actor_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_incident_summary_reviews_assessment_id",
                schema: "app",
                table: "incident_summary_reviews",
                column: "assessment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_incident_summary_reviews_organization_id_incident_id_assess",
                schema: "app",
                table: "incident_summary_reviews",
                columns: new[] { "organization_id", "incident_id", "assessment_id" });
            migrationBuilder.Sql("""

CREATE FUNCTION app.incident_summary_input(p_org uuid,p_incident uuid) RETURNS jsonb LANGUAGE sql STABLE AS $input$
 SELECT jsonb_build_object('schemaVersion','openirp-incident-summary-v1','category',c.code,'status',i.status,
 'severity',i.severity,'maximumSeverity',i.maximum_severity_reached,'confidentiality',i.confidentiality_impact,'integrity',i.integrity_impact,'availability',i.availability_impact,
 'scope',i.scope,'operationalImpact',i.operational_impact,'criticality',i.assessed_criticality,
 'executions',(SELECT jsonb_build_object('total',count(*),'active',count(*) FILTER(WHERE e.status='IN_PROGRESS'),'completed',count(*) FILTER(WHERE e.status='COMPLETED'),'cancelled',count(*) FILTER(WHERE e.status='CANCELLED')) FROM app.playbook_executions e WHERE e.organization_id=i.organization_id AND e.incident_id=i.id),
 'tasks',(SELECT jsonb_build_object('total',count(*),'pending',count(*) FILTER(WHERE t.status='PENDING'),'blocked',count(*) FILTER(WHERE t.status='BLOCKED'),'inProgress',count(*) FILTER(WHERE t.status='IN_PROGRESS'),'completed',count(*) FILTER(WHERE t.status='COMPLETED'),'skipped',count(*) FILTER(WHERE t.status='SKIPPED')) FROM app.execution_tasks t WHERE t.organization_id=i.organization_id AND t.incident_id=i.id))
 FROM app.incidents i JOIN app.incident_categories c ON c.id=i.category_id WHERE i.organization_id=p_org AND i.id=p_incident;
$input$;
CREATE FUNCTION app.protect_incident_summary_history() RETURNS trigger LANGUAGE plpgsql AS $guard$
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Incident summary history is append-only' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(1869636978,26); RETURN NEW;
END;$guard$;
CREATE TRIGGER protect_summary_assessment BEFORE INSERT OR UPDATE OR DELETE ON app.incident_summary_assessments FOR EACH ROW EXECUTE FUNCTION app.protect_incident_summary_history();
CREATE TRIGGER truncate_summary_assessment BEFORE TRUNCATE ON app.incident_summary_assessments FOR EACH STATEMENT EXECUTE FUNCTION app.protect_incident_summary_history();
CREATE TRIGGER protect_summary_review BEFORE INSERT OR UPDATE OR DELETE ON app.incident_summary_reviews FOR EACH ROW EXECUTE FUNCTION app.protect_incident_summary_history();
CREATE TRIGGER truncate_summary_review BEFORE TRUNCATE ON app.incident_summary_reviews FOR EACH STATEMENT EXECUTE FUNCTION app.protect_incident_summary_history();
CREATE FUNCTION app.check_incident_summary_assessment() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE parent app.incidents; input jsonb; result jsonb; value jsonb; text_value text;
BEGIN
 SELECT * INTO parent FROM app.incidents WHERE organization_id=NEW.organization_id AND id=NEW.incident_id;
 input:=NEW.context_json::jsonb;
 IF parent.id IS NULL OR NEW.incident_revision>parent.revision OR NEW.reason !~ '[^[:space:]]'
 OR NEW.parameters_json::jsonb<>'{"temperature":0,"num_predict":384,"num_ctx":4096,"stream":false,"think":false}'::jsonb
 OR (SELECT count(*) FROM jsonb_object_keys(input))<>13 OR NOT ARRAY(SELECT jsonb_object_keys(input))<@ARRAY['schemaVersion','category','status','severity','maximumSeverity','confidentiality','integrity','availability','scope','operationalImpact','criticality','executions','tasks']::text[]
 OR input->>'schemaVersion' IS DISTINCT FROM NEW.schema_version
 OR jsonb_typeof(input->'executions') IS DISTINCT FROM 'object' OR jsonb_typeof(input->'tasks') IS DISTINCT FROM 'object'
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id
   WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.status='ACTIVE' AND m.role IN('ORG_ADMIN','ANALYST') AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp()) AND(m.role='ORG_ADMIN' OR m.id=parent.assigned_membership_id))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.resource_id=NEW.id AND a.resource_type='incident_summary_assessment' AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action='ai.summary.evaluated' AND a.outcome='SUCCESS' AND a.details_json->>'kind'='SUMMARIZE_INCIDENT' AND a.details_json->>'outcome'=NEW.outcome)
 THEN RAISE EXCEPTION 'Summary requires minimal context, current actor, scope and atomic audit' USING ERRCODE='23514'; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(input->'executions'))<>4 OR NOT ARRAY(SELECT jsonb_object_keys(input->'executions'))<@ARRAY['total','active','completed','cancelled']::text[]
 OR (SELECT count(*) FROM jsonb_object_keys(input->'tasks'))<>6 OR NOT ARRAY(SELECT jsonb_object_keys(input->'tasks'))<@ARRAY['total','pending','blocked','inProgress','completed','skipped']::text[]
 THEN RAISE EXCEPTION 'Summary context must contain only aggregate counters' USING ERRCODE='23514'; END IF;
 IF NEW.outcome='VALID' THEN
  IF NEW.incident_revision<>parent.revision OR NEW.context_token IS DISTINCT FROM app.closure_risk_context(NEW.organization_id,NEW.incident_id) OR input IS DISTINCT FROM app.incident_summary_input(NEW.organization_id,NEW.incident_id)
  THEN RAISE EXCEPTION 'Valid summary requires exact current structured context' USING ERRCODE='23514'; END IF;
  result:=NEW.summary_json::jsonb;
  IF (SELECT count(*) FROM jsonb_object_keys(result))<>3 OR NOT ARRAY(SELECT jsonb_object_keys(result))<@ARRAY['overview','cautions','unknowns']::text[]
  OR jsonb_typeof(result->'overview') IS DISTINCT FROM 'string' OR length(btrim(result->>'overview')) NOT BETWEEN 1 AND 3000
  OR jsonb_typeof(result->'cautions') IS DISTINCT FROM 'array' OR jsonb_typeof(result->'unknowns') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'Invalid structured summary' USING ERRCODE='23514'; END IF;
  IF jsonb_array_length(result->'cautions')>8 OR jsonb_array_length(result->'unknowns')>8 OR result->>'overview' ~ '[<>]' OR translate(result->>'overview',E'\r\n\t','') ~ '[[:cntrl:]]'
  THEN RAISE EXCEPTION 'Unsafe or oversized summary' USING ERRCODE='23514'; END IF;
  FOR value IN SELECT jsonb_array_elements(result->'cautions') UNION ALL SELECT jsonb_array_elements(result->'unknowns') LOOP
   text_value:=value#>>'{}';
   IF jsonb_typeof(value)<>'string' OR length(btrim(text_value)) NOT BETWEEN 1 AND 500 OR text_value ~ '[<>]' OR translate(text_value,E'\r\n\t','') ~ '[[:cntrl:]]'
   THEN RAISE EXCEPTION 'Invalid summary text item' USING ERRCODE='23514'; END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END;$check$;
CREATE CONSTRAINT TRIGGER check_summary_assessment AFTER INSERT ON app.incident_summary_assessments DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_incident_summary_assessment();
CREATE FUNCTION app.check_incident_summary_review() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE parent app.incidents; assessment app.incident_summary_assessments; token text; is_current boolean;
BEGIN
 SELECT * INTO parent FROM app.incidents WHERE organization_id=NEW.organization_id AND id=NEW.incident_id;
 SELECT * INTO assessment FROM app.incident_summary_assessments WHERE organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND id=NEW.assessment_id;
 token:=app.closure_risk_context(NEW.organization_id,NEW.incident_id);
 is_current:=coalesce(assessment.outcome='VALID' AND assessment.incident_revision=parent.revision AND assessment.context_token=token AND assessment.context_json::jsonb=app.incident_summary_input(NEW.organization_id,NEW.incident_id),false);
 IF parent.id IS NULL OR assessment.id IS NULL OR assessment.outcome<>'VALID' OR NEW.incident_revision<>parent.revision OR NEW.context_token IS DISTINCT FROM token OR NEW.reason !~ '[^[:space:]]'
 OR NEW.assessment_was_current IS DISTINCT FROM is_current OR(NEW.decision='ACCEPTED' AND NOT is_current)
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id
   WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.status='ACTIVE' AND m.role IN('ORG_ADMIN','ANALYST') AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp()) AND(m.role='ORG_ADMIN' OR m.id=parent.assigned_membership_id))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.resource_id=NEW.id AND a.resource_type='incident_summary_review' AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action='ai.summary.reviewed' AND a.outcome='SUCCESS' AND a.details_json->>'assessmentId'=NEW.assessment_id::text AND a.details_json->>'decision'=NEW.decision AND (a.details_json->>'assessmentWasCurrent')::boolean=NEW.assessment_was_current)
 THEN RAISE EXCEPTION 'Summary review requires valid scope, actor, current decision context and atomic audit' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;$check$;
CREATE CONSTRAINT TRIGGER check_summary_review AFTER INSERT ON app.incident_summary_reviews DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_incident_summary_review();
""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $down$ BEGIN IF EXISTS(SELECT 1 FROM app.incident_summary_assessments) OR EXISTS(SELECT 1 FROM app.incident_summary_reviews) THEN RAISE EXCEPTION 'Cannot remove recorded incident summaries'; END IF; END;$down$;
DROP TRIGGER check_summary_review ON app.incident_summary_reviews;
DROP TRIGGER protect_summary_review ON app.incident_summary_reviews;
DROP TRIGGER truncate_summary_review ON app.incident_summary_reviews;
DROP TRIGGER check_summary_assessment ON app.incident_summary_assessments;
DROP TRIGGER protect_summary_assessment ON app.incident_summary_assessments;
DROP TRIGGER truncate_summary_assessment ON app.incident_summary_assessments;
DROP FUNCTION app.check_incident_summary_review();
DROP FUNCTION app.check_incident_summary_assessment();
DROP FUNCTION app.protect_incident_summary_history();
DROP FUNCTION app.incident_summary_input(uuid,uuid);
""");
            migrationBuilder.DropTable(
                name: "incident_summary_reviews",
                schema: "app");

            migrationBuilder.DropTable(
                name: "incident_summary_assessments",
                schema: "app");
        }
    }
}
