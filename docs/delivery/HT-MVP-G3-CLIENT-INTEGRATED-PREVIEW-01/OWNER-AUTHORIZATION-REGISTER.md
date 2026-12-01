# HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Owner Authorization, Cost & Risk Register

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01`  
**Moderator Disposition:** `REMEDIATE_REAL_INTEGRATION_AND_CLIENT_READINESS — PRESERVE_ACCEPTED_ENGINEERING — HOLD_RELEASE`  
**Cost Posture:** `$0-first` (Zero paid upgrades; existing Supabase Free, Cloudflare Pages Free, Vercel Hobby/Team Preview, and GitHub Actions Free/existing infrastructure).

---

## 1. Pending Owner Authorizations & Decisions Register

No database writes, migrations, staff invitations, publishing mutations, Vercel settings edits, or remote pushes were executed without authorization.

| Auth ID | Required Owner Action / Decision | Current Blocker / Precondition | Exact Mechanism / Artifact | Gate Impact |
| :--- | :--- | :--- | :--- | :--- |
| **AUTH-01** | **Authorize applying 2 pending SQL migrations to staging (`bzuvntbkevvuhfhqhkua`)** | Tip in `supabase_migrations.schema_migrations` is `20261101235919` (112 applied); local `supabase/migrations/` has 115 files (2 newer operational SQL migrations). | Apply `20261102160000_ht_mvp_r3_story_title_authority.sql` (`DEF-006` empty title rejection) & `20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql` (9 SECURITY DEFINER RPCs null-actor/session hardening). | Unblocks G2 DB parity & `HT-MVP-R3` / `G2-LR01-R2` security boundaries |
| **AUTH-02** | **Authorize provisioning 1 Reporter & 1 Editor-in-Chief test staff account on staging** | Active staging staff has 2 Publisher/Owner, 1 Finance Manager, 1 Commercial Manager, **0 Reporter/Journalist, 0 Editor-in-Chief**. | Authenticated Publisher/Owner uses existing `newsroom_create_invitation` (`/studio/staff-roles`) + Supabase invite acceptance; never insert directly via SQL. | Unblocks authentic multi-role Reporter → Editor → Publisher workflow UAT |
| **AUTH-03** | **Authorize one supervised staging editorial UAT transaction** | Live staging story creation, review, approval, and publish transitions are held (`HOLD_RELEASE`). | Execute 10-stage Reporter → Editor → Publisher → Reader UAT story lifecycle in `/studio` using `newsroom_create_story` → `newsroom_transition_story` → Reader verification (and clean up/archive test fixture after receipt). | Answers Central Acceptance Question live against staging |
| **AUTH-04** | **Supply `HT_P0_EDITORIAL_CLASSIFICATION_FILE` (`HT-FB-001`) & media confirmation (`HT-FB-002`)** | Live `healthtimes.co.zw` WP REST published through `2026-11-28T18:53:26` (`id=33947`), while staging WP archive stops at `2026-09-18` (571 posts pending Premium classification). | Owner supplies `Publisher/Owner` classification JSON per `scripts/editorial/public-manifest.mjs` + confirms the 3 pending Cloudflare image leads (`HT-FB-002`). | Bridges Nov 2026 current journalism cleanly without misclassifying Premium content |
| **AUTH-05** | **Authorize refreshing Protected Client Preview (`healthtimes-client-preview`) and/or Staging Preview (`healthtimes-staging`)** | `healthtimes-client-preview` runs older Nov 9/12 deployments (`0` env vars); `healthtimes-staging` runs Nov 3 build (`fe566927`, missing Cloudflare media fixes & `HEALTHTIMES_MEDIA_BASE_URL`). | Decide whether to deploy current PR #159 + local connectivity fixes to `healthtimes-client-preview` (SSO-protected, `preview-barrier.js` intact) for client visual demo, or deploy staging with `HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev` for authenticated Newsroom UAT. | Delivers remote protected client URL |
| **AUTH-06** | **Authorize PR #159 vs PR #160 reconciliation & branch custody** | PR #159 (`955e62ee`) and PR #160 (`68473405`, branched from older `4fa9768a`) have diverged; PR #160 currently deletes `wp-author-attribution.ts`, `build-provenance.js`, and LR03 files relative to PR #159. | Rebase/reconcile PR #160 onto PR #159 exact-head after accepting local fixes from `local/ht-mvp-g3-client-integrated-preview-01`. | Preserves accepted G3/G5 engineering without regressions |

---

## 2. Security, Confidentiality, Free-Tier Cost & Rollback Assessment

### Security & Confidentiality
- **RLS & RPC Boundary:** `127/127` public tables on `bzuvntbkevvuhfhqhkua` have Row-Level Security enabled (`0` disabled tables), `74` RLS policies, `164` `newsroom_*` RPCs, and `16` `ag05_*` RPCs. Anonymous `GET /rest/v1/stories` returns HTTP `401` (`42501 permission denied`), and unauthenticated `POST /rest/v1/rpc/newsroom_current_context` returns HTTP `401` (`42501`).
- **Session Hygiene:** `newsroom_sessions` has `15` `revoked_at IS NULL` rows (all Publisher/Owner, oldest `2026-10-25`, newest `2026-11-09`), while `auth.sessions` has only `2` non-expired GoTrue sessions (both Publisher/Owner, `0` for Commercial/Finance). Confirming session validity requires live GoTrue JWT validation + `newsroom_session_authorized()`, never trusting `revoked_at IS NULL` alone.
- **Preview Isolation & CSP:** `api/preview-barrier.js` (SHA-256 `1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418`) blocks all `/api/newsroom`, `/api/commerce`, and `/api/communications` mutations fail-closed with HTTP `403 PREVIEW_MUTATION_BLOCKED`. `vercel.json` enforces hashed `script-src` CSP, `X-Robots-Tag: noindex, nofollow` on `*.vercel.app`, and `301` redirect of `/wp-content/uploads/*` to Cloudflare Pages.
- **Zero Credential Exposure:** Zero `service_role` keys, zero `sb_secret` keys, zero user passwords, and zero PII are placed in frontend bundles, GitHub issues, or committed reports. `vercel curl` was intentionally **never** executed so no persistent protection-bypass secret was created on Vercel.

### Free-Tier Infrastructure & Cost Assessment (`$0`)
- **Supabase (`bzuvntbkevvuhfhqhkua`):** Currently `ACTIVE_HEALTHY` on Free tier. Historical Nov 20 HTTP `402 exceed_cached_egress_quota` has **cleared** as of 29 Nov 2026 (`13/13` endpoints return expected HTTP `200`/`401`). Because media traffic is offloaded to Cloudflare Pages (`healthtimes-media.pages.dev`), repeated CI/preview image fetches no longer burn Supabase cached egress. **Recommendation:** Keep media on Cloudflare Pages (`$0`) and ensure `HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev` is set on `healthtimes-staging` before running heavy E2E tests.
- **Cloudflare Pages (`healthtimes-media.pages.dev`):** Free tier static CDN serving 7/7 approved media objects (`88KB–2.17MB`, `HTTP 200`).
- **Vercel (`healthtimes-client-preview` / `healthtimes-staging`):** Existing protected projects reused with `$0` upgrade cost.

### Rollback Plan
- All local code and documentation changes live strictly on isolated branch `local/ht-mvp-g3-client-integrated-preview-01` branched from `955e62ee`.
- PR #159 (`fix/ht-mvp-owner-uat-p0-launch-rc1` at `955e62ee`), PR #160 (`68473405`), PR #161 (`5541e957`), staging Supabase, and both Vercel projects remain **100% unmodified**.
- Reverting our local work requires only `git checkout fix/ht-mvp-owner-uat-p0-launch-rc1` (and optionally deleting `local/ht-mvp-g3-client-integrated-preview-01`).

---

## 3. One Precise Next Action Required for Client Delivery

**For Protected Visual Client Demo (`Mode 1 + Reader`):** Owner authorizes publishing the PR #159 + `local/ht-mvp-g3-client-integrated-preview-01` Reader-only sealed preview artifact to `healthtimes-client-preview` (retaining Vercel SSO protection and `api/preview-barrier.js`).

**For Authentic Live Newsroom Staging UAT (`Mode 2`):** Owner executes **AUTH-01** (apply migrations `20261102160000` & `20261107130000` on `bzuvntbkevvuhfhqhkua`) and **AUTH-02** (invite 1 Reporter + 1 Editor-in-Chief via `/studio/staff-roles`), then authorizes **AUTH-03** (supervised 10-stage Reporter → Editor → Publisher → Reader UAT transaction) and **AUTH-04** (`HT_P0_EDITORIAL_CLASSIFICATION_FILE`).
