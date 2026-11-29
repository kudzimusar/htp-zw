# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01` — REAL-DATA INTEGRATION AND CLIENT DEMONSTRATION RECEIPT

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Priority:** `P0` — Client delivery and real-system integration  
**Controlling Issues:** `#147` (Programme), `#152` (G2 Operational Authority), `#154` (G3 Application / Client-Readiness Authority)  
**Audit & Integration Date:** 29 November 2026  
**Proposed Outcome:** **`BLOCKED_REQUIRED_OWNER_OR_PROVIDER_AUTHORITY`** *(Local Reader + 7-domain Owner Visual Preview are verified and ready for a protected visual client demonstration upon Owner deployment approval; authentic multi-role Newsroom staging UAT and current-content publishing remain blocked on Owner authorizations `AUTH-01`–`AUTH-06`.)*

---

## Executive Answer to Central Acceptance Question

> **Can the authorized HealthTimes staff application retrieve actual Newsroom records, create and progress an authorized editorial transaction, and deliver an approved story into the Reader?**

- **Read-only connectivity & fail-closed public delivery:** **YES (`PASS`).** On 29 Nov 2026, the historical Supabase staging HTTP `402` (`exceed_cached_egress_quota`) is **cleared**. All `13/13` live Data API probes (PostgREST RPCs, GoTrue Auth, Storage) and `89/89` live staging/security test assertions pass.
- **Full Reporter → Editor → Publisher → Reader live staging transaction:** **`BLOCKED`.** The live staging database currently contains **0 active `Reporter / Journalist`** and **0 active `Editor-in-Chief`** staff profiles (`308` and `307` revoked respectively), has **2 unapplied security/validation SQL migrations** (`20261102160000`, `20261107130000`), and prohibits live staff provisioning or staging database mutations without explicit Owner authorization.
- **Client visual preview & Reader demonstration:** **READY locally (`PASS` / `SAMPLE_ONLY`)** across `78/78` LR03 Reader checks (`7/7` Cloudflare media reconciled) and `42/42` combined Reader + Studio fail-closed + 7-domain Owner Visual Preview browser checks at `390px` and `1280px`. Remote protected client demonstration on `healthtimes-client-preview` awaits Owner deployment authorization (`AUTH-05`).

---

## Package Index

| Document / Artifact | Purpose |
| :--- | :--- |
| [README.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/README.md) | Consolidated 15-section Real-Data Integration & Client Demonstration Receipt |
| [INTEGRATION-MATRIX.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/INTEGRATION-MATRIX.md) | Four-layer connectivity truth, 10-stage editorial journey matrix, 7-domain matrix & PR #159/#160/#161 lineage |
| [TEST-RECEIPTS.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/TEST-RECEIPTS.md) | All reproducible test commands, exact pass/fail counts, 14-workflow CI classification & browser receipts |
| [CLIENT-WALKTHROUGH.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/CLIENT-WALKTHROUGH.md) | Route map & guided Scenes A–G walkthrough script with Client Feedback Register |
| [ROLE-FEATURE-TRUTH-TABLE.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/ROLE-FEATURE-TRUTH-TABLE.md) | 19-role RBAC capability matrix, live staff baseline & 3-mode comparison |
| [OWNER-AUTHORIZATION-REGISTER.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/OWNER-AUTHORIZATION-REGISTER.md) | Pending Owner decisions (`AUTH-01`–`AUTH-06`), `$0` cost posture, security & rollback plan |
| [probe-staging-connectivity.mjs](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/scripts/probe-staging-connectivity.mjs) | Repeatable sanitized Data API, Cloudflare & live WordPress freshness probe |
| [verify-reader-newsroom-demo.mjs](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/scripts/verify-reader-newsroom-demo.mjs) | Automated Playwright Reader + Studio fail-closed + Owner Preview demo runner |
| [connectivity-probe.json](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/connectivity-probe.json) | Live 29 Nov 2026 Data API, Cloudflare & WP freshness probe output |
| [lr03-reconciled-results.json](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/lr03-reconciled-results.json) | Reconciled `7/7` Cloudflare media + `78/78` six-width Reader matrix |
| [browser-demo-results.json](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/browser-demo-results.json) | `42/42` combined Reader + Studio negative + Owner Visual Preview check results |

---

## 1. Exact GitHub HEADs, Source Ancestry & Local Modifications

- **Controlling PR #159 (`fix/ht-mvp-owner-uat-p0-launch-rc1`, Draft):** Preserved intact at exact remote HEAD `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` (`docs(uat): add LR03 local-first UAT receipt and six-width runner`), 1 commit ahead of previously accepted `4dae91fafc059f46b4fb8692ca7ad97654ba31af`.
- **Parallel PR #160 (`feat/ht-mvp-g2g4g6-parallel-close-01`, Draft):** At `684734057b0dd3a04d69e85fc2d0ae7534dfc2f2`, branched from older merge-base `4fa9768a7f9ac85fd6d4fa2097af78cf93681b80` (8 commits behind PR #159). Must rebase onto PR #159 before any merge so `wp-author-attribution.ts`, `r7-b2-wp-author-conflict.test.mjs`, `offline-network-guard.mjs`, `build-provenance.js`, and LR03 files are not deleted.
- **Governance PR #161 (`docs/ht-goal-fidelity-stage-control-20261119`, Draft):** At `5541e957f372cc8255224d34d080b1ebd31cd6f9` — untouched.
- **Controlled Local Remediation Branch (`local/ht-mvp-g3-client-integrated-preview-01`):** Branched from `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`; **not pushed to remote**.
- **Bounded Code Changes Made Locally:**
  1. [connectivity.ts](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/apps/mobile/src/platform/connectivity.ts#L75-L108): Fixed `checkStagingConnectivity()` false `"degraded"` failure where anonymous `stories` `42501` denial was flagged as `"fail"`; now verifies direct `stories` table fails closed (`42501`/`401`/`403`/empty) AND verifies `newsroom_public_published_stories` RPC succeeds (`200`), while still failing on HTTP `402` or row leakage.
  2. [run-lr03-six-width-uat.mjs](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/owner-uat/run-lr03-six-width-uat.mjs#L118-L169): Fixed `verifyCloudflareMedia()` `0/7` false failure where Cloudflare Pages omitted `Content-Length` on `HEAD` responses (`0`); now performs a `GET` byte-length check when `HEAD` returns `200` with missing `Content-Length`.
  3. [g3-connectivity-boundary.test.mjs](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/apps/mobile/tests/g3-connectivity-boundary.test.mjs): Added 6 regression tests covering mocked `42501`/`402`/leaked-row/`RPC-fail` scenarios, live read-only `checkStagingConnectivity()`, and `api/preview-barrier.js`.

---

## 2. Verified Supabase Project & Current Data API Health

- **Target Project:** `bzuvntbkevvuhfhqhkua` (`HealthTimes Staging`, region `ap-northeast-1`, Postgres `17.11.0.003`), status **`ACTIVE_HEALTHY`**. Historical project `gcdohgbmqhqwydgaxrcr` was untouched and remains excluded.
- **Data API Condition (29 Nov 2026):** **Historical HTTP `402` (`exceed_cached_egress_quota`) IS CLEARED.**
- **Repeatable Diagnostic Result ([probe-staging-connectivity.mjs](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/scripts/probe-staging-connectivity.mjs)):** `13/13 PASS` (`0` HTTP 402s):
  - PostgREST public (`sections`, `ag05_public_feed_rows`, `ag05_public_feed_documents`, `ag05_hospaz_direct_ad_preview`, `ag05_resolve_public_path`, `newsroom_public_published_stories`): all **HTTP `200`**.
  - PostgREST protected (`GET /rest/v1/stories`, `POST /rest/v1/rpc/newsroom_current_context`): fail closed **HTTP `401`** (`42501`).
  - GoTrue Auth (`/auth/v1/health` `v2.199.0`, `/auth/v1/settings`): **HTTP `200`**; `/auth/v1/user` unauthenticated: **HTTP `401`**.
  - Storage (`/storage/v1/bucket`, `migrated-media` list): **HTTP `200`**.
- **Deployed Vercel Layer:**
  - `healthtimes-client-preview`: `0` env vars, SSO-protected (`302` to `vercel.com/sso-api`, `X-Robots-Tag: noindex`), `api/newsroom`/`commerce`/`communications` sealed (`1.36KB` `preview-barrier.js`), deployments from Nov 9 & Nov 12 (older than PR #159).
  - `healthtimes-staging`: `15` env vars configured for `bzuvntbkevvuhfhqhkua` (missing `HEALTHTIMES_MEDIA_BASE_URL`), SSO-protected (`302`), deployment from Nov 3 (`dpl_D8NqSBugFsXrqCc1rQh3c22vKj21`, `serviceMode: "staging"`, SHA `fe566927`).
  - `vercel curl` was intentionally avoided to preserve the revoked bypass-secret rule.

---

## 3. Real Database Record & Migration Inventory

Verified directly via read-only SQL against `bzuvntbkevvuhfhqhkua`:

| Metric / Object | Verified Count / Value |
| :--- | :--- |
| `stories` total / `status = 'publish'` / `status = 'draft'` | `5,799` / `5,794` / `5` (`3` Submitted, `2` Draft) |
| WP `post` (`public`) / `post` (`premium_marker_review`) | `5,166` (newest `2026-02-12`) / `571` (newest `2026-09-18`) |
| WP `page` (`public`) / `page` (`premium_marker_review`) | `32` (newest `2026-08-08`) / `17` (newest `2026-08-10`) |
| Native Newsroom stories (`legacy_source_id IS NULL`) | `8` published (synthetic `[UAT04B]`/`[UIAT-01]`/`AG06` through `2026-10-31`) + `5` drafts |
| `media_assets` / `legacy_sources` / `authors` / `sections` | `3,278` / `9,063` / `3` / `83` |
| `story_assignments` / `story_reviews` / `story_revisions` / `story_corrections` | `0` / `33` / `47` / `0` |
| `staff_profiles` (`active` / `revoked`) | `1,358` total (`4` active / `1,354` revoked) |
| Active staff by role | `2` Publisher/Owner, `1` Finance Manager, `1` Commercial Manager, **`0` Reporter**, **`0` Editor-in-Chief** |
| `newsroom_sessions` (`revoked_at IS NULL`) vs `auth.sessions` | `2,763` total (`15` not-revoked, all Owner, last seen `2026-10-25`–`2026-11-09`) vs `2` active GoTrue sessions (both Owner) |
| Commercial / Finance / Channels / Audit | `12` invoices, `2` payments, `12` expenses, `16` orders, `1` ad_campaign, `0` subscribers, `1` video, `1` live, `0` newsletters, `2` push alerts, `39` WhatsApp broadcasts, `7,989` audit logs |
| Security & Migrations | `127/127` public tables RLS-enabled (`0` disabled), `74` policies, `164` `newsroom_*` RPCs, `16` `ag05_*` RPCs, `19` roles; `112` migrations applied (tip `20261101235919`), **2 local SQL migrations unapplied** (`20261102160000`, `20261107130000`) |

---

## 4. Actual Newsroom Authentication & Staff Capability Results

- **Negative-Path Auth & Fail-Closed Guards (`PASS`):** Anonymous requests to `/rest/v1/stories`, `/rest/v1/rpc/newsroom_current_context`, and `/auth/v1/user` return HTTP `401`. Unauthenticated browser navigation to `/studio`, `/studio/stories`, `/studio/staff-roles`, and `/studio/finance` fails closed with `Protected Newsroom Studio` / `SERVER AUTHORITY REQUIRED` (`42/42` Playwright checks pass).
- **Multi-Role Live UAT Precondition (`BLOCKED`):** Zero active `Reporter / Journalist` or `Editor-in-Chief` accounts exist in staging. Onboarding requires an authenticated Owner calling `newsroom_create_invitation` (`/studio/staff-roles`) — blocked pending `AUTH-02`.

---

## 5. Seven-Domain Newsroom Module Acceptance Matrix

See full breakdown in [INTEGRATION-MATRIX.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/INTEGRATION-MATRIX.md#L76-L86) and [ROLE-FEATURE-TRUTH-TABLE.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/ROLE-FEATURE-TRUTH-TABLE.md#L48-L58):
- All **7 domains** (`1. My Work`, `2. Editorial`, `3. Audience & Marketing`, `4. Commercial`, `5. Finance & Accounting`, `6. Publisher / Executive`, `7. Administration`) are **`SAMPLE_ONLY`** (`PASS` visually & functionally in `/owner-preview/studio` with persistent watermark; `PASS` in unit/regression suites) and **`BLOCKED`** for live authenticated staging E2E UAT pending Owner auth/staff/migration approvals (`AUTH-01`–`AUTH-03`).

---

## 6. Full Reporter → Editor → Publisher → Reader Journey Results

See 10-stage evidence table in [INTEGRATION-MATRIX.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/INTEGRATION-MATRIX.md#L60-L72):
- **Stages 1–7 & 9 (Reporter sign-in, Story creation, Assignment, Submission, Review, Approval, Publication, Revision):** **`BLOCKED`** (requires active Reporter + Editor-in-Chief profiles, pending migrations, and Owner write authorization).
- **Stage 8 (Public Reader delivery):** **`PASS` (read-only staging & source-parity)** / **`BLOCKED` (newly authored live story)**.
- **Stage 10 (Unauthorized access denial):** **`PASS`** across PostgREST, GoTrue, `/studio/*`, `/owner-preview/studio/finance?persona=reporter`, and `api/preview-barrier.js`.

---

## 7. Reader / Source Freshness & Cloudflare Media Evidence

- **Freshness Gap Quantified:** Live `https://healthtimes.co.zw/wp-json/wp/v2/posts` returned HTTP `200` on 29 Nov 2026 with latest post `id=33947` (`chirumhanzu-95-percent-viral-suppression-children-hiv`) published **`2026-11-28T18:53:26`**. Staging WordPress posts stop at **`2026-09-18`** (71-day gap; `571` posts in `premium_marker_review`), and the local `source-parity` Reader displays an explicit **`ARCHIVED REPORTING`** notice.
- **Current-Content Bridge Rule:** Requires Owner-supplied `HT_P0_EDITORIAL_CLASSIFICATION_FILE` per `scripts/editorial/public-manifest.mjs` (`HT-FB-001`) plus confirmation of 3 pending image leads (`HT-FB-002`).
- **Cloudflare Media Reconciliation (`7/7 PASS`):** All 7 approved objects on `https://healthtimes-media.pages.dev` return HTTP `200`, matching `image/jpeg` / `image/png` MIME types, and verified byte sizes (`88,575` to `2,168,067` bytes) via `HEAD+GET-size-fallback`, plus `naturalWidth > 0` in Chromium across all viewports.

---

## 8. Visual Preview vs Authentic Staging vs Protected Client Preview Comparison

See full comparison table in [ROLE-FEATURE-TRUTH-TABLE.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/ROLE-FEATURE-TRUTH-TABLE.md#L35-L45). Mode 1 (`/owner-preview/studio`, `SAMPLE_ONLY`, writes disabled), Mode 2 (`/studio`, live staging RPCs & server RBAC), and Mode 3 (`healthtimes-client-preview`, `api/preview-barrier.js`, SSO-protected) remain strictly isolated.

---

## 9. Browser / Screenshots & Responsive Results

- **LR03 Reconciled Matrix (`localhost:8091`):** **`78/78 PASS`** (`279`, `360`, `390`, `768`, `1280`, `1920px` × 13 Reader routes) + **`7/7 PASS`** Cloudflare media (`0` overflow, `0` broken images, `0` 402s, `0` CSP violations).
- **Integrated Reader + Newsroom Demo Matrix (`localhost:8091`):** **`42/42 PASS`** across `390x844` mobile & `1280x800` desktop covering Reader, `/studio/*` fail-closed locks, all 7 Newsroom domains in `/owner-preview/studio`, and Reporter→Finance `WORKSPACE RESTRICTED` negative boundary.
- **Visual Defect Logged Honestly:** On `390px` mobile width, `/studio/*` unauthenticated top bar (`Studio.tsx`) visually overlaps the search placeholder against the search icon / `+ Create` pill (logged in screenshots & feedback register; zero horizontal document overflow).

---

## 10. CI Workflow Failure Classification & Independently Reproducible Tests

- **All 14 failed PR #159 CI workflows (18 jobs) from 20 Nov 2026** failed due to Supabase staging **HTTP 402 (`exceed_cached_egress_quota`)** across Storage `HEAD` checks (`test:source-parity` test 5) and staging RPC/Auth/PostgREST gates (`0` product/security defects). Re-running those live suites on 29 Nov 2026 yielded **`89/89 PASS`** (`0` HTTP 402s).
- **Offline & Edge Verification After Final Edit:** `tsc --noEmit` (`0` errors), `test:ht-nr-owner-preview` (`31/31`), `ht-nr02`–`ht-nr08` & `ca01` (`278/278` functional tests across passing suites; `ht-nr05b/c/d` had 1 clean-working-tree guard each), `p0-*` (`166/166`), `g5-web-edge` (`19/19`), `g5-preview-verify-selftest` (`3/3` replica modes PASS). Pre-existing local-Postgres (`55432`) and stale-local-artifact (`dist`/`4dae91fa`, `.vercel/output`/`7434e70d`) checks are itemized in [TEST-RECEIPTS.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/TEST-RECEIPTS.md#L10-L72).

---

## 11. Security, Confidentiality, Free-Tier Cost & Rollback Assessment

Detailed in [OWNER-AUTHORIZATION-REGISTER.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/OWNER-AUTHORIZATION-REGISTER.md#L21-L40): `$0` infrastructure cost maintained; `127/127` RLS tables verified; `api/preview-barrier.js` verified (`403`); zero credentials/PII committed or posted; full rollback via `git checkout fix/ht-mvp-owner-uat-p0-launch-rc1`.

---

## 12. Client Demonstration Route Map & Presentation Script

Provided in [CLIENT-WALKTHROUGH.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/CLIENT-WALKTHROUGH.md) (Scenes A–G + Mode 1/2/3 Route Map + Feedback Register).

---

## 13. Evidence Paths, Exact Commits, Local Changes & Publication Status

- **Remote PRs Untouched:** PR #159 (`955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`), PR #160 (`684734057b0dd3a04d69e85fc2d0ae7534dfc2f2`), PR #161 (`5541e957f372cc8255224d34d080b1ebd31cd6f9`).
- **Local Branch:** `local/ht-mvp-g3-client-integrated-preview-01` (not pushed to `origin`; `fix/ht-mvp-owner-uat-p0-launch-rc1` untouched).
- **Modified/Added Tracked Files:** `apps/mobile/src/platform/connectivity.ts`, `docs/owner-uat/run-lr03-six-width-uat.mjs`, `apps/mobile/tests/g3-connectivity-boundary.test.mjs`, and `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/*`.
- **Pre-Existing Untracked Files Preserved Untouched:** `docs/owner-uat/HT-MVP-G3-LOCAL-FIRST-UAT-2026-11-20.md`, `docs/owner-uat/lr03-results.json` (updated in-place by LR03 run), `docs/owner-uat/lr03-screenshots/`.
- **Publication Status:** **HOLD_RELEASE** — local commit only; zero production or Vercel deployments triggered.

---

## 14. Remaining Owner Decisions & Blockers

Itemized as **`AUTH-01` through `AUTH-06`** in [OWNER-AUTHORIZATION-REGISTER.md](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/OWNER-AUTHORIZATION-REGISTER.md#L7-L18).

---

## 15. One Precise Next Action Required for Client Delivery

**For immediate Protected Visual Client Demonstration:** Authorize deploying the PR #159 + `local/ht-mvp-g3-client-integrated-preview-01` sealed preview artifact to `healthtimes-client-preview` (keeping Vercel SSO protection and `api/preview-barrier.js` enabled), **OR** for **Authentic Live Newsroom Staging UAT**, authorize `AUTH-01` (apply migrations `20261102160000` & `20261107130000`) and `AUTH-02` (invite 1 Reporter + 1 Editor-in-Chief via `/studio/staff-roles`) followed by one supervised staging publish UAT (`AUTH-03`).
