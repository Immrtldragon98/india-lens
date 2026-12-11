# Maintenance handover

## Feature freeze
Effective 11 December 2026. Preserve the feature set at main f35c1c5fe59d9247a9322adba6b1154412e4f9f9: India thesis and sector research, economy dashboard and learning tools, market overview/search, company research and tutor, provider references and existing learning preferences. No new product features or architecture rewrites without a new user request.

## Working protocol
Use exactly two collaborating agents: frontend and backend. Start by inspecting main, open maintenance PRs, CI and this handover. Reuse an existing active PR instead of overlapping work. Exchange file ownership, API contracts, defects, patches and review findings. Make evidence-based bug fixes and remove only demonstrably unused code. Preserve unrelated changes. Merge only the exact reviewed revision after required tests and build pass. Deploy through the existing authorized host and verify the live revision and relevant endpoints. Do not make churn releases.

## First maintenance batch
- Frontend: cancel/ignore stale search and tutor requests; isolate optional feed failures; protect browser storage operations; clear stale analysis details; handle briefing and missing statistic errors; remove unused helpers/state.
- Backend: correct daily quote baseline and 60-observation z-score; neutral flat-price RSI/trend; preserve zero ATR; enforce byte-stream request limits and safe errors; bound upstream waits; preserve stateless research tool transcripts.
- IPO data: absent verified provider data yields an empty state rather than static listing claims.
- Confidence remains a heuristic evidence score, not a calibrated probability.

## Validation
Run npm test, npm run typecheck, npm run build and npm run test:e2e. Browser tests use mocked external services so they can check UI regressions independently of provider uptime. Record actual CI results and exact revision in the PR; do not claim local execution when unavailable.

## Deployment discovery
README and daily-ingest workflow refer to https://india-lens-web.onrender.com. On 11 December 2026 no India Lens service was found among services accessible in the connected My Workspace Render account. The URL could not be verified through the available network check. Do not claim a deployment or provision a replacement without resolving the app's database, credentials and host identity.

## Remaining research limitations
Heuristic scenario ranges and generic fundamental thresholds are not empirically calibrated. Track-record comparisons use current prices for variable-age prior runs; fixed-horizon evaluation remains unresolved. Economy correlations currently use price levels/exact timestamps and must not be interpreted as causal or return correlations. Timeouts currently bound fetch response-header waits, not all body streaming. These require scoped follow-up work and truthful labels.
