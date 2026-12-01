# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R2` — WATERTIGHT INTEGRATION AND CERTIFICATION RECEIPT

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01`  
**Controlling Issues:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147) (Programme), [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) (G2 Dependency), [`#154`](https://github.com/kudzimusar/htp-zw/issues/154) (G3 Current Workstream)  
**Isolated Worktree / Local Branch:** `/Users/shadreckmusarurwa/Project AI/htp-zw-g3-r2` (`local/ht-mvp-g3-client-integrated-preview-01-r2`)  
**Remote PR #159 HEAD (Untouched):** `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`  
**Verified R2 Application Code SHA:** `94ef3704324b86c730d9fbb3a55910f393d01630` *(before R2 documentation commit re-seal)*  
**Disposition / Recommended Decision:** **`READY_FOR_OWNER_PROTECTED_PREVIEW_AUTHORIZATION`**  

---

## 1. Header & Verdict

- **Workstream:** `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R2` (Exact-source convergence, Phase A–H remediation & local Preview artifact certification).
- **Release Gate Discipline:** Release remains **`HOLD_RELEASE`**. Zero remote pushes, zero PR merges, zero Vercel deployments, zero staging DB migrations/DML writes, zero Paynow LIVE activation, and zero self-certification of G2 or G3 were performed.
- **Honest Central Acceptance Answer:**
  - *Read-only retrieval & fail-closed public Reader delivery:* **YES (`PASS`)** on live Supabase staging `bzuvntbkevvuhfhqhkua` (`13/13` Data API probes, `7/7` Cloudflare magic-byte decoded, `78/78` LR03 responsive routes, `0` HTTP 402s).
  - *Authenticated multi-role Newsroom workflow (`Reporter -> Editor -> Publisher -> Reader`):* **`BLOCKED_G2_OPERATIONAL_PREREQUISITES`** under Issue `#152` (2 unapplied SQL migrations `20261102160000` & `20261107130000`, `0` active Reporter / `0` active Editor-in-Chief staff profiles, and Owner write authorization required).

---

## 2. Executive Summary & Progress Accounting (`NOT_BASELINED`)

- **Approved Baseline Progress:** **`NOT_BASELINED`**. Per [`HT-MOD-AGENT-PROGRESS-LEDGER.md`](../../governance/HT-MOD-AGENT-PROGRESS-LEDGER.md), Issue `#147` defines six sequential gates (`G1`–`G6`), not a weighted percentage denominator. No percentage is invented here.
- **Gate Status Summary:**
  - **G1:** Historically accepted engineering candidate (`PR #149`, Draft/unmerged).
  - **G2:** **`BLOCKED`** (`PR #153` Draft; `23 PASS / 0 FAIL / 7 BLOCKED / 0 Owner-deferred` canonical UAT register preserved; dependency packet delivered in [`R2-G2-DEPENDENCY-CONTRACT.md`](R2-G2-DEPENDENCY-CONTRACT.md)).
  - **G3 (Current Workstream):** Source remediation A1–A3 complete (`94ef3704`), Preview artifact built & verified (`49/49` G3 security PASS, `READY_FOR_OWNER_DEPLOYMENT_AUTHORIZATION`), awaiting independent exact-head source review (`@11-eleven-skm`) after Owner push consent, while full G3 exit remains gated on G2 (`#152`).
  - **G4 / G5 / G6:** **OFF / HELD** (commerce disabled, web cutover held, native stores held).

---

## 3. Traceable Acceptance Matrix

| REQUIREMENT | GATE | CODE PATH | TEST | SOURCE SHA | ENVIRONMENT | EVIDENCE | RESULT | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A1. 8-state staging connectivity & authority separation** | G3 | [`connectivity.ts`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/apps/mobile/src/platform/connectivity.ts), [`models.ts`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/apps/mobile/src/domain/models.ts) | `g3-connectivity-boundary.test.mjs` (`11/11`) + `probe-staging-connectivity.mjs` (`13/13`) | `94ef3704` | Node + Live Staging `bzuvntbkevvuhfhqhkua` | [`connectivity.ts`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/apps/mobile/src/platform/connectivity.ts), [`r2-connectivity-probe.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-connectivity-probe.json) | `PASS` | None | G3/G5 Specialist |
| **A2. Cloudflare media byte/MIME + magic-byte decode + 6 negative paths** | G3 | [`run-lr03-six-width-uat.mjs`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/owner-uat/run-lr03-six-width-uat.mjs) | `g3-r2-integration-certification.test.mjs` (`2/2` media suites, `6` cases) + Live LR03 (`7/7` CF) | `94ef3704` | Live Cloudflare CDN + Chromium `:8097` | [`r2-lr03-results.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-lr03-results.json) | `PASS` | None (`3` pending image leads quarantined `HT-FB-002`) | G3/G5 + Owner (`HT-FB-002`) |
| **A3. Studio `390px` & `768px` header overlap/clip fix** | G3 | [`Studio.tsx`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/apps/mobile/src/ui/Studio.tsx#L251-L499) | `ht-ux-conv-01-dashboard-workspace.test.mjs` (`15/15`) + Playwright DOM bounds check (`390/768/1280px`) | `94ef3704` | Chromium `.vercel/output` `:8097` | [`390px-studio-stories-denied.png`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/screenshots-r2/390px-studio-stories-denied.png), [`768px-studio-stories-denied.png`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/screenshots-r2/768px-studio-stories-denied.png) | `PASS` (`0` overlap, `0` clip) | None | G3/G5 Specialist |
| **A4. Exact diff from PR #159 `955e62ee` in isolated tree** | G3 | `6` modified/added code+test files | `git diff --stat 955e62ee..94ef3704` | `94ef3704` | Isolated worktree `htp-zw-g3-r2` | Section 4 below + [`README.md`](README.md) | `PASS` | Push auth to publish PR | Owner |
| **B. Newsroom runtime authority (`api/newsroom.js`) + G2 dependency handoff** | G2 / G3 | [`api/newsroom.js`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/api/newsroom.js), `security.ts`, `staging.ts`, `newsroom-*.ts` | `g3-r2-integration-certification.test.mjs` (`7/7` non-preview subtests) + SQL inventory | `94ef3704` | Node HTTP mock + Live Supabase Read-Only | [`R2-G2-DEPENDENCY-CONTRACT.md`](R2-G2-DEPENDENCY-CONTRACT.md) | `PASS` (runtime code) / `BLOCKED` (live G2) | `AUTH-01` (`2` SQL migrations), `AUTH-02` (`0` Reporter/Editor), `7` G2 UAT cases | Owner + G2 Specialist (`#152`) |
| **C. 10-stage editorial workflow acceptance (`Reporter -> Reader`)** | G2 / G3 | `newsroom_create_story`, `save_story`, `transition_story`, `promoteReaderBoundStoryMedia`, `ag05_*` | Stages `8` (read-only) & `10` (negative denial) verified live; unit suites `ht-nr02..08` pass | `94ef3704` | Live Staging + Mock/Unit | [`R2-G2-DEPENDENCY-CONTRACT.md`](R2-G2-DEPENDENCY-CONTRACT.md) §3–§4 | Stages `8` & `10` `PASS`; Stages `1–7, 9` `BLOCKED` | `AUTH-01`, `AUTH-02`, `AUTH-03` | Owner + G2 (`#152`) |
| **D. Content freshness & `HT-FB-001` / `HT-FB-002` packets** | G2 / G3 / G5 | [`source-parity.ts`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/apps/mobile/src/services/source-parity.ts), `scripts/editorial/*.mjs` | `p0-*.test.mjs` (`166/166`), `source-parity` (`37/37`), live WP probe (`id=33947`, `2026-11-28`) | `94ef3704` | Live WP REST + Staging DB + Reader UI | [`R2-CONTENT-FRESHNESS-PACKET.md`](R2-CONTENT-FRESHNESS-PACKET.md) | `PASS` (archival guardrail) / `BLOCKED` (Nov feed auth) | `HT-FB-001` (`HT_P0_EDITORIAL_CLASSIFICATION_FILE`) + `HT-FB-002` (`3` leads) | Owner / Publisher (`D-03`, `D-07`) |
| **E. PR #159 vs PR #160 consolidation & G2/G4/G6 compatibility** | G1–G6 | Git ancestry `4fa9768a..955e62ee`, `4fa9768a..68473405` | `comm -12` (`0` overlap) + `git merge-tree --write-tree` (exit `0`) | `955e62ee` vs `68473405` | Local Git objects | [`R2-PR159-PR160-RECONCILIATION.md`](R2-PR159-PR160-RECONCILIATION.md) | `PASS` | Owner consent before rebase/merge | Owner |
| **F. Reader 6-width, Edge CSP, Newsroom 7-domain & Search verification** | G3 / G5 | `apps/mobile/dist`, `.vercel/output`, `vercel.json`, `api/public.js` | LR03 `78/78`, Edge Lab `14/14`, Demo `66/78` (`12` `?persona=` React `#418`), `677/677` + `188/188` + `36/36` | `94ef3704` | Chromium `.vercel/output` `:8097` + Node | [`r2-lr03-results.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-lr03-results.json), [`r2-browser-demo-results.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-browser-demo-results.json), [`r2-g5-edge-lab.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-g5-edge-lab.json) | `PASS` (Reader/Edge/Security); Note `#418` (`?persona=`) & RN-Web `headingCount=0` | `5` env-guard failures (`ht-nr05b/c/d`), `55432` offline Postgres (`tests/database`), `?persona=` `#418` | G3/G5 Specialist |
| **G. Immutable local Preview artifact (`vercel build` + sealed barrier + manifest)** | G3 | `.vercel/output`, `.vercel/package-manifest.json`, `api/preview-barrier.js` | `package-preview-artifact`, `verify-vercel-manifest`, `g3-compiled/isolated/tamper` (`49/49`) | `94ef3704` (+ final HEAD re-seal) | Local zero-secret Vercel build | [`R2-PREVIEW-ARTIFACT-MANIFEST.md`](R2-PREVIEW-ARTIFACT-MANIFEST.md) | `PASS` (`READY_FOR_OWNER_DEPLOYMENT_AUTHORIZATION`) | Owner deploy authorization (`AUTH-05`) | Owner |
| **H. Independent exact-head review readiness** | G3 | Full R2 package & clean local branch | Secret scan + clean `git status` + final re-seal | Final R2 HEAD | Isolated tree `htp-zw-g3-r2` | This receipt & package | Ready for review (not self-certified) | Owner push auth + `@11-eleven-skm` review | Owner + `@11-eleven-skm` |

---

## 4. Git Source Custody & Exact Diff vs Remote PR #159 (`955e62ee`)

- **Primary Checkout Untouched:** `/Users/shadreckmusarurwa/Project AI/htp-zw` remains on `local/ht-mvp-g3-client-integrated-preview-01` (`2a1f8ad7`) with Owner's original untracked UAT files untouched (`HT-MVP-G3-LOCAL-FIRST-UAT-2026-11-20.md`, `lr03-results.json`, `lr03-screenshots/`). Running Expo server (`PID 83348` on `:8091`) remained untouched.
- **R2 Worktree:** `/Users/shadreckmusarurwa/Project AI/htp-zw-g3-r2` on branch `local/ht-mvp-g3-client-integrated-preview-01-r2`.
- **Commit Lineage From PR #159 (`955e62ee`):**
  1. `2a1f8ad7`: R1 local integration remediation + evidence package (`HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01`)
  2. `54d55898`: R2 Phase A hardening (`connectivity.ts`, `models.ts`, `Studio.tsx`, `run-lr03-six-width-uat.mjs`, `g3-connectivity-boundary.test.mjs`, `tests/g3-r2-integration-certification.test.mjs`)
  3. `94ef3704`: Extend `Studio.tsx` `compactHeader` to `width < 1024` + `narrowMobile` `< 480` fit + expanded `verify-reader-newsroom-demo.mjs` header-bounds & SEO assertions
- **Source Files Modified Outside `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/`:**
  - `apps/mobile/src/domain/models.ts` (`+16` / `-0` lines)
  - `apps/mobile/src/platform/connectivity.ts` (`+216` / `-36` lines)
  - `apps/mobile/src/ui/Studio.tsx` (`+43` / `-15` lines)
  - `apps/mobile/tests/g3-connectivity-boundary.test.mjs` (`+324` / `-0` lines)
  - `docs/owner-uat/run-lr03-six-width-uat.mjs` (`+163` / `-33` lines)
  - `tests/g3-r2-integration-certification.test.mjs` (`+255` / `-0` lines, new file)

---

## 5. Phase A Remediation Proof (A1, A2, A3)

- **A1 Staging Connectivity (`connectivity.ts` + `models.ts`):** `classifyConnectivityError` + injectable `checkStagingConnectivity(deps?)` explicitly distinguish all 8 required conditions: (1) `configured`/`misconfigured` project ref mismatch (`gcdohgbmqhqwydgaxrcr` rejected), (2) `auth_reachable`, (3) `invalid_credentials` (`401 Invalid API key`), (4) `provider_quota_402` (`402` / `exceed_cached_egress_quota`), (5) `network_unavailable` (`fetch failed`, `AbortError`, `ECONNREFUSED`), (6) expected anonymous direct `stories` denial (`42501`/`401`/`403` never conflated with an outage) vs `direct_table_exposed`, (7) `data_api_and_public_rpc_reachable` with explicit warning (`does not prove privileged Newsroom access`) vs `rls_or_capability_error`, and (8) `authenticated_role_required` (`authorityNote`). Tested 11/11 PASS (10 deterministic boundary tests + 1 live staging test).
- **A2 Cloudflare Media Image Decoding (`run-lr03-six-width-uat.mjs`):** Handles Cloudflare Pages `HEAD` omitting `Content-Length` via `GET` byte-length fallback AND verifies binary JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), or WebP (`RIFF....WEBP`) headers via `hasValidImageMagicBytes()` plus minimum size check and Chromium `naturalWidth > 0 && naturalHeight > 0` reporting. Negative test coverage verifies: genuine `404` (`http_status_error`), wrong MIME `text/html` (`wrong_mime_type`), zero-length (`zero_length_object`), network failure (`network_error`), corrupted JPEG ASCII garbage (`corrupted_image_bytes`), plus `HEAD` missing `Content-Length` positive path.
- **A3 Studio `390px` & `768px` Header Fix (`Studio.tsx`):** Fixed both the originally reported `390px` header overlap AND a newly caught `768px` tablet `searchPlaceholder` wrapping collision (`breakpoints.tablet = 768` had activated desktop full search bar on `768px`!) plus `390px` right-edge clipping of `🔔`/avatar. Visual inspection of regenerated `screenshots-r2/390px-studio-stories-denied.png`, `768px-studio-stories-denied.png`, and `1280px-studio-stories-denied.png` confirms zero collisions, zero text wrapping, and zero clipped controls across all 3 widths (`overlap=0`, `clip=0`).

---

## 6. Phase B Runtime Authority & G2 Dependency Handoff

Provided in full in [`R2-G2-DEPENDENCY-CONTRACT.md`](R2-G2-DEPENDENCY-CONTRACT.md) §1–§2:
- `api/newsroom.js` security verified across 7 non-preview boundary tests (missing/mismatched CSRF `403`, cross-origin `403`, unauthenticated `401`, stale/revoked session `401` + cookie clear `Max-Age=0`, internal `500` masking, unconfigured `503` masking).
- Issue `#152` G2 blockers explicitly itemized: `112` applied migrations (tip `20261101235919`), **2 unapplied local migrations** (`20261102160000`, `20261107130000`), **`0` active Reporter / `0` active Editor-in-Chief**, and exact **7 canonical blocked UAT cases** (`UAT-R05`, `UAT-J01`, `UAT-J02`, `UAT-J04`, `UAT-E01`, `UAT-E02`, `UAT-A03`).

---

## 7. Phase C 10-Stage Editorial Acceptance Contract

Provided in full in [`R2-G2-DEPENDENCY-CONTRACT.md`](R2-G2-DEPENDENCY-CONTRACT.md) §3–§4 covering every stage (`1. Reporter Sign-In` → `10. Unauthorized/Stale Denial`) across all 8 required columns (`Role | UI Route | RPC/API | Expected DB State | Audit Entry | Failure Mode | Verification Proof`) plus an executable G2 runbook upon `AUTH-01`–`AUTH-03`.

---

## 8. Phase D Content Freshness & `HT-FB-001` / `HT-FB-002` Packets

Provided in full in [`R2-CONTENT-FRESHNESS-PACKET.md`](R2-CONTENT-FRESHNESS-PACKET.md):
- Quantifies 71-day gap between live `healthtimes.co.zw` WordPress (`id=33947` on `2026-11-28T18:53:26`) and staged WP archive (`5,166` public posts ≤ `2026-02-12`, `571` `premium_marker_review` ≤ `2026-09-18`, where PR `#160` continuity tooling noted `457` false positives from `classic-editor-remember`).
- Supplies exact Owner schema & CLI steps for `HT_P0_EDITORIAL_CLASSIFICATION_FILE` (`HT-FB-001`) and quarantine ledger for the 3 pending image leads (`HT-FB-002`).

---

## 9. Phase E PR #159 vs PR #160 Consolidation & Compatibility

Provided in full in [`R2-PR159-PR160-RECONCILIATION.md`](R2-PR159-PR160-RECONCILIATION.md):
- Common merge-base `4fa9768a`. PR #159 changed `22` files; PR #160 added `17` purely new files (`A` only); R2 modified/added `6` code+test files + docs under `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/`.
- **`0` overlapping files**, **`0` SQL migration collisions**, and **`git merge-tree --write-tree` exits cleanly (`0` conflicts)** while preserving all R7, CSP, and Preview isolation guards and keeping G4 LIVE payments OFF and G6 store release HELD.

---

## 10. Phase F Full Watertight Test Battery (Executed on Final Code Commit `94ef3704`)

| Suite / Command | Scope | Pass / Total | Status | Notes |
| :--- | :--- | ---: | :--- | :--- |
| `npm --prefix apps/mobile run typecheck` | Full `@healthtimes/mobile` TS compilation | `0` errors | `PASS` | Clean after `Studio.tsx` final edit |
| `g3-connectivity-boundary.test.mjs` + `ht-ux-conv-01-dashboard-workspace.test.mjs` + `g3-r2-integration-certification.test.mjs` | A1 8-state connectivity + Studio UX + A2 Cloudflare negative paths + `api/newsroom.js` boundary | `29 / 29` | `PASS` | `0` skips |
| `g3-compiled-artifact-security.test.mjs` + `g3-isolated-preview-security.test.mjs` + `g3-manifest-verification-tamper.test.mjs` | Compiled `.vercel/output` handlers, isolation, tamper & bundle allowlist (`DEF-G3-02/04/05`) | `49 / 49` | `PASS` | Freshly rebuilt R2 `.vercel/output` at exact SHA |
| `g5-web-edge.test.mjs` + `g5-commerce-disabled.test.mjs` + `g5-newsletter-contract.test.mjs` + `tests/p0-*.test.mjs` | Public web edge, Commerce OFF, Newsletter & P0 editorial sync/manifest/sanitizer | `188 / 188` | `PASS` | `0` skips |
| `staging-connectivity` + `identity-security` + `ca01-communications` + `ht-nr04..16` + `owner-preview` + `g5-*` + `p0-*` + `public-media-origin` + `source-parity*` + `r7-b2` + `reader-*` + `search-ranking` + `ui-wf*` + `ui03-*` + `migrated-corpus` + `article-content` + `content-contracts` + `foundation` | Live staging Read-Only, Newsroom OS modules, Owner Preview & Reader discovery | `677 / 677` | `PASS` | `0` HTTP 402s on live staging tests |
| `phase12-authority.test.mjs` (from `apps/mobile`) | Universal Reader & Newsroom split | `2 / 2` | `PASS` | Note: expects `cwd=apps/mobile` |
| `native-certification` + `reader-product` + `ui-nr-native-context` + `ui-nr-native-discovery` | Native build config, persistent Reader & live native feed/context RPCs | `45 / 45` | `PASS` | `0` failures |
| `staging-egress-control` + `client-readiness-security` + `fail-closed-harness` + `icr05b-session-negative` + `g5-preview-verify-selftest.mjs` | CI mirror, zero secret leak, harness & 3-mode G5 replica | `36 / 36` + `3 / 3` modes | `PASS` | `0` failures |
| `g5-edge-lab.mjs --allow-media-origin https://healthtimes-media.pages.dev` | Compiled CSP + live Cloudflare CDN + `api/public.js` in Chromium | `14 / 14` checks true | `PASS` | `0` CSP violations, `0` page errors |
| `probe-staging-connectivity.mjs` | Live Staging PostgREST/Auth/Storage + Cloudflare + WP REST | `13/13` DB, `7/7` CF | `PASS` | `historical402Cleared: true` |
| `ht-nr02*` + `ht-nr03*` + `ht-nr05b/c/cb/d/db` + `ht-nr06a` | Editorial create/save/review/planning/media/video/live/social | `182 / 187` | `FAIL` (env guard) | `182` functional assertions PASS; **only** `5` failures are hardcoded `primaryRepo` clean-repo check on `/Users/shadreckmusarurwa/Project AI/htp-zw` containing Owner's untouched untracked UAT files |
| `tests/product-defects/uat-r02-r03-physical-e2e.test.mjs` + `uat-r02-j02-remediation.test.mjs` | Physical E2E DEF-003/DEF-006 + source regex + DB `55432` | `5 / 7` | `FAIL` (env + DEF-003 regex) | Local ephemeral Postgres `55432` not running + pre-existing `DEF-003` pushState source regex check |
| `tests/database/*.test.mjs` (`7` suites) | CI Ephemeral Local Postgres (`127.0.0.1:55432`) SQL integration | `1` pass / `55432` refused | `FAIL` (env precondition) | Requires running CI ephemeral Postgres container on port `55432` (`NOT_RUNNING` locally) |

---

## 11. Reader, Accessibility, SEO/Canonical & Search Results (`94ef3704` `.vercel/output` on `:8097`)

- **LR03 Six-Width Reader & Cloudflare Decoding ([`r2-lr03-results.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-lr03-results.json)):** **`78/78` PASS** (`279`, `360`, `390`, `768`, `1280`, `1920px` × 13 routes; `0px` overflow, `0` broken images, `0` CSP violations, `0` page errors) + **`7/7` Cloudflare media PASS** with magic-byte JPEG/PNG validation & Chromium `naturalWidth > 0`.
- **Expanded 3-Width Reader/Studio/Preview Browser Matrix ([`r2-browser-demo-results.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-browser-demo-results.json)):** **`66/78` PASS (`12` FAIL)** across `390px`, `768px`, and `1280px`:
  - **Passed Clean (`66/66`):** All `11` Reader routes, all `4` Fail-Closed `/studio*` routes, and all `7` non-query `/owner-preview/studio*` routes across all 3 widths passed with `overflow=0px`, `headerOverlaps=[]`, `headerClippedRight=[]`, `brokenImgsCount=0`, `missingAltCount=0`, `cspViolationsCount=0`, `pageErrorsCount=0`.
  - **Honest Failure / Telemetry Disclosures (`0` Fake-Green Masking):**
    1. **12 `?persona=` Hydration Warnings (`Minified React error #418`):** Navigating directly to `/owner-preview/studio?persona=reporter` or `?persona=editor` on static-exported HTML emits React `#418` mismatch (`pageErrorsCount: 1`) during initial paint because static HTML pre-renders the default `owner` persona before parsing the query string, then recovers immediately to display the target persona & `WORKSPACE RESTRICTED`.
    2. **Semantic Headings (`headingCount: 0`):** React Native Web renders `<Text>` titles without `h1`/`h2`/`role="heading"` across `Layout.tsx` & `Studio.tsx`, so DOM query `h1, h2, [role="heading"]` returned `0` (while `keyboardActiveTagAfterTab` moved cleanly to `BUTTON`/`INPUT` and all images had `alt` attributes).
- **SEO & Canonical Metadata:** Verified on `RouteSeoHead` & `ArticleSeoHead` routes (e.g., `/`: title `"HealthTimes"`, canonical `"https://healthtimes.co.zw/"`, robots `"index,follow"`; `/article/...` canonical points to preserved WordPress path; `/search`, `/saved`, `/my` mark `noindex`), plus `g5-edge-lab.mjs` verified `robots.txt`, `/sitemap.xml`, `/feed`, and `/wp-content/uploads/*` `301`.
- **Search Verification ([`r2-search-audit.json`](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw-g3-r2/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/r2-search-audit.json)):** Query `"Zimbabwe"` matches published articles (`articlesMatched: true`); Authors query `"Gwarisa"` matches `"Michael Gwarisa"` (`authorsValidMatched: true`).

---

## 12. Newsroom 7-Domain & Persona Separation Results

- **Authentic Staging Negative Boundary (`/studio/*`):** **`PASS`** across `390px`, `768px`, and `1280px` (`Protected Newsroom Studio`, `SERVER AUTHORITY REQUIRED`).
- **Owner Visual Preview 7 Domains (`/owner-preview/studio/*`):** **`SAMPLE_ONLY`** watermark (`OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED`) verified visually and programmatically across all 7 domains (`My Work`, `Editorial`, `Audience`, `Commercial`, `Finance`, `Executive`, `Administration`) and Reporter → Finance `WORKSPACE RESTRICTED`.
- **Authentic Live Staging E2E:** **`BLOCKED`** on Issue `#152` G2 operational prerequisites.

---

## 13. Phase G Immutable Local Preview Artifact Manifest

Documented in [`R2-PREVIEW-ARTIFACT-MANIFEST.md`](R2-PREVIEW-ARTIFACT-MANIFEST.md):
- Built & sealed offline (`env -u VERCEL_TOKEN CI=1`, `source-parity`, `OWNER_PREVIEW=1`, `https://healthtimes-media.pages.dev`) into `.vercel/output` (`199` files, aggregate digest `229ecb18f6e29f0026147de79a86ca0e84056103df2522b3639c625d44ebfc16` at code SHA `94ef3704`, re-sealed on final doc HEAD SHA in Step 7).
- `api/preview-barrier.js` (`1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418`) seals `newsroom.func`, `communications.func`, and `commerce.func` (`403 PREVIEW_MUTATION_BLOCKED`), with `public.func` preserved intact (`49/49` G3 compiled/isolated/tamper PASS).

---

## 14. Client Demonstration Route Map & Truth Labels

Provided in [`CLIENT-WALKTHROUGH.md`](CLIENT-WALKTHROUGH.md) with explicit **`VERIFIED LIVE`**, **`VERIFIED READ-ONLY`**, **`SAMPLE VISUAL PREVIEW`**, **`BLOCKED AUTHENTIC WORKFLOW`**, and **`NOT TESTED`** classifications.

---

## 15. Live Infrastructure & `$0`-First Cost Posture

- **Supabase Staging (`bzuvntbkevvuhfhqhkua`):** `ACTIVE_HEALTHY`, Free tier, Postgres `17.11.0.003`, **`13/13` live probes PASS**, historical HTTP `402` cleared; Cloudflare CDN offload verified in `.vercel/output/static` (`public-media-mirror.sh verify`). (Legacy `gcdohgbmqhqwydgaxrcr` unused.)
- **Cloudflare Pages (`healthtimes-media.pages.dev`):** Free tier, **`7/7` PASS** with JPEG/PNG magic-byte decode.
- **Vercel Projects:** `healthtimes-client-preview` & `healthtimes-staging` untouched (`302` SSO protection); `vercel curl` never invoked (`0` persistent bypass secrets created). Total added spend: **`$0`**.

---

## 16. Pending Owner Authorizations & Blockers

1. **AUTH-01 (G2 Schema):** Pre-backup + apply pending `20261102160000` & `20261107130000` migrations on `bzuvntbkevvuhfhqhkua`.
2. **AUTH-02 (G2 Staff):** Publisher invites & activates 1 Reporter + 1 Editor-in-Chief via `/studio/staff-roles`.
3. **AUTH-03 / UAT-A03 / UAT-R05 (G2 UAT):** Authorize supervised 10-stage editorial UAT, 1 non-dispatching `contact_segments` row, and `UAT-R05` audio decision.
4. **AUTH-04 (`HT-FB-001` / `HT-FB-002`):** Supply `HT_P0_EDITORIAL_CLASSIFICATION_FILE` & media rights clearance for 3 quarantined leads + historical `571` WP review (`D-03`/`D-07`).
5. **AUTH-05 (Protected Client Preview Deploy):** Authorize publishing sealed `.vercel/output` artifact to `healthtimes-client-preview` (with SSO + `preview-barrier.js` intact) & decide on non-secret CP5 vars (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `HEALTHTIMES_MEDIA_BASE_URL`).
6. **AUTH-06 (Source Custody):** Authorize non-force push of PR #159 + `@11-eleven-skm` exact-head review, then rebase PR #160 onto PR #159.

---

## 17. Security, Confidentiality & Rollback Attestation

- Zero `service_role` keys, `sb_secret` strings, user passwords, PII, or bypass tokens exist anywhere in client bundles or committed R2 artifacts.
- `127/127` public staging tables remain RLS-enabled; server authority barriers hold across PostgREST, GoTrue, `api/newsroom.js`, `api/preview-barrier.js`, and `/studio/*`.
- **Rollback:** Local branch isolated to `local/ht-mvp-g3-client-integrated-preview-01-r2` inside worktree `htp-zw-g3-r2`; PRs `#159`/`#160`/`#161` and original checkout `htp-zw` remain untouched.

---

## 18. Exact Next Authorized Action & Final Recommendation

**Recommended Final Decision:** **`READY_FOR_OWNER_PROTECTED_PREVIEW_AUTHORIZATION`**  
*(While transparently noting that full live multi-role editorial completion under Issue `#147`/`#152` remains **`BLOCKED_G2_OPERATIONAL_PREREQUISITES`** pending `AUTH-01`–`AUTH-04`, and remote PR source acceptance awaits Owner push authorization + independent exact-head `@11-eleven-skm` review.)*

**Single Highest-Priority Next Action for the Owner:**
1. Authorize **publishing PR #159 + R2 (`local/ht-mvp-g3-client-integrated-preview-01-r2`)** for independent `@11-eleven-skm` source review and authorize **deploying the sealed Preview artifact to `healthtimes-client-preview` (`AUTH-05`)** for the client demonstration; **or** in parallel for live Newsroom UAT, authorize **`AUTH-01`–`AUTH-03`** against `bzuvntbkevvuhfhqhkua` under the runbook in [`R2-G2-DEPENDENCY-CONTRACT.md`](R2-G2-DEPENDENCY-CONTRACT.md).
