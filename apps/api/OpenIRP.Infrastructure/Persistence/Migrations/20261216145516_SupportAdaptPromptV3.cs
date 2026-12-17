using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OpenIRP.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SupportAdaptPromptV3 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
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
   AND ((assessment.kind='EXPLAIN_STEP' AND assessment.prompt_version='openirp-explain-step-v1') OR (assessment.kind='ADAPT_STEP' AND assessment.prompt_version='openirp-adapt-step-v3')) AND assessment.schema_version='openirp-assistance-v1' AND app.execution_version_usable(run.id),false);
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
                sql: "((kind='EXPLAIN_STEP' AND prompt_version='openirp-explain-step-v1') OR (kind='ADAPT_STEP' AND prompt_version IN ('openirp-adapt-step-v1','openirp-adapt-step-v2','openirp-adapt-step-v3'))) AND schema_version='openirp-assistance-v1' AND incident_revision>0 AND execution_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DO $guard$ BEGIN
 IF EXISTS(SELECT 1 FROM app.assistance_assessments WHERE prompt_version='openirp-adapt-step-v3') THEN
  RAISE EXCEPTION 'Cannot remove recorded step adaptations using prompt v3' USING ERRCODE='23514';
 END IF;
END;$guard$;
""");
            migrationBuilder.Sql("""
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
   AND ((assessment.kind='EXPLAIN_STEP' AND assessment.prompt_version='openirp-explain-step-v1') OR (assessment.kind='ADAPT_STEP' AND assessment.prompt_version='openirp-adapt-step-v2')) AND assessment.schema_version='openirp-assistance-v1' AND app.execution_version_usable(run.id),false);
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
                sql: "((kind='EXPLAIN_STEP' AND prompt_version='openirp-explain-step-v1') OR (kind='ADAPT_STEP' AND prompt_version IN ('openirp-adapt-step-v1','openirp-adapt-step-v2'))) AND schema_version='openirp-assistance-v1' AND incident_revision>0 AND execution_revision>0 AND duration_ms BETWEEN 0 AND 600000 AND context_token ~ '^risk-v1:[0-9a-f]{64}$' AND input_hash ~ '^[0-9a-f]{64}$' AND (model_digest IS NULL OR model_digest ~ '^[0-9a-f]{64}$')");
        }
    }
}
