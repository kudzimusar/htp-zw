# HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Real-Data Integration & Evidence Matrix

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01`  
**Controlling Issues:** `#147` (Programme), `#152` (G2 Operational Authority), `#154` (G3 Application / Client-Readiness Authority)  
**Verified Candidate Ancestor:** PR #159 (`fix/ht-mvp-owner-uat-p0-launch-rc1`, `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`)  
**Accepted Earlier Application SHA:** `4dae91fafc059f46b4fb8692ca7ad97654ba31af`  
**Local Integrated Work Branch:** `local/ht-mvp-g3-client-integrated-preview-01`  
**Audit Date:** 29 November 2026

---

## 1. Source Lineage Reconciliation (PR #159 vs PR #160 vs PR #161)

| Branch / PR | Head SHA | Status | Relationship to PR #159 (`955e62ee`) | Key Assessment |
| :--- | :--- | :--- | :--- | :--- |
| **PR #159** (`fix/ht-mvp-owner-uat-p0-launch-rc1`) | `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` | Draft / Open / Unmerged | Baseline (`4dae91fa` + 1 LR03 tooling commit) | Preserves `wp-author-attribution.ts` (`R7-B2`), `offline-network-guard.mjs`, `build-provenance.js`, and Cloudflare media fixes. Preserved untouched on remote. |
| **PR #160** (`feat/ht-mvp-g2g4g6-parallel-close-01`) | `684734057b0dd3a04d69e85fc2d0ae7534dfc2f2` | Draft / Open / Unmerged | Branched from older merge-base `4fa9768a7f9ac85fd6d4fa2097af78cf93681b80` (8 commits behind PR #159) | Adds content-continuity runbook/scripts (`scripts/continuity/*`), account-deletion operator (`scripts/account/process-account-deletions.mjs`), and G2/G4/G6 close package; diff vs `955e62ee` deletes `wp-author-attribution.ts`, `r7-b2-wp-author-conflict.test.mjs`, `offline-network-guard.mjs`, and `build-provenance.js` because of stale ancestor. Must rebase onto PR #159 before any merge. |
| **PR #161** (`docs/ht-goal-fidelity-stage-control-20261119`) | `5541e957f372cc8255224d34d080b1ebd31cd6f9` | Draft / Open / Unmerged | Branched off `main` | Governance documentation only. Preserved untouched. |
| **Local Remediation Branch** (`local/ht-mvp-g3-client-integrated-preview-01`) | Branched from `955e62ee` | Local Only (Not Pushed) | PR #159 + bounded `connectivity.ts` & LR03 runner fixes + G3 preview receipt | Isolates remediation safely without moving PR #159. |

---

## 2. Four-Layer Connectivity & Infrastructure Truth

| Layer | Target / Scope | Status (29 Nov 2026) | Verified Evidence & Defects Found |
| :--- | :--- | :--- | :--- |
| **A. Database Layer** | Supabase `bzuvntbkevvuhfhqhkua` (`HealthTimes Staging`, Postgres `17.11.0.003`, `ap-northeast-1`) | `PASS` (Healthy; 2 unapplied local migrations) | `ACTIVE_HEALTHY`. `5,799` stories (`5,794` publish, `5` native draft), `3,278` media_assets, `9,063` legacy_sources, `1,358` staff_profiles (`4` active, `1,354` revoked), `2,763` newsroom_sessions (`15` not revoked, only `2` active GoTrue sessions), `0` story_assignments, `33` story_reviews, `127/127` RLS-enabled tables, `74` policies, `164` `newsroom_*` RPCs, `16` `ag05_*` RPCs, `112` applied migrations (tip `20261101235919`). Historical project `gcdohgbmqhqwydgaxrcr` unused. **Gap:** 2 newer local SQL migrations (`20261102160000`, `20261107130000`) are unapplied on staging; active staff has `0` Reporter and `0` Editor-in-Chief. |
| **B. Supabase Data API Layer** | `https://bzuvntbkevvuhfhqhkua.supabase.co` (`/rest/v1/*`, `/auth/v1/*`, `/storage/v1/*`) | `PASS` (Historical HTTP 402 **CLEARED**) | Repeatable probe (`13/13` PASS): PostgREST public RPCs (`ag05_public_feed_rows`, `ag05_public_feed_documents`, `ag05_public_sitemap_xml`, `ag05_hospaz_direct_ad_preview`, `ag05_resolve_public_path`, `newsroom_public_published_stories`), Auth (`/auth/v1/health` GoTrue `v2.199.0`, `/auth/v1/settings`), and Storage (`/storage/v1/bucket`, `migrated-media` list) all return HTTP `200`. Protected `stories` & `newsroom_current_context` fail closed HTTP `401` (`42501`). Live staging suites: `89/89` PASS (`0` HTTP 402s). |
| **C. Application Service Layer** | `apps/mobile` (`config.ts`, `connectivity.ts`, `staging.ts`, `security.ts`, `newsroom-*.ts`, `migrated-corpus.ts`, `source-parity.ts`) | `PASS` (After bounded local fix) | **Defect Fixed:** `apps/mobile/src/platform/connectivity.ts` previously marked `database` as `"fail"` when anonymous `supabase.from("stories").select("id").limit(1)` returned `42501 permission denied`, causing false `"degraded"` status on `/system-status`. Fixed to verify fail-closed `stories` denial + `newsroom_public_published_stories` HTTP `200`, while failing closed on HTTP `402` or row leakage (`6/6` regression tests PASS). **Cloudflare Probe Defect Fixed:** `run-lr03-six-width-uat.mjs` now checks `GET` byte length when Cloudflare omits `Content-Length` on `HEAD` (`7/7` PASS). **Freshness Gap:** Local `source-parity` snapshot stops at `2026-09-18` (71 days behind live WP post `#33947` dated `2026-11-28T18:53:26`), pending Owner classification manifest `HT_P0_EDITORIAL_CLASSIFICATION_FILE`. |
| **D. Deployed Environment Layer** | Vercel `healthtimes-client-preview` & `healthtimes-staging` (team `11-11`) | `BLOCKED_REQUIRED_OWNER_OR_PROVIDER_AUTHORITY` | Both projects enforce Vercel SSO protection (`HTTP 302` to `vercel.com/sso-api`, `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`). `healthtimes-client-preview` has `0` env vars, sealed `api/preview-barrier.js` (`1.36KB`), and older Nov 9/12 deployments (`dpl_Fp3ke9Ku8YPGq4Ah1To2eGdy7D6f` prod, `dpl_FqmUWvswMwhF7neQ1rd8NtHpiByx` preview). `healthtimes-staging` has `15` env vars pointing to `bzuvntbkevvuhfhqhkua` (missing `HEALTHTIMES_MEDIA_BASE_URL`), `api/newsroom` (`13.82KB`), and a 26-day-old Nov 3 deployment (`dpl_D8NqSBugFsXrqCc1rQh3c22vKj21`, `serviceMode: "staging"`, SHA `fe566927`). Neither deployed project includes PR #159's Nov 4–21 fixes or our local fixes. |

---

## 3. End-to-End Editorial Workflow Evidence Matrix

**Central Acceptance Question:** *Can the authorized HealthTimes staff application retrieve actual Newsroom records, create and progress an authorized editorial transaction, and deliver an approved story into the Reader?*

| Stage | Required Proof | Current Status | Observed Verification & Blocker |
| :--- | :--- | :--- | :--- |
| **1. Reporter sign-in** | Real authenticated role, valid server permissions (`newsroom_register_session`, `newsroom_current_context`) | `BLOCKED` | `0` active `Reporter / Journalist` staff profiles in `bzuvntbkevvuhfhqhkua` (`308` revoked); live staff login requires Owner provisioning via `newsroom_create_invitation`. Code/contract tests PASS. |
| **2. Story creation** | Authorized, persisted draft with source provenance (`newsroom_create_story`) | `BLOCKED` | `newsroom_create_story` RPC exists on staging (`13` non-legacy stories exist historically), but live execution requires active Reporter/Editor session + Owner write authorization; DEF-006 migration `20261102160000` pending on staging. |
| **3. Assignment** | Correct ownership and server-enforced access (`story_assignments`, `newsroom_create_assignment`, `newsroom_progress_assignment`) | `BLOCKED` | Staging `story_assignments` count = `0`; `test:ht-nr03` (`16/16` PASS) verifies contract/UI locally; pending migration `20261107130000` hardens null-actor/session bounds on `newsroom_progress_assignment`. |
| **4. Submission** | Valid workflow transition and durable record (`newsroom_transition_story` → `Submitted`) | `BLOCKED` | `3` historical Submitted drafts present in staging DB; live transition requires authorized session & Owner UAT authorization. `test:ht-nr02` (`18/18` PASS) proves transition logic locally. |
| **5. Editorial review** | Authorized Editor review, comment/revision evidence (`newsroom_record_review`, `newsroom_request_story_changes`) | `BLOCKED` | `0` active `Editor-in-Chief` staff profiles in staging (`307` revoked); `33` historical `story_reviews` and `47` `story_revisions` exist. `test:ht-nr02b` (`12/12` PASS) verifies review queue locally. |
| **6. Publisher approval** | Correct publishing authority and Premium classification (`story.publish`, `premium.assign`) | `BLOCKED` | `2` active `Publisher / Owner` profiles exist, but live staging publish writes are prohibited without explicit Owner UAT authorization (`HOLD_RELEASE`). |
| **7. Publication** | Persisted approved status and canonical record (`status='publish'`, `workflow_status='Published'`, `promoteReaderBoundStoryMedia`) | `BLOCKED` | `8` historical native test stories in DB confirm schema & promotion flow, but all 8 match `isSuspectedTestStory` (`[UAT04B]`, `[UIAT-01]`, `AG06`) and are intentionally filtered from Reader home feed. |
| **8. Public Reader** | Authorized story visible through actual Reader service (`newsroom_public_published_stories`, `ag05_public_feed_documents`) | `PASS` (Read-Only) / `BLOCKED` (New Live Story) | Read-only staging Reader RPCs (`newsroom_public_published_stories` -> 5 rows, `ag05_public_feed_documents` -> HTTP 200) and `test:migrated-corpus` (`14/14` PASS) work end-to-end; live delivery of a *newly* created Reporter story is `BLOCKED` pending Stages 1–7. |
| **9. Revision / correction** | Controlled subsequent revision and audit (`story_revisions`, `story_corrections`, `audit_logs`) | `BLOCKED` | `47` `story_revisions` and `7,989` `audit_logs` confirm ledger tables exist (`0` `story_corrections`); live E2E test requires authorized session + Owner UAT approval. |
| **10. Unauthorized access** | Explicit denial for invalid roles/sessions | `PASS` | Verified live: `GET /rest/v1/stories` → `401` (`42501`), `POST /rest/v1/rpc/newsroom_current_context` → `401` (`42501`), `GET /auth/v1/user` → `401`; Playwright `/studio`, `/studio/stories`, `/studio/staff-roles`, `/studio/finance` → fail-closed lock screens (`390px` & `1280px`); `/owner-preview/studio/finance?persona=reporter` → `WORKSPACE RESTRICTED`; `api/preview-barrier.js` → `403 PREVIEW_MUTATION_BLOCKED`. |

---

## 4. Seven-Domain Newsroom Module Acceptance Matrix

| Domain | Modules Covered | Code & Regression Suite | Browser Preview (`390px` & `1280px`) | Staging Unauth Boundary | Overall Domain Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. My Work** | Inbox, Assignments, Create/Edit, My Expenses | `PASS` (`test:ht-nr02` 18/18, `test:ca01-communications` 10/10) | `SAMPLE_ONLY` (`PASS` on Reporter & Owner Today + Story Workspace) | `PASS` (`/studio` fail-closed) | `SAMPLE_ONLY` (live staging `BLOCKED` on 0 Reporter & auth) |
| **2. Editorial** | Review Queue, Stories, Planning, Calendar, Live, Video, Media, Desks, Breaking, Authors, AI Citations | `PASS` (functional assertions across `02b/03/03b/04a/05a/05b/05c/05d/07`; note clean-repo guard on `05b/05c/05d`) | `SAMPLE_ONLY` (`PASS` on Editor Review Queue) | `PASS` (`/studio/stories` fail-closed `SERVER AUTHORITY REQUIRED`) | `SAMPLE_ONLY` (live staging `BLOCKED` on 0 Editor/Reporter & 2 migrations) |
| **3. Audience & Marketing** | Social, Newsletters, Push Alerts, WhatsApp, Audience, Search & Growth | `PASS` (`06a` 14/14, `06b` 25/25, `06c` 25/25, `06d` 15/15, `07` 8/8) | `SAMPLE_ONLY` (`PASS` on Newsletter Desk; sends disabled) | `PASS` (`test:staging` push RPCs/tables fail closed `401`/`403`) | `SAMPLE_ONLY` (external sends disabled; staging auth required) |
| **4. Commercial** | Advertising, Orders, Subscribers, Premium | `PASS` (`test:premium-hospaz` 12/12, `test:nm05-premium-live` 2/2) | `SAMPLE_ONLY` (`PASS` on Advertising & Premium Desks; Reporter denied) | `PASS` (HOSPAZ RPC public read; Paynow live disabled) | `SAMPLE_ONLY` (staging Commercial Manager has 0 active GoTrue session) |
| **5. Finance & Accounting** | Finance Overview, Invoices, AR Aging, Payments, Expenses, Statements, Customers | `PASS` (server separation-of-duties RPCs & immutable ledger deployed on DB) | `SAMPLE_ONLY` (`PASS` on Finance Overview; Reporter denied `WORKSPACE RESTRICTED`) | `PASS` (`/studio/finance` fail-closed `SERVER AUTHORITY REQUIRED`) | `SAMPLE_ONLY` (staging Finance Manager has 0 active GoTrue session) |
| **6. Publisher / Executive** | Executive Dashboard, Homepage Curation, Analytics, Moderation | `PASS` (`test:ht-nr04a` 18/18, `test:ht-nr04b` 17/17) | `SAMPLE_ONLY` (`PASS` on Owner Today & Homepage Curation) | `PASS` (`/studio` fail-closed) | `SAMPLE_ONLY` (live staging UAT publish held pending Owner auth) |
| **7. Administration** | Staff & Roles (RBAC), Settings, Audit Trail | `PASS` (`test:ht-nr08` 14/14, `test:identity-security` 11/11) | `SAMPLE_ONLY` (`PASS` on Staff & Roles RBAC) | `PASS` (`/studio/staff-roles` fail-closed `SERVER AUTHORITY REQUIRED`) | `SAMPLE_ONLY` (migration `20261107130000` unapplied on staging) |
