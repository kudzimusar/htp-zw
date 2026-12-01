# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R3` — Defect Closure & Honest Non-Pass Register

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Code Commit SHA:** `afcd65d4f10a67e9b2787c31624be152e6b0ac66`  
**Prior R2 Receipt Preserved:** [`R2-CERTIFICATION-RECEIPT.md`](R2-CERTIFICATION-RECEIPT.md) *(historical R2 failures remain documented verbatim without erasure)*

---

## 1. Closed R3 P0 Defects (`4 / 4` Closed With Independent Evidence)

### `R3-P0-1`: 12 React Hydration `#418` Failures on `?persona=` Owner Preview Routes — **CLOSED (`78/78` + `3/3` Interactive PASS)**
- **Historical R2 Reproduction:** Navigating directly to static-exported `/owner-preview/studio?persona=reporter`, `/owner-preview/studio/create-edit?persona=reporter`, `/owner-preview/studio/review-queue?persona=editor`, or `/owner-preview/studio/finance?persona=reporter` across `390px`, `768px`, and `1280px` emitted `Minified React error #418` (`12/78 FAIL` in `evidence/r2-browser-demo-results.json`).
- **Root Cause:** Static Expo web export renders HTML without query parameters (`selectedPersonaId = "owner"`). During client hydration, `OwnerPreviewShell` initialized `useState(initialPersonaId)` directly from `useLocalSearchParams().persona`, causing first-render DOM divergence from static HTML. Its follow-up effect also lacked `popstate` sync and clean `"owner"` restoration when `?persona=` was popped.
- **Closure Implemented (`afcd65d4`):**
  - Added [`apps/mobile/src/preview/personaQuery.ts`](../../../apps/mobile/src/preview/personaQuery.ts) (`resolveOwnerPreviewPersonaId`, `readPersonaFromSearch`).
  - Updated `OwnerPreviewShell` and `OwnerPreviewAssignmentsView` in [`OwnerPreviewStudio.tsx`](../../../apps/mobile/src/preview/OwnerPreviewStudio.tsx) with module-level `hasOwnerPreviewClientHydrated` hydration gating so SSR and first client render initialize `"owner"` identically, followed immediately post-hydration by `window.location.search` / `personaParam` synchronization and `window.addEventListener("popstate", ...)` back/forward syncing.
  - Updated [`OwnerPreviewStoryWorkspace.tsx`](../../../apps/mobile/src/preview/OwnerPreviewStoryWorkspace.tsx) initial draft timestamps to deterministic `OWNER_PREVIEW_REFERENCE_MS`, and [`apps/mobile/app/studio/index.tsx`](../../../apps/mobile/app/studio/index.tsx) to keep `/studio` role state hydration-safe and strictly independent of `?persona=`.
- **Verification:**
  - [`tests/g3-r3-defect-closure.test.mjs`](../../../tests/g3-r3-defect-closure.test.mjs) (`3` P0-1 subtests PASS).
  - [`evidence/r3-browser-demo-results.json`](evidence/r3-browser-demo-results.json): **`78/78 PASS`**, `0` page errors, `0` console errors, **`3/3` interactive PASS** across `390px`, `768px`, `1280px` covering direct `?persona=reporter` entry, pill switching (`Owner -> Editor -> Reporter`), page reload, browser Back/Forward, persistent yellow/dark watermark, and `/studio/finance?persona=owner` remaining locked at `SERVER AUTHORITY REQUIRED`.

### `R3-P0-2`: `headingCount=0` & Semantic Heading / Accessibility Exposure — **CLOSED (`h1 >= 1` & `headingCount >= 1` Across All `78/78` Matrix Checks)**
- **Historical R2 Reproduction:** `r2-browser-demo-results.json` logged `headingCount=0` across Reader, Studio, and Owner Preview routes because RN-Web `<Text>` without `accessibilityRole="header"` / `role="heading"` renders generic `<div>`/`<span>` nodes.
- **Root Cause:** Screen titles (`Page`), section headers (`SectionHeader`), `EmptyState`, lead hero titles (`HeroStory`), article/author headlines, `/search` titles, `StudioShell` titles + lock gates, and `OwnerPreviewShell` titles omitted cross-platform heading role metadata.
- **Closure Implemented (`afcd65d4`):**
  - Created [`apps/mobile/src/ui/a11y.ts`](../../../apps/mobile/src/ui/a11y.ts) exporting `headingProps(level)` returning `{ accessibilityRole: "header", role: "heading", "aria-level": level }` on web (compiling via React Native Web `propsToAccessibilityComponent` to real `<h1>`–`<h4>` elements) and `{ accessibilityRole: "header", role: "heading" }` on iOS/Android native.
  - Wired `headingProps` across `Layout.tsx` (also adding web `banner` and `navigation` landmarks), `Cards.tsx`, `index.tsx`, `article/[id].tsx`, `author/[slug].tsx`, `search.tsx`, `premium.tsx`, `Studio.tsx` (plus accessible labels on Studio brand/nav/breadcrumb/drawer close controls), and `OwnerPreviewStudio.tsx`.
  - Preserved all frozen SHA-1 blobs (`watch.tsx`, `live.tsx`, `edition.tsx`, `ReaderDiscussion.tsx`, `ca01-communications.test.mjs`) untouched.
- **Verification:**
  - `npm --prefix apps/mobile run typecheck` (`0` errors).
  - [`tests/g3-r3-defect-closure.test.mjs`](../../../tests/g3-r3-defect-closure.test.mjs) (`2` P0-2 subtests verifying web `h1`–`h3` output, native omission of `"aria-level"`, and exact frozen SHA-1 hashes PASS).
  - [`evidence/r3-browser-demo-results.json`](evidence/r3-browser-demo-results.json) (`h1Count = 1`, `headingCount = 1..53`, `0` overlaps, `0` clipping) + [`evidence/r3-lr03-results.json`](evidence/r3-lr03-results.json) (`78/78 PASS` at `279px`–`1920px`).

### `R3-P0-3`: 5 Newsroom Worktree-Guard Failures (`182/187 -> 188/188` PASS) — **CLOSED**
- **Historical R2 Reproduction:** `ht-nr05b`, `ht-nr05c`, `ht-nr05cb`, `ht-nr05d`, and `ht-nr05db` hardcoded `primaryRepo = "/Users/shadreckmusarurwa/Project AI/htp-zw"` and ran unfiltered `git status --porcelain`, failing when run in isolated worktree `htp-zw-g3-r2` due to Owner's preserved untracked UAT files under `docs/owner-uat/`.
- **Closure Implemented (`afcd65d4`):**
  - Created [`apps/mobile/tests/support/worktree-guard.mjs`](../../../apps/mobile/tests/support/worktree-guard.mjs) dynamically discovering executing git root (`git rev-parse --show-toplevel`) and primary worktree (`git worktree list --porcelain`), enforcing `git status --porcelain -uno === ""` (zero tracked changes) AND zero unexpected untracked files outside `docs/owner-uat/`.
  - Updated all 5 failing files plus `ht-nr06c-push-alerts.test.mjs` to eliminate hardcoded paths without weakening cleanliness enforcement or deleting Owner artifacts.
- **Verification:** Newsroom suites `ht-nr02*`, `ht-nr03*`, `ht-nr05b/c/cb/d/db`, `ht-nr06a/c`: **`247/247 PASS (0 FAIL)`**.

### `R3-P0-4`: `DEF-003` Assertion + Disposable PostgreSQL `127.0.0.1:55432` UAT & Database Suites — **CLOSED (`7/7` UAT + `88/88` DB PASS)**
- **Historical R2 Reproduction:** `uat-r02-*` failed `5/7` on (a) source regex expecting `if (typeof window !== ...)` without `Platform.OS === "web"` prefix actually present in safer [`apps/mobile/app/(reader)/index.tsx`](../../../apps/mobile/app/(reader)/index.tsx#L231), and (b) `ECONNREFUSED 127.0.0.1:55432`, alongside 7 `tests/database/*.test.mjs` suites unable to connect without local PostgreSQL running.
- **Closure Implemented (`afcd65d4`):**
  - Updated [`tests/product-defects/uat-r02-j02-remediation.test.mjs`](../../../tests/product-defects/uat-r02-j02-remediation.test.mjs) with portable `PSQL_BIN`, loopback-enforced `HT_DISPOSABLE_PG_BASE_URI`, `Platform.OS === "web"` `pushState` guard verification, `ensureClusterRoles()`, and isolated per-run `ht_uat_r02_j02_title_test` create/drop lifecycle.
  - Executed ephemeral `postgres:16-alpine` (`PostgreSQL 16.15`) on `127.0.0.1:55432`, ran all UAT & DB suites against freshly built `afcd65d4`, saved [`evidence/r3-database-uat-results.json`](evidence/r3-database-uat-results.json), and cleanly stopped/removed the container (`CONTAINER_GONE`).
- **Verification:** `uat-r02-*` **`7/7 PASS`**, `tests/database/*.test.mjs` **`88/88 PASS`**.

---

## 2. Pre-Existing Non-R3 Suites Disclosed Transparently (Never Masked)

| Suite | Observed Result (`afcd65d4`) | Root Cause & Gate Ownership |
| :--- | :--- | :--- |
| **`tests/migration/*.test.mjs`** | **`32/37 PASS, 5 FAIL`** | Fails closed (`CRITICAL_FAIL_CLOSED: Unreviewed migration detected: 20261102080000_ht_mvp_paynow_usd01_ambiguous_initiation_safety.sql`) inside `scripts/release/ht-migration-governor.mjs`. Corresponds to the G2/G4 migration catalog discrepancy where staging applied `20261101235919` for the Paynow safety migration. Left unmodified under G3 scope containment; handed to G2/G4 owner review. |
| **`tests/harness/icr05c-custody-verifier.test.mjs`** | `FAIL` (`line 87`) | Asserts clean diff relative to an upstream G2 branch state rather than this R3 local integration branch. |
| **`tests/harness/icr05a-fault-injection.test.mjs`** | `FAIL` (`line 174`) | Live test `Session A login must succeed` requires protected staging UAT actor credentials (`HEALTHTIMES_UAT_ACTORS_JSON`), blocked pending Issue `#152` `AUTH-02`/`AUTH-03`. |
