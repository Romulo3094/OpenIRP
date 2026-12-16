---
name: openirp-test-pg
description: Ejecuta pruebas de integración de la API de OpenIRP contra PostgreSQL 17/18 desechable (nunca openirp_dev), guarda TRX y evidencia en artifacts/. Usar al validar cambios de backend, migraciones o regresiones por Feature.
---

# Pruebas de API en PostgreSQL desechable

Regla absoluta: **las pruebas de integración nunca apuntan a `openirp_dev` (127.0.0.1:5433)**. Usa siempre el runner de esta skill.

## Comando

Desde la raíz del repo, en PowerShell 7:

```powershell
./.claude/skills/openirp-test-pg/scripts/Test-ApiDisposable.ps1 -Label <entrega> [-Filter 'Feature=<Nombre>'] [-PostgresVersion 17|18] [-Port 55433] [-SkipBuild] [-RepoRoot <ruta>]
```

- `-Port`: puerto del PostgreSQL desechable. Para no chocar entre agentes: Claude Code 55433, Codex 55434, Copilot 55435 (ver *Trabajo multiagente* en `AGENTS.md`).
- `-RepoRoot`: código a probar. Por defecto es el checkout que contiene el script; en un worktree basta con invocar la copia del propio worktree (`.claude/` está versionado). Solo hace falta para probar otro checkout con este script: sin él se probaría el que contiene el script.

- `-Label`: kebab-case, identifica la entrega (p. ej. `workflow-focused`). La evidencia queda en `artifacts/<label>-pg<ver>-<guid>/` (TRX + `run.json`).
- `-Filter`: sintaxis de `dotnet test --filter`. Combinar con `|` (`Feature=ClosureRisk|Feature=ClosureContext`) o por nombre (`FullyQualifiedName~IncidentSeverity`).
- Sin `-Filter` ejecuta la suite completa (lenta: >1400 casos). Para cierre de iteración, correr suite completa en 17 y 18; durante el desarrollo, solo las Features afectadas.
- Ejecutar en segundo plano (`run_in_background`) cuando sea la suite completa; timeout ≥ 10 min.

## Features disponibles (Trait "Feature")

IncidentWorkflow, Executions, StepApprovals, SkipAuthorizations, DependencyExceptions, DependencyReadiness, DependencyRevocations, SecurityHolds, DerivedSecurity, Evidence, EvidenceFiles, EvidenceReadiness, RestrictedEvidence, FileVerification, OperationalReviews, CapabilityReadiness, ClosureReadiness, ClosureContext, ClosureRisk, IncidentChangeContext, PlaybookDrafts, PlaybookPublication, PlaybookCloning, PublicStarterCatalog, LocalAi, LocalAiTransport, AdaptStep, AdaptTransport, StepControls, IncidentSummary, SummaryTransport, AiReviews, PlaybookProposalContract, ProposalContext, ProposalTransport, ProposalPersistence, ProposalRejections, ProposalConversions, SessionExperience, SessionCookieRecovery, UxDisplay.

Los tests sin Trait (Identity, Inventory, IncidentTests, etc.) se seleccionan con `FullyQualifiedName~<Clase>`. Lista actualizada: `grep -rhoE 'Trait\("Feature", *"[A-Za-z]+"\)' apps/api/OpenIRP.IntegrationTests | sort -u`.

## Informe

Reportar exactamente: versión de PG, filtro, aprobadas/fallidas/omitidas (leer el TRX), ruta de evidencia. Si falla, mostrar el error real; no declarar éxito parcial como total. Indicar que son casos seleccionados cuando no es la suite completa (no sumar conjuntos superpuestos entre motores).

## Frontend

Las pruebas del frontend no usan base de datos: `npm --prefix apps/web run check` y `npm --prefix apps/web test`.
