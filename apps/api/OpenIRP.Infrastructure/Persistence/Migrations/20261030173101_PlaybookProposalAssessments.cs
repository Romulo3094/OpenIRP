using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PlaybookProposalAssessments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "playbook_proposal_assessments",
                schema: "app",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    organization_id = table.Column<Guid>(type: "uuid", nullable: false),
                    incident_id = table.Column<Guid>(type: "uuid", nullable: false),
                    source_playbook_id = table.Column<Guid>(type: "uuid", nullable: false),
                    source_version_id = table.Column<Guid>(type: "uuid", nullable: false),
                    source_revision = table.Column<long>(type: "bigint", nullable: false),
                    template_json = table.Column<string>(type: "text", nullable: false),
                    template_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    envelope_json = table.Column<string>(type: "text", nullable: false),
                    incident_revision = table.Column<long>(type: "bigint", nullable: false),
                    context_token = table.Column<string>(type: "character varying(76)", maxLength: 76, nullable: false),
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
                    notes_json = table.Column<string>(type: "text", nullable: true),
                    actor_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    correlation_id = table.Column<Guid>(type: "uuid", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_playbook_proposal_assessments", x => x.id);
                    table.UniqueConstraint("ak_playbook_proposal_assessments_organization_id_incident_id_id", x => new { x.organization_id, x.incident_id, x.id });
                    table.CheckConstraint("ck_proposal_hashes", "jsonb_typeof(context_json::jsonb)='object' AND octet_length(context_json)<=16384 AND input_hash=encode(sha256(convert_to(context_json,'UTF8')),'hex') AND jsonb_typeof(template_json::jsonb)='object' AND octet_length(template_json)<=131072 AND template_hash=encode(sha256(convert_to(template_json,'UTF8')),'hex') AND jsonb_typeof(envelope_json::jsonb)='object' AND octet_length(envelope_json)<=2048 AND context_token='proposal-v1:'||encode(sha256(convert_to(envelope_json,'UTF8')),'hex')");
                    table.CheckConstraint("ck_proposal_outcome", "(outcome='VALID' AND error_code IS NULL AND notes_json IS NOT NULL AND jsonb_typeof(notes_json::jsonb)='object' AND octet_length(notes_json)<=16384 AND model='qwen3:4b-instruct' AND model_digest IS NOT NULL) OR(outcome IN('INVALID','UNAVAILABLE','STALE') AND error_code IS NOT NULL AND notes_json IS NULL)");
                    table.CheckConstraint("ck_proposal_values", "schema_version='openirp-playbook-proposal-notes-v1' AND prompt_version='openirp-propose-playbook-notes-v1' AND incident_revision>0 AND source_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^proposal-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND template_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$') AND model IN('qwen3:4b-instruct','unconfigured') AND length(btrim(reason)) BETWEEN 1 AND 2000 AND (error_code IS NULL OR error_code IN('ai_disabled','ai_invalid_configuration','ai_busy','ai_unavailable','ai_invalid_transport','ai_local_model_missing','ai_invalid_output','ai_timeout','ai_invalid_provider_reply','ai_context_too_large','ai_invalid_context','ai_reasoning_output_rejected','ai_context_changed'))");
                    table.ForeignKey(
                        name: "fk_playbook_proposal_assessments_asp_net_users_actor_user_id",
                        column: x => x.actor_user_id,
                        principalSchema: "auth",
                        principalTable: "asp_net_users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_playbook_proposal_assessments_incidents_organization_id_inc",
                        columns: x => new { x.organization_id, x.incident_id },
                        principalSchema: "app",
                        principalTable: "incidents",
                        principalColumns: new[] { "organization_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_playbook_proposal_assessments_playbook_versions_source_play",
                        columns: x => new { x.source_playbook_id, x.source_version_id },
                        principalSchema: "app",
                        principalTable: "playbook_versions",
                        principalColumns: new[] { "playbook_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_assessments_actor_user_id",
                schema: "app",
                table: "playbook_proposal_assessments",
                column: "actor_user_id");

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_assessments_organization_id_incident_id_o",
                schema: "app",
                table: "playbook_proposal_assessments",
                columns: new[] { "organization_id", "incident_id", "occurred_at", "id" });

            migrationBuilder.CreateIndex(
                name: "ix_playbook_proposal_assessments_source_playbook_id_source_ver",
                schema: "app",
                table: "playbook_proposal_assessments",
                columns: new[] { "source_playbook_id", "source_version_id" });
            migrationBuilder.Sql("""
CREATE FUNCTION app.proposal_json_unique(value json) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $fn$
DECLARE child json;
BEGIN
 IF json_typeof(value)='object' THEN
  IF(SELECT count(*)<>count(DISTINCT key) FROM json_each(value)) THEN RETURN false; END IF;
  FOR child IN SELECT v.value FROM json_each(value) v LOOP IF NOT app.proposal_json_unique(child) THEN RETURN false; END IF; END LOOP;
 ELSIF json_typeof(value)='array' THEN
  FOR child IN SELECT json_array_elements(value) LOOP IF NOT app.proposal_json_unique(child) THEN RETURN false; END IF; END LOOP;
 END IF;RETURN true;
END;$fn$;
CREATE FUNCTION app.playbook_proposal_template(p_version uuid) RETURNS jsonb LANGUAGE sql STABLE AS $fn$
 SELECT jsonb_build_object('title',v.title,'categoryId',v.category_id,'objective',v.objective,'instructions',v.instructions,
 'steps',coalesce((SELECT jsonb_agg(jsonb_build_object('code',s.code,'position',s.position,'phase',s.phase,'instructions',s.instructions,'isRequired',s.is_required,'requiresApproval',s.requires_approval,'requiresEvidence',s.requires_evidence) ORDER BY s.position) FROM app.playbook_steps s WHERE s.version_id=v.id),'[]'::jsonb),
 'dependencies',coalesce((SELECT jsonb_agg(jsonb_build_object('predecessorCode',p.code,'successorCode',s.code) ORDER BY p.code COLLATE "C",s.code COLLATE "C") FROM app.playbook_step_dependencies d JOIN app.playbook_steps p ON p.id=d.predecessor_id JOIN app.playbook_steps s ON s.id=d.successor_id WHERE d.version_id=v.id),'[]'::jsonb),
 'requirements',coalesce((SELECT jsonb_agg(jsonb_build_object('capabilityId',r.capability_id,'stepCode',s.code,'level',CASE r.level WHEN 'REQUIRED' THEN 0 ELSE 1 END) ORDER BY s.code COLLATE "C" NULLS FIRST,r.capability_id) FROM app.playbook_capability_requirements r LEFT JOIN app.playbook_steps s ON s.id=r.step_id WHERE r.version_id=v.id),'[]'::jsonb))
 FROM app.playbook_versions v WHERE v.id=p_version;
$fn$;
CREATE FUNCTION app.playbook_proposal_input(p_org uuid,p_incident uuid,p_version uuid,p_revision bigint) RETURNS jsonb LANGUAGE sql STABLE AS $fn$
 SELECT jsonb_build_object('schemaVersion','openirp-playbook-proposal-notes-v1',
 'incident',jsonb_build_object('category',c.code,'status',e.status,'severity',e.severity,'maximumSeverity',e.maximum_severity_reached,'confidentiality',e.confidentiality_impact,'integrity',e.integrity_impact,'availability',e.availability_impact,'scope',e.scope,'operationalImpact',e.operational_impact,'criticality',e.assessed_criticality),
 'steps',t.body->'steps','dependencies',t.body->'dependencies',
 'requirements',coalesce((SELECT jsonb_agg(jsonb_build_object('code',k.code,'stepCode',s.code,'level',r.level) ORDER BY s.code COLLATE "C" NULLS FIRST,k.code COLLATE "C") FROM app.playbook_capability_requirements r JOIN app.capability_catalog k ON k.id=r.capability_id LEFT JOIN app.playbook_steps s ON s.id=r.step_id WHERE r.version_id=p_version),'[]'::jsonb))
 FROM app.incident_events e JOIN app.incident_categories c ON c.id=e.category_id CROSS JOIN LATERAL(SELECT app.playbook_proposal_template(p_version) AS body)t
 WHERE e.organization_id=p_org AND e.incident_id=p_incident AND e.revision=p_revision AND t.body IS NOT NULL;
$fn$;
CREATE FUNCTION app.proposal_assessment_current(p_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $fn$
 SELECT coalesce((SELECT a.outcome='VALID' AND a.incident_revision=i.revision AND a.source_revision=p.revision
 AND p.current_published_version_id=v.id AND v.status='PUBLISHED' AND v.published_at IS NOT NULL AND (p.organization_id IS NULL OR p.organization_id=a.organization_id)
 AND v.category_id=i.category_id AND c.is_active AND app.effective_security_hold(v.id,NULL) IS NULL
 AND NOT EXISTS(SELECT 1 FROM app.playbook_capability_requirements r JOIN app.capability_catalog k ON k.id=r.capability_id WHERE r.version_id=v.id AND NOT k.is_active)
 AND a.envelope_json::jsonb->>'risk'=app.closure_risk_context(a.organization_id,a.incident_id)
 AND a.context_json::jsonb=app.playbook_proposal_input(a.organization_id,a.incident_id,a.source_version_id,i.revision)
 AND a.template_json::jsonb=app.playbook_proposal_template(v.id)
 FROM app.playbook_proposal_assessments a JOIN app.incidents i ON i.organization_id=a.organization_id AND i.id=a.incident_id
 JOIN app.playbooks p ON p.id=a.source_playbook_id JOIN app.playbook_versions v ON v.id=a.source_version_id AND v.playbook_id=p.id
 JOIN app.incident_categories c ON c.id=i.category_id WHERE a.id=p_id),false);
$fn$;
CREATE FUNCTION app.protect_playbook_proposal_history() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Playbook proposal history is append-only' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(1869636978,26);RETURN NEW;
END;$fn$;
CREATE TRIGGER protect_proposal_assessment BEFORE INSERT OR UPDATE OR DELETE ON app.playbook_proposal_assessments FOR EACH ROW EXECUTE FUNCTION app.protect_playbook_proposal_history();
CREATE TRIGGER truncate_proposal_assessment BEFORE TRUNCATE ON app.playbook_proposal_assessments FOR EACH STATEMENT EXECUTE FUNCTION app.protect_playbook_proposal_history();
CREATE FUNCTION app.check_playbook_proposal_assessment() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE parent app.incidents; source app.playbooks; env jsonb; result jsonb; note json; item jsonb; txt text;
BEGIN
 SELECT * INTO parent FROM app.incidents WHERE organization_id=NEW.organization_id AND id=NEW.incident_id;
 SELECT * INTO source FROM app.playbooks WHERE id=NEW.source_playbook_id;
 env:=NEW.envelope_json::jsonb;
 IF parent.id IS NULL OR source.id IS NULL OR( source.organization_id IS NOT NULL AND source.organization_id<>NEW.organization_id)
 OR NEW.incident_revision>parent.revision OR NEW.source_revision>source.revision OR NEW.reason !~ '[^[:space:]]'
 OR NEW.parameters_json::jsonb<>'{"temperature":0,"num_predict":384,"num_ctx":4096,"stream":false,"think":false}'::jsonb
 OR NEW.context_json::jsonb IS DISTINCT FROM app.playbook_proposal_input(NEW.organization_id,NEW.incident_id,NEW.source_version_id,NEW.incident_revision)
 OR NEW.template_json::jsonb IS DISTINCT FROM app.playbook_proposal_template(NEW.source_version_id)
 OR NOT app.proposal_json_unique(NEW.context_json::json) OR NOT app.proposal_json_unique(NEW.template_json::json) OR NOT app.proposal_json_unique(NEW.envelope_json::json)
 OR coalesce(env->>'risk','') !~ '^risk-v1:[0-9a-f]{64}$'
 OR env IS DISTINCT FROM jsonb_build_object('org',NEW.organization_id,'incident',NEW.incident_id,'revision',NEW.incident_revision,'playbook',NEW.source_playbook_id,'version',NEW.source_version_id,'sourceRevision',NEW.source_revision,'templateHash',NEW.template_hash,'inputHash',NEW.input_hash,'risk',env->>'risk')
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.status='ACTIVE' AND m.role='ORG_ADMIN' AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp()))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.resource_id=NEW.id AND a.resource_type='playbook_proposal_assessment' AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action='ai.proposal.evaluated' AND a.outcome='SUCCESS' AND a.details_json->>'kind'='PROPOSE_PLAYBOOK' AND a.details_json->>'outcome'=NEW.outcome AND a.details_json->>'sourcePlaybookId'=NEW.source_playbook_id::text AND a.details_json->>'sourceVersionId'=NEW.source_version_id::text)
 THEN RAISE EXCEPTION 'Proposal assessment requires exact source/input, eligible local actor, scope and atomic audit' USING ERRCODE='23514'; END IF;
 IF NEW.outcome='VALID' THEN
  IF NOT app.proposal_assessment_current(NEW.id) THEN RAISE EXCEPTION 'Valid proposal requires current exact context' USING ERRCODE='23514'; END IF;
  result:=NEW.notes_json::jsonb;
  IF NOT app.proposal_json_unique(NEW.notes_json::json) OR (SELECT count(*) FROM jsonb_object_keys(result))<>3 OR NOT ARRAY(SELECT jsonb_object_keys(result))<@ARRAY['steps','cautions','assumptions']::text[]
  OR jsonb_typeof(result->'steps') IS DISTINCT FROM 'array' OR jsonb_typeof(result->'cautions') IS DISTINCT FROM 'array' OR jsonb_typeof(result->'assumptions') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'Invalid proposal notes structure' USING ERRCODE='23514'; END IF;
  IF jsonb_array_length(result->'steps') NOT BETWEEN 1 AND 100 OR jsonb_array_length(result->'cautions')>8 OR jsonb_array_length(result->'assumptions')>8
  OR (SELECT count(*)<>count(DISTINCT value->>'stepCode') FROM jsonb_array_elements(result->'steps')) THEN RAISE EXCEPTION 'Invalid proposal notes cardinality' USING ERRCODE='23514'; END IF;
  FOR note IN SELECT json_array_elements(NEW.notes_json::json->'steps') LOOP
   IF json_typeof(note)<>'object' THEN RAISE EXCEPTION 'Invalid proposal step' USING ERRCODE='23514'; END IF;
   item:=note::jsonb;
   IF(SELECT count(*) FROM jsonb_object_keys(item))<>2 OR NOT ARRAY(SELECT jsonb_object_keys(item))<@ARRAY['stepCode','guidance']::text[]
   OR jsonb_typeof(item->'stepCode') IS DISTINCT FROM 'string' OR jsonb_typeof(item->'guidance') IS DISTINCT FROM 'string'
   OR NOT EXISTS(SELECT 1 FROM app.playbook_steps s WHERE s.version_id=NEW.source_version_id AND s.code=item->>'stepCode')
   THEN RAISE EXCEPTION 'Proposal cannot replace steps or controls' USING ERRCODE='23514'; END IF;
   txt:=item->>'guidance';IF length(txt) NOT BETWEEN 1 AND 1500 OR txt !~ '[^[:space:]]' OR txt ~ '[<>]' OR translate(txt,E'\r\n\t','') ~ '[[:cntrl:]]' OR position('/no_think' in lower(txt))>0
   THEN RAISE EXCEPTION 'Invalid proposal guidance' USING ERRCODE='23514'; END IF;
  END LOOP;
  FOR item IN SELECT jsonb_array_elements(result->'cautions') UNION ALL SELECT jsonb_array_elements(result->'assumptions') LOOP
   txt:=item#>>'{}';IF jsonb_typeof(item)<>'string' OR length(txt) NOT BETWEEN 1 AND 500 OR txt !~ '[^[:space:]]' OR txt ~ '[<>]' OR translate(txt,E'\r\n\t','') ~ '[[:cntrl:]]' OR position('/no_think' in lower(txt))>0
   THEN RAISE EXCEPTION 'Invalid proposal annotation' USING ERRCODE='23514'; END IF;
  END LOOP;
 END IF;RETURN NEW;
END;$fn$;
CREATE CONSTRAINT TRIGGER check_proposal_assessment AFTER INSERT ON app.playbook_proposal_assessments DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.check_playbook_proposal_assessment();

""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $down$ BEGIN IF EXISTS(SELECT 1 FROM app.playbook_proposal_assessments) THEN RAISE EXCEPTION 'Cannot remove recorded playbook proposal assessments'; END IF; END;$down$;
DROP TRIGGER check_proposal_assessment ON app.playbook_proposal_assessments;
DROP TRIGGER protect_proposal_assessment ON app.playbook_proposal_assessments;
DROP TRIGGER truncate_proposal_assessment ON app.playbook_proposal_assessments;
DROP FUNCTION app.check_playbook_proposal_assessment();
DROP FUNCTION app.protect_playbook_proposal_history();
DROP FUNCTION app.proposal_assessment_current(uuid);
DROP FUNCTION app.playbook_proposal_input(uuid,uuid,uuid,bigint);
DROP FUNCTION app.playbook_proposal_template(uuid);
DROP FUNCTION app.proposal_json_unique(json);
""");
            migrationBuilder.DropTable(
                name: "playbook_proposal_assessments",
                schema: "app");
        }
    }
}
