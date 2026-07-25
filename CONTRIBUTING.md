# Contributing to PetriDish

Thanks for looking. Every contribution — from a one-line SMILES fix to a new module — moves this forward.

## Before you code

1. Skim [ARCHITECTURE.md](ARCHITECTURE.md). The 5-layer stack + module pattern is the whole spec.
2. Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Contributor Covenant standard.
3. Open a GitHub Issue before starting anything larger than a proxy tweak. Saves rework.

## Good first contributions

- Add a curated Indian variant to `api/patient.py::PGX_RULES` (needs citation + `verification_required=true` if the value isn't pinned to a specific PMID)
- Fix or expand `api/real_chemistry.py::APPROVED_AUTOIMMUNE_DRUG_SMILES` (needs a PubChem-canonical SMILES + published drug name)
- Add a Next.js proxy route (`src/app/api/<module>/<endpoint>/route.ts`) for any FastAPI endpoint that doesn't have one yet
- Improve a page's UI/UX using shared primitives from `src/components/ui.tsx` — avoid inventing new card/chip/stat styles per page
- Add a citation to a module's `/citations` endpoint (grant-application benefit)
- Extend the trace-audit `human_readable_summary` template with a clearer sentence for a specific `confidence_tier`

## Larger contributions

Open an Issue first. In-scope right now:

- **Real ESM-2 8M zero-shot swap-in** for `api/structural.py::_esm_proxy_score` (fair-esm; CPU-runnable per PRD §4)
- **ProteinMPNN inverse-fold** swap-in for `api/gen_hit_design.py` binder track
- **Real Cypher live-graph** swap-in for `api/gen_hit_design.py::INDIA_SIGNAL_AUTOIMMUNE_TARGETS` (currently curated substrate)
- **PDF/CSV normalization** parsers for `api/report_reader.py` (one per signed lab partner)

Out of scope until a wet-lab partnership exists:
- Boltz-2 real inference (needs GPU)
- RFdiffusion3 real inference (needs A100)
- DrugDiff swap-in (model weights not publicly released)

## Development setup

```bash
git clone https://github.com/shailesh2790/petridish.git
cd petridish

# Backend (Python 3.11+)
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn api.reason:app --reload --port 8000

# Frontend (separate terminal, Node 18+)
npm install
npm run dev
```

Open http://localhost:3000. Most modules work with an empty `.env`. Neo4j credentials are only needed for the `/reason` and `/repurpose` endpoints.

## Adding a new module

Follow the pattern exactly. Don't invent a new one.

1. **`api/<name>.py`** — FastAPI router + curated substrate + envelope helper that emits a `trace_id` via `emit_trace()`
2. **Register** in `api/reason.py` — one import + one `app.include_router(<name>_router)`
3. **Next.js proxy** at `src/app/api/<name>/<endpoint>/route.ts` for each FastAPI endpoint
4. **Page** at `src/app/<name>/page.tsx` using shared primitives from `src/components/ui.tsx`
5. **Modules registry** — add to `src/app/modules/page.tsx`
6. **Homepage tile** — add to the autoimmune or adjacent group in `src/app/page.tsx`

## Code style

**Python (backend):**
- Type hints on all public functions
- Docstrings for module-level and public-function-level intent
- No LLM in the routing or audit path — deterministic only
- Every module response includes the envelope contract (see `ARCHITECTURE.md`)

**TypeScript (frontend):**
- No `any` unless narrowing is genuinely impossible — use `unknown` + narrow
- Prefer shared primitives (`Chip`, `Metric`, `Panel`, `CTA`) over inline styles
- Route-scoped code in `src/app/<route>/`; reusable in `src/components/`
- Every page that fetches from a proxy uses `useEffect` with proper cleanup

## Workflow

1. Fork → branch off `main`: `git checkout -b feat/short-description` or `fix/short-description`
2. Present-tense imperative commit messages ("Add X", "Fix Y")
3. Run `npx tsc --noEmit --project tsconfig.json` before pushing (zero TS errors is the merge bar)
4. PR with description of **why**, not just **what** — screenshots for UI changes

## PR checklist

- [ ] Branch is up to date with `main`
- [ ] Frontend: zero TS errors on `npx tsc --noEmit`
- [ ] Backend: `python -m py_compile api/*.py` clean
- [ ] No secrets in committed files (`.env*` is gitignored)
- [ ] Any new module has a `GET /version` endpoint and follows the envelope contract
- [ ] Any hypothesis endpoint requires `experimental_include_predictions=true`
- [ ] PR description explains the **why**

## What we won't merge

- Anything that removes a disclaimer or safety guardrail
- LLM calls in the clinical routing or audit path
- Code that presents a prediction as a fact (schema-quarantine violation)
- Non-public datasets or hard-coded patient data
- Features that hard-code clinical prescribing decisions (we ship decision-support, not diagnoses)
- Algorithms with licenses incompatible with Apache 2.0
- Vibes. Show the mechanism.

## Security

Do **not** file public issues for security vulnerabilities. Email `shailesh.tripathi2706@gmail.com` with subject `[PetriDish Security]`. Response within 48 hours.

## Recognition

All contributors are credited in the repo. Significant contributors get a shout-out on the LinkedIn announcement post + (with consent) named on the `/methods` page.

## License

By contributing you agree your code is licensed under [Apache 2.0](LICENSE).
