## What & why
<!-- One paragraph. Why does this change exist? What problem does it close? -->

## Scope
- [ ] Backend (`api/`)
- [ ] Frontend (`src/app/` or `src/components/`)
- [ ] Docs (`README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`)
- [ ] Data / substrate curation

## Envelope contract
<!-- If this touches a module response body, confirm all fields still present -->
- [ ] `trace_id` still emitted
- [ ] `confidence_tier` set correctly (see `api/trust_audit.py::ConfidenceTier`)
- [ ] `disclaimer` field preserved
- [ ] Hypothesis endpoints still require `experimental_include_predictions=true`

## Testing
- [ ] `npx tsc --noEmit --project tsconfig.json` — zero errors
- [ ] Ran the relevant module's `/version` endpoint locally, response body sane
- [ ] For UI changes: screenshot attached

## Screenshots (UI changes)

## Related
<!-- Fixes #issue-number, closes #issue-number, or "N/A" -->
