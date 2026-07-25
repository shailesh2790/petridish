# PetriDish Architecture

The 5-layer stack. Every module respects the same contract.

---

## Layer 1 — Ingestion & normalization

**File:** `api/report_reader.py`

Auto-detects file format (VCF · 23andMe raw · CSV/TSV) and normalizes to a common schema: rsID + gene + chrom/pos/ref/alt + genotype.

**Contract:** any file in → normalized `list[dict]` out, each with at minimum an `rsid`.

---

## Layer 2 — Deterministic orchestration router

**File:** `api/orchestrator.py`

Given a normalized variant list, applies a deterministic routing table (`ROUTING_RULES`) to decide which interpretation modules to invoke. **No LLM in this path.** Same input → same routing decisions on every call.

Each rule declares:
- `rule_id` (e.g. `RULE-PGX-DRUG-METAB`, `RULE-CARDIORISK-INDIA`)
- `gene_gate` (which genes trigger this rule)
- `module` (which module receives the finding)
- `module_status` (`live` vs `phase_2_stub`)

---

## Layer 3 — Interpretation modules (clinical-surface-safe)

Each module is a standalone `api/<name>.py` with a FastAPI router. Every module follows the same envelope contract:

```json
{
  "api_version": "1.0.0",
  "engine_version": "<module>-2026.07",
  "request_id": "<module>-<uuid>",
  "audit_log_id": "audit-<uuid>",
  "trace_id": "trace-<uuid>",
  "trace_url": "/trace/<trace_id>",
  "confidence_tier": "validated | deterministic_routing | simulated_distribution | ...",
  "timestamp": "<ISO8601 UTC>",
  "latency_ms": 187,
  "guardrail": { ... },
  "disclaimer": "..."
}
```

**Live clinical modules:**
- `api/pgx.py` · IndoPGx (61 CPIC-graded variants)
- `api/indog6pd.py` · G6PD tribal-belt safety
- `api/autoimmune_risk.py` · Rheumatology decision support
- `api/indoautoimmune_v2.py` · HLA precision medicine · **hard benchmark gate**
- `api/cardiorisk.py` · 6 cardiac simulation engines
- `api/cobranded.py` · Diagnostic-lab report generator
- `api/tb_differential.py` · TB safety gate before immunosuppression

---

## Layer 4 — Hypothesis modules (schema-quarantined)

**Structurally separate from clinical modules.** Predictions write to distinct graph edges/properties (`PREDICTED_TARGETS` vs `TARGETS`; `predicted_effect` vs `effect`). Zero code path where a prediction can be returned as a fact.

Every hypothesis endpoint refuses to respond unless the caller sets `experimental_include_predictions=true` — an explicit acknowledgement that the output is not a validated fact.

**Live hypothesis modules:**
- `api/discovery.py` · GNN topology-heuristic link prediction + node classification
- `api/structural.py` · ESM proxy + Boltz-2 proxy + four-tier funnel
- `api/gen_hit_design.py` · Target discovery + BRICS scaffold-hop + 5 go/no-go gates → CRO handoff
- `api/indovar_classifier.py` · Grant-research pipeline (real methods, fully cited)
- `api/real_chemistry.py` · Shared RDKit backend (MW/LogP/QED/Lipinski/Veber/SA/Tanimoto/BRICS)

---

## Layer 5 — Trust & Audit

**File:** `api/trust_audit.py`

Cross-cutting observability. Every module's envelope emits a `trace_id` via `emit_trace()`. `GET /trace/{trace_id}` returns the full reasoning chain: router rule fired, modules invoked, source edges, model versions, deterministically-templated human-readable summary.

**Single source of truth for the `confidence_tier` enum:**
- `validated` · literature-sourced / CPIC-graded (clinical-safe)
- `wet_lab_confirmed` · partner measurement (clinical-safe)
- `deterministic_routing` · router rule fire (clinical-safe)
- `simulated_distribution` · Monte Carlo output (clinical-safe)
- `structurally_predicted` · ESM / Boltz-2 (**hypothesis-only**)
- `gnn_predicted` · Discovery module (**hypothesis-only**)
- `unclassified` · explicit unknown

`is_clinical_surface_safe(tier)` is the one function every module calls to decide surfaceability.

---

## Adding a new module

The pattern is codified. Repeat it, don't invent a new one.

1. **`api/<name>.py`** — FastAPI router + curated substrate + envelope helper that calls `emit_trace()`.
2. **Register in `api/reason.py`** — one import + one `app.include_router(<name>_router)`.
3. **Next.js proxy** — `src/app/api/<name>/<endpoint>/route.ts` for every FastAPI endpoint (no catch-all rewrite exists).
4. **Page** — `src/app/<name>/page.tsx` using shared primitives from `src/components/ui.tsx`.
5. **Register in modules registry** — `src/app/modules/page.tsx`.
6. **Homepage tile** — `src/app/page.tsx` (autoimmune vs adjacent group).

---

## Deployment

- **Frontend** — Vercel · `vercel --prod --yes` then `npx vercel alias set <deploy>.vercel.app bioreason-india.vercel.app`
- **Backend** — Railway · `railway up --service fastapi`
- Health check at `/health` on backend; envelope smoke test at `/version` on every module.

---

## Non-negotiable design principles

1. **No LLM in the clinical routing path.** Same input → same output.
2. **Predictions never masquerade as facts.** Two edge types. Two schemas. Zero code path where they meet.
3. **Every claim traces to a source.** Curated rule, published paper, or explicit `verification_required=true`.
4. **Every module cites its methods.** No proxy backend without a documented Phase 2 swap-in target and reason for the current placeholder.
5. **Framing discipline.** Hypothesis-generation modules say "candidate package," never "we designed a drug." Clinical modules say "decision support," never "diagnosis."
