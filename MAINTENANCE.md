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
On 11 December 2026 the existing free Render service was rediscovered: srv-dcdlm1l9fdbs73a2vi20, repo Immrtldragon98/india-lens, branch main, automatic deploy on commits. Its actual URL is https://india-lens-web-prsk.onrender.com. Baseline deploy dep-dcdlm2d9fdbs73a2vk70 was live at 72e11086ecda27b98c6c3a966220090a2ae9a18c. The prior missing-service finding and india-lens-web.onrender.com URL are superseded. The daily refresh now targets the actual host; narrow workflow path triggers verify that configuration. Direct hosted-web requests were unavailable; verify HTTP results through the existing refresh workflow. No new resources or credentials were created.

## Remaining research limitations
Heuristic scenario ranges and generic fundamental thresholds are not empirically calibrated. Track-record comparisons use current prices for variable-age prior runs; fixed-horizon evaluation remains unresolved. Economy correlations currently use price levels/exact timestamps and must not be interpreted as causal or return correlations. These require scoped follow-up work and truthful labels.

## Second maintenance batch — PR #2, 11 December 2026
- Exclusive ownership: atomically acquired fix/maintenance-active from main 72e11086ecda27b98c6c3a966220090a2ae9a18c after reading this handover, branches, open PRs and CI. No open PRs or active baseline CI; prior fix branch belongs to merged PR #1. Exactly two agents: frontend/coordinator and backend. Coordinator serializes all writes.
- Frontend → backend handover: blocked getItem/setItem makes choosing Deep set the in-memory label to Deep but synchronously reset the document learning mode to Simple. Backend reviewed the lazy incoming-event fallback; no API/feature/layout change. Playwright reproduced expected deep / received simple at 0948bef2149d6d30ec3b66e0f3a880f74d5f1be5, CI run 48736878042 (retry also failed).
- Backend → frontend handover: helper discarded caller abort signals and cleared the deadline at response headers. Frontend reviewed native AbortSignal.timeout + AbortSignal.any to retain cancellation through body reads. Regression-only 82bd5628b1123915863cd7dfeea2a34d820aa198 failed precisely the stalled-body and caller-cancellation tests, CI run 48737076033; seven other unit tests passed. Fix retains native Response behavior. Added success JSON/status coverage.
- Hosting correction cross-reviewed by both agents: existing daily refresh targeted a different hostname from the verified service. Correct four URLs and add narrowly scoped PR/main path triggers for verification.
- Required final validation: npm test, npm run typecheck, npm run build, npm run test:e2e, and production refresh checks. Actual final revision/run results and merge/deploy IDs must be recorded in PR #2 before completion; do not infer success from these notes. No local execution available in this run.
- Remaining risks: rateLimit's bucket cleanup appears bypassed for new unique IPs; static finding only, no reproduction yet, deferred. npm install reports two dependency advisories (one high, one critical); advisory identity and affected usage still need investigation, no blind upgrades. Existing research limitations above remain.
- Next run: inspect open PR #2 and its exact head/checks/deployment before any new branch. Reuse active work. After completion use a new exclusive branch; never overlap maintenance writes.

### Verification update
- Code revision cc941dbe881dda1fb631fb8355a3c9a38437cec1 passed CI 48737243659: nine unit tests, four Chromium tests, typecheck and production build. Both agents reviewed this exact patch with no blocking findings. This notes-only revision must also pass required CI before merge.
- Production workflow GET /actions/workflows/daily-ingest.yml reports disabled_inactivity. Available connector has no enable/dispatch capability. Path triggers cannot execute while disabled. Its hostname correction matches Render configuration but operational refresh is unverified.
- Decision: code merge may proceed after exact-head required CI; production HTTP verification remains explicitly incomplete. Automatic Render deploy must be inspected for the merge SHA. Do not claim end-to-end deployment completion without successful /api/health, /api/economy, /api/free-data and /api/market/overview checks.
- No new verification workflow, feature, paid resource, credential or speculative cleanup was added. Next operator should re-enable the existing Daily data refresh workflow and run it against the known host, then record HTTP evidence in PR #2. Deployment evidence and final head checks are recorded in PR #2 to avoid repeated handover-only deploys.
