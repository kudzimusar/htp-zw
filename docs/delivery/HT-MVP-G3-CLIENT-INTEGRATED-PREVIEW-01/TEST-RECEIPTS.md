# HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Test Receipts & CI Failure Classification

**Execution Branch:** `local/ht-mvp-g3-client-integrated-preview-01` (from `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`)  
**Verification Date:** 29 November 2026  
**Honest Reporting Rule:** All suites were executed after final code edits. Pre-existing environment-precondition failures (`git status` dirty-repo guard, stale local `.vercel/output` / `dist` SHA checks, and unstarted local Postgres `55432`) are reported transparently without modification or fake-green overrides.

---

## 1. TypeScript, Live Staging & Connectivity Suites (After Final Edit)

| Command | Scope | Pass / Total | Status | Notes |
| :--- | :--- | ---: | :--- | :--- |
| `npm --prefix apps/mobile run typecheck` | Full `@healthtimes/mobile` TS compilation | `0 errors` | `PASS` | Clean after `connectivity.ts` edit |
| `npm --prefix apps/mobile run test:staging` | Live `bzuvntbkevvuhfhqhkua` Auth, PostgREST, Storage, Push JWT fail-closed | `6 / 6` | `PASS` | `0` HTTP 402s (Nov 20 quota block cleared) |
| `npm --prefix apps/mobile run test:migrated-corpus` | Live staging migrated-corpus RPCs, Premium `33190` fail-closed, CP5 routing | `14 / 14` | `PASS` | `0` HTTP 402s |
| `npm --prefix apps/mobile run test:premium-hospaz` | Live `ag05_hospaz_direct_ad_preview` & Premium paywall enforcement | `12 / 12` | `PASS` | `0` HTTP 402s |
| `npm --prefix apps/mobile run test:source-parity` | Source-parity Reader, author attribution (`R7-B2`), 7 Supabase Storage `HEAD` probes | `37 / 37` | `PASS` | All 7 Supabase Storage mirror `HEAD` probes returned `HTTP 200` |
| `npm --prefix apps/mobile run test:identity-security` | Auth persistence, server-only capabilities, anonymous table denial | `11 / 11` | `PASS` | `staff_profiles` fails closed cleanly |
| `npm --prefix apps/mobile run test:nm05-premium-live` | Live NM-05 Premium entitlement & boundary verification | `2 / 2` | `PASS` | `0` HTTP 402s |
| `npm --prefix apps/mobile run test:ht-nr05c:staging` | Staging Video Desk contract verification | `1 / 1` | `PASS` | `0` HTTP 402s |
| `node --test apps/mobile/tests/g3-connectivity-boundary.test.mjs` | Bounded `checkStagingConnectivity` fix (mocked 42501/402/leak + live staging) + `api/preview-barrier.js` | `6 / 6` | `PASS` | Verifies `/system-status` reports `healthy` on `bzuvntbkevvuhfhqhkua` |
| `node docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/scripts/probe-staging-connectivity.mjs` | Repeatable sanitized Data API + Cloudflare + WP freshness probe | `13/13` DB API, `7/7` CF | `PASS` | Output saved to `evidence/connectivity-probe.json` |

---

## 2. Newsroom OS 7-Domain & Reader Regression Suites

| Command | Domain / Scope | Pass / Total | Status | Notes |
| :--- | :--- | ---: | :--- | :--- |
| `npm --prefix apps/mobile run test:ht-nr-owner-preview` | Mode 1 Owner Visual Preview watermark, persona boundaries, 7 domains | `31 / 31` | `PASS` | Zero write RPCs |
| `npm --prefix apps/mobile run test:ht-nr02` | Story workspace, create/save/submit/publish regressions | `18 / 18` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr02b` | Editorial Review Queue triage & priority ordering | `12 / 12` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr03` | Planning board & assignments progression | `16 / 16` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr03b` | Editorial calendar & deadlines | `7 / 7` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr04a` | Homepage curation (Hero + Top Stories + Sections) | `18 / 18` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr04b` | Presentation & editions | `17 / 17` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr05a` | Media library & metadata | `26 / 26` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr05b` | Story media promotion & rollback | `35 / 36` | `FAIL` (env guard) | All 35 functional tests `PASS`; 1 failure is hardcoded clean primary-repo `git status` invariant |
| `npm --prefix apps/mobile run test:ht-nr05c` | Video desk | `24 / 25` | `FAIL` (env guard) | All 24 functional tests `PASS`; 1 failure is hardcoded clean primary-repo `git status` invariant |
| `npm --prefix apps/mobile run test:ht-nr05d` | Live desk | `24 / 25` | `FAIL` (env guard) | All 24 functional tests `PASS`; 1 failure is hardcoded clean primary-repo `git status` invariant |
| `npm --prefix apps/mobile run test:ht-nr06a` | Social desk | `14 / 14` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr06b` | Newsletter desk | `25 / 25` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr06c` | Push alerts desk | `25 / 25` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr06d` | WhatsApp broadcast desk | `15 / 15` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr07` | Analytics, audience & search intelligence | `8 / 8` | `PASS` | |
| `npm --prefix apps/mobile run test:ht-nr08` | Staff & Roles operations & RBAC directory | `14 / 14` | `PASS` | |
| `npm --prefix apps/mobile run test:ca01-communications` | Newsroom desks, threads, inbox & moderation | `10 / 10` | `PASS` | |
| `node --test apps/mobile/tests/r7-b2-wp-author-conflict.test.mjs apps/mobile/tests/reader-product.test.mjs apps/mobile/tests/reader-persistence-fail-closed.test.mjs` | Author conflict (`R7-B2`), Reader product & offline Premium fail-closed | `36 / 36` | `PASS` | |

---

## 3. Root Editorial, Security, Edge & Harness Suites

| Command | Scope | Pass / Total | Status | Notes |
| :--- | :--- | ---: | :--- | :--- |
| `tests/p0-editorial-public-source-probe.test.mjs` | Current-content public WP source probe | `16 / 16` | `PASS` | |
| `tests/p0-editorial-source-sync-plan.test.mjs` | Incremental WP sync planner & withdrawal guards | `48 / 48` | `PASS` | |
| `tests/p0-premium-classification.test.mjs` | Publisher/Owner classification fail-closed checks | `23 / 23` | `PASS` | |
| `tests/p0-public-html-sanitizer.test.mjs` | Public HTML manifest sanitization | `56 / 56` | `PASS` | |
| `tests/p0-public-manifest.test.mjs` | Same-origin public manifest SHA-256 contract | `23 / 23` | `PASS` | |
| `tests/g3-compiled-artifact-security.test.mjs` | Compiled preview artifact isolation | `8 / 8` | `PASS` | |
| `tests/g5-commerce-disabled.test.mjs` | Commerce preview lock | `1 / 1` | `PASS` | |
| `tests/g5-newsletter-contract.test.mjs` | Newsletter public contract | `2 / 2` | `PASS` | |
| `tests/g5-web-edge.test.mjs` | `api/public.js` robots, sitemap, feed, page shell, CSP & traversal guards | `19 / 19` | `PASS` | |
| `tests/ci/staging-egress-control.test.mjs` | CI staging egress guard | `9 / 9` | `PASS` | |
| `tests/release/client-readiness-security.test.mjs` | Client readiness security boundaries | `3 / 3` | `PASS` | |
| `tests/harness/fail-closed-harness.test.mjs` | Fail-closed harness guards | `12 / 12` | `PASS` | |
| `tests/harness/icr05b-session-negative.test.mjs` | Session negative-path containment | `12 / 12` | `PASS` | |
| `tests/product-defects/uat-r02-r03-physical-e2e.test.mjs` | R02-R03 physical regression check | `2 / 2` | `PASS` | |
| `node scripts/web/g5-preview-verify-selftest.mjs` | G5 edge replica across `normal`, `staging-402`, `unconfigured` | `3 / 3` modes | `PASS` | `normal`: 22 pass/0 fail; `staging-402`: 14 pass/8 `BLOCKED_STAGING_402`; `unconfigured`: 14 pass/8 fail 503 |
| `tests/g3-isolated-preview-security.test.mjs` | Preview handler isolation + local `dist/build-info.json` check | `15 / 17` | `FAIL` (stale local `dist`) | Fails solely because stale local `apps/mobile/dist/build-info.json` (`4dae91fa`) lacks `previewLocked: true` |
| `tests/g3-manifest-verification-tamper.test.mjs` | Tamper suite + local `.vercel/output` SHA match | `22 / 24` | `FAIL` (stale local `.vercel/output`) | Local `.vercel/output/static/build-info.json` is from older SHA `7434e70d` vs HEAD `955e62ee` |
| `tests/database/*.test.mjs` (7 files) | Ephemeral local Postgres `127.0.0.1:55432` DB integration suites | `1 / 83` | `FAIL` (env precondition) | Local Postgres `127.0.0.1:55432` not running (`Connection refused`); 1 syntax validation test passed |
| `tests/product-defects/uat-r02-j02-remediation.test.mjs` | DEF-003 + DEF-006 DB RPC via `127.0.0.1:55432` | `3 / 5` | `FAIL` (env precondition + DEF-003) | Port `55432` refused for DB RPC test + `DEF-003` pushState string check |

---

## 4. Reconciled LR03 Six-Width Reader & Cloudflare Media Receipt

- **Runner:** `node docs/owner-uat/run-lr03-six-width-uat.mjs` against `http://localhost:8091`
- **Cloudflare Media Reconciliation:** Earlier LR03 reported `0/7 FAIL` because `verifyCloudflareMedia()` rejected `Content-Length: 0` when Cloudflare Pages omitted `Content-Length` on `HEAD` responses. After adding `HEAD+GET-size-fallback`, **7/7 approved Cloudflare media objects PASS** with HTTP `200`, matching MIME (`image/jpeg` / `image/png`), and verified byte lengths (`88,575` to `2,168,067` bytes).
- **Six-Width Responsive Matrix (`279`, `360`, `390`, `768`, `1280`, `1920` × 13 routes):** **78/78 PASS** (`0` overflow, `0` broken images, `0` HTTP 402, `0` CSP violations, `0` page errors).
- **Evidence JSON:** [lr03-reconciled-results.json](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/lr03-reconciled-results.json)

---

## 5. Browser Demonstration & Negative-Path Matrix (`verify-reader-newsroom-demo.mjs`)

- **Runner:** `node docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/scripts/verify-reader-newsroom-demo.mjs`
- **Viewports:** `390x844` (Mobile) and `1280x800` (Desktop) across 21 routes (`42` total checks)
- **Result:** **42/42 PASS (`0` FAIL)** — `0` page errors, `0` console errors, `0` HTTP 402s, `0` CSP violations, `0` broken images, `0px` horizontal overflow across all checks.
- **Evidence JSON:** [browser-demo-results.json](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/browser-demo-results.json)
- **Screenshots:** `42` full-page PNGs under [screenshots/](file:///Users/shadreckmusarurwa/Project%20AI/htp-zw/docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/screenshots)
- **Visual Inspection Note (`390px-studio-stories-denied.png`):** On `390px` mobile width, `/studio/*`'s unauthenticated header bar (`apps/mobile/src/ui/Studio.tsx`) renders the search box and `+ Create` pill tightly so the placeholder overlaps right behind the magnifying icon/+ Create button even though `documentElement.scrollWidth === 390` (`overflow=0px`). Desktop `1280px` renders cleanly with no overlap.

| Route Key | Group / Mode | 390px Mobile | 1280px Desktop | Key Assertion Verified |
| :--- | :--- | :--- | :--- | :--- |
| `reader-home` | Reader (`source-parity`) | `PASS` (16 CF imgs) | `PASS` (16 CF imgs) | `Top Stories`, `ARCHIVED REPORTING`, Cloudflare media loaded |
| `reader-explore` | Reader (`source-parity`) | `PASS` (7 CF imgs) | `PASS` (7 CF imgs) | `Explore` taxonomy & cards |
| `reader-search` | Reader (`source-parity`) | `PASS` | `PASS` | Search surface |
| `reader-authors` | Reader (`source-parity`) | `PASS` | `PASS` | `Michael Gwarisa` author directory |
| `reader-article-public` | Reader (`source-parity`) | `PASS` (2 CF imgs) | `PASS` (2 CF imgs) | Cloudflare hero `naturalWidth > 0` |
| `reader-article-premium` | Reader (`source-parity`) | `PASS` (2 CF imgs) | `PASS` (2 CF imgs) | Fail-closed `Continue reading with HealthTimes Premium` |
| `studio-auth-required` | Authentic Studio Negative | `PASS` | `PASS` | `Protected Newsroom Studio` / `Staff authorization required` |
| `studio-stories-denied` | Authentic Studio Negative | `PASS` | `PASS` | `SERVER AUTHORITY REQUIRED` / `This Studio communication module is locked.` |
| `studio-staff-denied` | Authentic Studio Negative | `PASS` | `PASS` | `SERVER AUTHORITY REQUIRED` / module locked |
| `studio-finance-denied` | Authentic Studio Negative | `PASS` | `PASS` | `SERVER AUTHORITY REQUIRED` / module locked |
| `preview-owner-today` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + Publisher/Owner dashboard |
| `preview-reporter-today` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + Reporter persona (`Rutendo Shumba`) |
| `preview-reporter-workspace` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Story Workspace` |
| `preview-editor-review-queue` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Review Queue` (`editor` persona) |
| `preview-executive-homepage` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Homepage` curation |
| `preview-audience-newsletters` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Newsletter` desk |
| `preview-commercial-advertising` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Advertising` desk |
| `preview-commercial-premium` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Premium` desk |
| `preview-finance-overview` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Financial Overview` |
| `preview-admin-staff-roles` | Mode 1 (`SAMPLE_ONLY`) | `PASS` | `PASS` | Watermark + `Staff & Roles` |
| `preview-reporter-finance-denied` | Mode 1 Negative Boundary | `PASS` | `PASS` | Watermark + `WORKSPACE RESTRICTED` for `Reporter / Journalist` |

---

## 6. Classification of PR #159's 14 Failed CI Workflows (Nov 20 Run vs Nov 29 Live Status)

All **14 failed GitHub Actions workflows (18 failed jobs)** on PR #159 at `955e62ee` (run on 20 Nov 2026) were directly inspected via `gh run view --log-failed` and classified by exact root cause:

| # | Workflow Name | Failed Job(s) | Exact Nov 20 Failure Root Cause | Classification | Nov 29 Live Re-Check |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `AG-05 + NM-07 Phase 7 Premium + HOSPAZ` | Matrix + Read-only authority (2 jobs) | Live staging `ag05_hospaz_direct_ad_preview` & `ag05_public_story_document` returned **HTTP 402** (`exceed_cached_egress_quota`) | `ENVIRONMENT` (Supabase 402) | `PASS` (`12/12` live) |
| 2 | `Chromium UAT — Canonical Reader` | `playwright` | `source-parity-media-integrity.test.mjs` test 5 `HEAD` to Supabase Storage returned **HTTP 402** | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
| 3 | `NM-07 Phase 6 Migrated Corpus Reader` | Convergence + CP5 invariants (2 jobs) | Live staging `ag05_resolve_public_path` & `ag05_public_story_document` returned **HTTP 402** | `ENVIRONMENT` (Supabase 402) | `PASS` (`14/14` live) |
| 4 | `Native Binary Certification` | `readiness` | `test:staging` Auth/PostgREST/Storage checks returned **HTTP 402** | `ENVIRONMENT` (Supabase 402) | `PASS` (`6/6` live) |
| 5 | `Native Mobile Foundation + Staging + ...` | `universal-build` | `test:staging` Auth/PostgREST/Storage checks returned **HTTP 402** | `ENVIRONMENT` (Supabase 402) | `PASS` (`6/6` live) |
| 6 | `Native Reader Product Gates` | `reader-product` | `MIGRATED=failure`, `IDENTITY_SECURITY=failure`, `NM05_LIVE=failure` — all hit Supabase **HTTP 402** | `ENVIRONMENT` + `HARNESS` | `PASS` (all 3 pass live) |
| 7 | `Phase 10 Candidate Visual Conformance` | Web/PWA + Android emulator (2 jobs) | Web step failed on `HOSPAZ authority RPC HTTP 402`; Android APK (`staging` mode) received **HTTP 402** so Home showed error instead of `"Top Stories"` | `ENVIRONMENT` + `HARNESS` | Web/HOSPAZ `PASS`; Android APK `NOT_TESTED` locally |
| 8 | `UI-01 Phase 3 Discovery Conformance` | Explore + Search evidence | Failed inside `test:source-parity` test 5 (Supabase Storage `HEAD` **HTTP 402**) | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
| 9 | `UI-01 Phase 4 Media Conformance` | Live + Watch + Listen evidence | Failed inside `test:source-parity` test 5 (Supabase Storage `HEAD` **HTTP 402**) | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
| 10 | `UI-02 Phase 6A Native Cross-Device Evidence` | Phase 6A contract + Aggregate (2 jobs) | `identity-security.test.mjs` test 9 (`staff_profiles` read) received **HTTP 402** instead of `401`/`403`; aggregator blocked on failure | `ENVIRONMENT` (Supabase 402) | `PASS` (`11/11` live; native devices `NOT_TESTED` locally) |
| 11 | `UI-03 Commercial Reader Conformance` | Article/Premium/Ad evidence | Failed inside `test:source-parity` test 5 (Supabase Storage `HEAD` **HTTP 402**) | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
| 12 | `UI-04 Phase 5 Reader Ownership Conformance` | Saved/My/Edition evidence | Failed inside `test:source-parity` test 5 (Supabase Storage `HEAD` **HTTP 402**) | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
| 13 | `UI-05 Phase 6B Accessibility States Responsive` | A11y/States/Responsive evidence | Failed inside `test:source-parity` test 5 (Supabase Storage `HEAD` **HTTP 402**) | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
| 14 | `UI-06 Phase 6C Final Recertification` | Exact-head Web/PWA client-UAT | Failed inside `test:source-parity` test 5 (Supabase Storage `HEAD` **HTTP 402**) | `ENVIRONMENT` + `HARNESS` | `PASS` (`37/37` live) |
