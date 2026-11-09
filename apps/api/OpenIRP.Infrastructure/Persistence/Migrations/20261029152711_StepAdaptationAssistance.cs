using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class StepAdaptationAssistance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_assistance_values",
                schema: "app",
                table: "assistance_assessments");

            migrationBuilder.AddCheckConstraint(
                name: "ck_assistance_values",
                schema: "app",
                table: "assistance_assessments",
                sql: "((kind='EXPLAIN_STEP' AND prompt_version='openirp-explain-step-v1') OR (kind='ADAPT_STEP' AND prompt_version='openirp-adapt-step-v1')) AND schema_version='openirp-assistance-v1' AND incident_revision>0 AND execution_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$')");
            migrationBuilder.Sql("""
CREATE OR REPLACE FUNCTION app.check_assistance_assessment() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE parent app.incidents; run app.playbook_executions; task app.execution_tasks; step app.playbook_steps; input jsonb; recommendation jsonb;
BEGIN
 SELECT * INTO parent FROM app.incidents WHERE organization_id=NEW.organization_id AND id=NEW.incident_id;
 SELECT * INTO run FROM app.playbook_executions WHERE organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND id=NEW.execution_id AND version_id=NEW.version_id;
 SELECT * INTO task FROM app.execution_tasks WHERE organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND execution_id=NEW.execution_id AND version_id=NEW.version_id AND id=NEW.task_id;
 SELECT * INTO step FROM app.playbook_steps WHERE id=task.step_id AND version_id=NEW.version_id;
 input:=NEW.context_json::jsonb;
 IF parent.id IS NULL OR run.id IS NULL OR task.id IS NULL OR step.id IS NULL OR NEW.incident_revision>parent.revision OR NEW.execution_revision>run.revision
 OR btrim(NEW.reason)='' OR NEW.parameters_json::jsonb<>'{"temperature":0,"num_predict":384,"num_ctx":4096,"stream":false,"think":false}'::jsonb
 OR NEW.model NOT IN('qwen3:4b-instruct','unconfigured')
 OR (SELECT count(*) FROM jsonb_object_keys(input))<>19
 OR NOT ARRAY(SELECT jsonb_object_keys(input))<@ARRAY['schemaVersion','category','severity','maximumSeverity','confidentiality','integrity','availability','scope','operationalImpact','criticality','stepCode','phase','instructions','taskStatus','isRequired','requiresApproval','requiresEvidence','capabilities','predecessors']::text[]
 OR input->>'schemaVersion' IS DISTINCT FROM NEW.schema_version OR input->>'stepCode' IS DISTINCT FROM step.code OR input->>'instructions' IS DISTINCT FROM step.instructions
 OR (input->>'isRequired')::boolean IS DISTINCT FROM step.is_required OR (input->>'requiresApproval')::boolean IS DISTINCT FROM step.requires_approval OR (input->>'requiresEvidence')::boolean IS DISTINCT FROM step.requires_evidence
 OR NOT EXISTS(SELECT 1 FROM app.playbooks p WHERE p.id=run.playbook_id AND(p.organization_id IS NULL OR p.organization_id=NEW.organization_id))
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id
 WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.status='ACTIVE' AND m.role IN('ORG_ADMIN','ANALYST') AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp())
 AND(m.role='ORG_ADMIN' OR m.id=parent.assigned_membership_id OR m.id=task.assigned_membership_id))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.resource_id=NEW.id AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action='ai.assistance.evaluated' AND a.outcome='SUCCESS' AND a.details_json->>'outcome'=NEW.outcome AND a.details_json->>'kind'=NEW.kind)
 THEN RAISE EXCEPTION 'Invalid AI context, scope, actor or atomic audit' USING ERRCODE='23514'; END IF;
 IF NEW.outcome='VALID' THEN
 recommendation:=NEW.recommendation_json::jsonb;
 IF parent.status<>'IN_RESPONSE' OR run.status<>'IN_PROGRESS' OR task.status NOT IN('PENDING','BLOCKED','IN_PROGRESS')
 OR NEW.incident_revision<>parent.revision OR NEW.execution_revision<>run.revision OR NEW.context_token IS DISTINCT FROM app.closure_risk_context(NEW.organization_id,NEW.incident_id)
 OR NOT app.execution_version_usable(run.id) OR NEW.model_digest IS NULL OR NEW.model='unconfigured'
 OR (SELECT count(*) FROM jsonb_object_keys(recommendation))<>4 OR NOT ARRAY(SELECT jsonb_object_keys(recommendation))<@ARRAY['stepCode','guidance','cautions','assumptions']::text[]
 OR recommendation->>'stepCode' IS DISTINCT FROM step.code OR jsonb_typeof(recommendation->'guidance')<>'string' OR length(btrim(recommendation->>'guidance')) NOT BETWEEN 1 AND 4000
 OR jsonb_typeof(recommendation->'cautions')<>'array' OR jsonb_typeof(recommendation->'assumptions')<>'array'
 THEN RAISE EXCEPTION 'AI recommendation requires current valid context' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END;$check$;
CREATE OR REPLACE FUNCTION app.check_assistance_review() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE assessment app.assistance_assessments; parent app.incidents; run app.playbook_executions; task app.execution_tasks; token text; is_current boolean;
BEGIN
 SELECT * INTO assessment FROM app.assistance_assessments WHERE id=NEW.assessment_id AND organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND execution_id=NEW.execution_id AND task_id=NEW.task_id;
 SELECT * INTO parent FROM app.incidents WHERE id=NEW.incident_id AND organization_id=NEW.organization_id;
 SELECT * INTO run FROM app.playbook_executions WHERE id=NEW.execution_id AND organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND version_id=assessment.version_id;
 SELECT * INTO task FROM app.execution_tasks WHERE id=NEW.task_id AND organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND execution_id=NEW.execution_id AND version_id=assessment.version_id;
 token:=app.closure_risk_context(NEW.organization_id,NEW.incident_id);
 is_current:=coalesce(assessment.outcome='VALID' AND parent.status='IN_RESPONSE' AND run.status='IN_PROGRESS' AND task.status IN('PENDING','BLOCKED','IN_PROGRESS')
   AND assessment.incident_revision=parent.revision AND assessment.execution_revision=run.revision AND assessment.context_token=token
   AND ((assessment.kind='EXPLAIN_STEP' AND assessment.prompt_version='openirp-explain-step-v1') OR (assessment.kind='ADAPT_STEP' AND assessment.prompt_version='openirp-adapt-step-v1')) AND assessment.schema_version='openirp-assistance-v1' AND app.execution_version_usable(run.id),false);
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
""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $down$ BEGIN IF EXISTS(SELECT 1 FROM app.assistance_assessments WHERE kind='ADAPT_STEP') THEN RAISE EXCEPTION 'Cannot remove recorded step adaptations'; END IF; END;$down$;
CREATE OR REPLACE FUNCTION app.check_assistance_assessment() RETURNS trigger LANGUAGE plpgsql AS $check$
DECLARE parent app.incidents; run app.playbook_executions; task app.execution_tasks; step app.playbook_steps; input jsonb; recommendation jsonb;
BEGIN
 SELECT * INTO parent FROM app.incidents WHERE organization_id=NEW.organization_id AND id=NEW.incident_id;
 SELECT * INTO run FROM app.playbook_executions WHERE organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND id=NEW.execution_id AND version_id=NEW.version_id;
 SELECT * INTO task FROM app.execution_tasks WHERE organization_id=NEW.organization_id AND incident_id=NEW.incident_id AND execution_id=NEW.execution_id AND version_id=NEW.version_id AND id=NEW.task_id;
 SELECT * INTO step FROM app.playbook_steps WHERE id=task.step_id AND version_id=NEW.version_id;
 input:=NEW.context_json::jsonb;
 IF parent.id IS NULL OR run.id IS NULL OR task.id IS NULL OR step.id IS NULL OR NEW.incident_revision>parent.revision OR NEW.execution_revision>run.revision
 OR btrim(NEW.reason)='' OR NEW.parameters_json::jsonb<>'{"temperature":0,"num_predict":384,"num_ctx":4096,"stream":false,"think":false}'::jsonb
 OR NEW.model NOT IN('qwen3:4b-instruct','unconfigured')
 OR (SELECT count(*) FROM jsonb_object_keys(input))<>19
 OR NOT ARRAY(SELECT jsonb_object_keys(input))<@ARRAY['schemaVersion','category','severity','maximumSeverity','confidentiality','integrity','availability','scope','operationalImpact','criticality','stepCode','phase','instructions','taskStatus','isRequired','requiresApproval','requiresEvidence','capabilities','predecessors']::text[]
 OR input->>'schemaVersion' IS DISTINCT FROM NEW.schema_version OR input->>'stepCode' IS DISTINCT FROM step.code OR input->>'instructions' IS DISTINCT FROM step.instructions
 OR (input->>'isRequired')::boolean IS DISTINCT FROM step.is_required OR (input->>'requiresApproval')::boolean IS DISTINCT FROM step.requires_approval OR (input->>'requiresEvidence')::boolean IS DISTINCT FROM step.requires_evidence
 OR NOT EXISTS(SELECT 1 FROM app.playbooks p WHERE p.id=run.playbook_id AND(p.organization_id IS NULL OR p.organization_id=NEW.organization_id))
 OR NOT EXISTS(SELECT 1 FROM app.organization_memberships m JOIN auth.asp_net_users u ON u.id=m.user_id JOIN app.organizations o ON o.id=m.organization_id
 WHERE m.organization_id=NEW.organization_id AND m.user_id=NEW.actor_user_id AND m.status='ACTIVE' AND m.role IN('ORG_ADMIN','ANALYST') AND o.status='ACTIVE' AND u.is_active AND(u.lockout_end IS NULL OR u.lockout_end<=statement_timestamp())
 AND(m.role='ORG_ADMIN' OR m.id=parent.assigned_membership_id OR m.id=task.assigned_membership_id))
 OR NOT EXISTS(SELECT 1 FROM audit.audit_events a WHERE a.organization_id=NEW.organization_id AND a.resource_id=NEW.id AND a.actor_user_id=NEW.actor_user_id AND a.correlation_id=NEW.correlation_id AND a.action='ai.assistance.evaluated' AND a.outcome='SUCCESS' AND a.details_json->>'outcome'=NEW.outcome)
 THEN RAISE EXCEPTION 'Invalid AI context, scope, actor or atomic audit' USING ERRCODE='23514'; END IF;
 IF NEW.outcome='VALID' THEN
 recommendation:=NEW.recommendation_json::jsonb;
 IF parent.status<>'IN_RESPONSE' OR run.status<>'IN_PROGRESS' OR task.status NOT IN('PENDING','BLOCKED','IN_PROGRESS')
 OR NEW.incident_revision<>parent.revision OR NEW.execution_revision<>run.revision OR NEW.context_token IS DISTINCT FROM app.closure_risk_context(NEW.organization_id,NEW.incident_id)
 OR NOT app.execution_version_usable(run.id) OR NEW.model_digest IS NULL OR NEW.model='unconfigured'
 OR (SELECT count(*) FROM jsonb_object_keys(recommendation))<>4 OR NOT ARRAY(SELECT jsonb_object_keys(recommendation))<@ARRAY['stepCode','guidance','cautions','assumptions']::text[]
 OR recommendation->>'stepCode' IS DISTINCT FROM step.code OR jsonb_typeof(recommendation->'guidance')<>'string' OR length(btrim(recommendation->>'guidance')) NOT BETWEEN 1 AND 4000
 OR jsonb_typeof(recommendation->'cautions')<>'array' OR jsonb_typeof(recommendation->'assumptions')<>'array'
 THEN RAISE EXCEPTION 'AI recommendation requires current valid context' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END;$check$;
CREATE OR REPLACE FUNCTION app.check_assistance_review() RETURNS trigger LANGUAGE plpgsql AS $check$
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
""");
            migrationBuilder.DropCheckConstraint(
                name: "ck_assistance_values",
                schema: "app",
                table: "assistance_assessments");

            migrationBuilder.AddCheckConstraint(
                name: "ck_assistance_values",
                schema: "app",
                table: "assistance_assessments",
                sql: "kind='EXPLAIN_STEP' AND schema_version='openirp-assistance-v1' AND prompt_version='openirp-explain-step-v1' AND incident_revision>0 AND execution_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$')");
        }
    }
}
