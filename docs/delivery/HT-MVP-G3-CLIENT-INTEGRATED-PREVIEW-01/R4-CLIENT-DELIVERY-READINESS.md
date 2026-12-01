# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` — Client Delivery Readiness, Content Freshness Holds & Protected Preview Gate

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147) (Programme), [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) (G2 Dependency), [`#154`](https://github.com/kudzimusar/htp-zw/issues/154) (G3 Current Workstream)  
**R4 Engineering Outcome:** **`READY_FOR_OWNER_SOURCE_PUBLICATION_AUTHORIZATION`**  
**Full G3 Product Gate Status:** **`NOT ACCEPTED / BLOCKED`** *(authenticated `Reporter -> Editor -> Publisher -> Reader` publishing remains `BLOCKED` pending Issue `#152` G2 operational completion; live November 2026 editorial continuity remains `BLOCKED` pending `HT-FB-001` / `HT-FB-002`)*

---

## 1. Client-Truth Boundary: Archival/Preview Scope vs Full HealthTimes 2.0 Acceptance

The client must never mistake an archival Reader + Sample Visual Newsroom Preview for live end-to-end operational publishing. This R4 source-acceptance package separates:

1. **What R3 Application Engineering (`afcd65d4`) + R4 Documentation Deliver Once Published & Verified:**
   - **Public Reader (`source-parity` Archival Mode, `279px`–`1920px`):** `78/78` LR03 passes, `7/7` Cloudflare media magic-byte decodes (`naturalWidth > 0`, `0` leaked `HT-FB-002` leads), `bodyHtml: null` Premium teaser enforcement, explicit **`ARCHIVED REPORTING`** banner (`Sep 18, 2026`), and `/search` Articles vs Authors separation (`HT-FB-005`).
   - **Fail-Closed Authentic Newsroom Gates (`/studio/*`, `/api/newsroom`):** Renders `Protected Newsroom Studio` / `SERVER AUTHORITY REQUIRED`, completely ignores `?persona=` query params, enforces `403 PREVIEW_MUTATION_BLOCKED` barrier (`1ec72bf8...`), and passes `390px`/`768px`/`1280px` zero-overlap/clipping layout checks.
   - **Owner Visual Preview (`/owner-preview/studio/*`):** Watermarked **`OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED`**, zero React `#418` hydration errors (`78/78 + 3/3` interactive PASS on `afcd65d4`), semantic `h1`–`h4` headings, and `WORKSPACE RESTRICTED` RBAC mock views.
   - **Verified Live Staging Read-Only Diagnostics (`/system-status`):** Distinguishes `provider_quota_402`, anonymous `FROM stories` denial (`42501`), and `authenticated_role_required` on `bzuvntbkevvuhfhqhkua`.
2. **What Remains Strictly `BLOCKED` Until G2 & Publisher Authorities Complete:**
   - **Live Multi-Role Editorial Transaction (`Reporter -> Editor -> Publisher -> Reader`):** `BLOCKED` on Issue `#152` R13 (`HT-G2-RECOVERY-PROOF-OWNER-AUTH-01` -> `AUTH-01` checksum-bound `20261102160000` + `20261107130000` -> `AUTH-02` Reporter & Editor-in-Chief provisioning -> `AUTH-03` supervised UAT covering `UAT-R05, UAT-J01, UAT-J02, UAT-J04, UAT-E01, UAT-E02, UAT-A03`).
   - **Current November 2026 Content Continuity:** `BLOCKED` on `HT-FB-001`, `HT-FB-002`, PR #160 `D-03`, and `D-07`.

---

## 2. Content Freshness & Classification Holds (`HT-FB-001`, `HT-FB-002`, `D-03`, `D-07`)

Preserved in full from [`R2-CONTENT-FRESHNESS-PACKET.md`](R2-CONTENT-FRESHNESS-PACKET.md) (unmodified):
- **71-Day Freshness Gap:** Live WordPress (`healthtimes.co.zw/wp-json/wp/v2/posts`) serves current articles through post **`id=33947`** (`date: 2026-11-28T18:53:26`), whereas Supabase staging (`bzuvntbkevvuhfhqhkua.public.stories`) latest WordPress-synced item is `2026-09-18` (and Reader `source-parity` snapshot is dated `2026-09-21` / `Sep 18, 2026`). Staging holds `5,799` stories (`5,166` WP public through `2026-02-12`, **`571` WP `premium_marker_review` through `2026-09-18`** including `457` flagged by `classic-editor-remember` per PR #160).
- **`HT-FB-001` Hold:** No bulk import or promotion is permitted without exact-revision **`Publisher/Owner`** `HT_P0_EDITORIAL_CLASSIFICATION_FILE` processed via `scripts/editorial/prepare-p0-public-metadata-manifest.mjs`.
- **`HT-FB-002` Hold:** Three unverified archive leads (`doctor-playing-with-child-cleft-lip-zimbabwe-medical-mission.jpg`, `Africa-led-SUPPRESS-LA-trial-to-prevent-mother-to-child-HIV-transmission.png`, `datcitizen-backpack-walk-women-girls-harare-zimbabwe.jpg.jpg`) remain quarantined (`0` leaks). Plus PR #160 `D-07` notes `81/100` sampled legacy images lack documented rights records.
- **Canonical URLs & Premium Safety:** Stable `wordpress:post:<id>` identities, canonical URLs, `R7-B2` unresolved-byline safety, and `bodyHtml: null` Premium protection remain intact. Ensure `HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev` is set on `healthtimes-staging` prior to G5 server/SSR deployment.

---

## 3. Section 11 Protected Vercel Preview Gate (`8 / 8` Preconditions Held)

Existing remote Vercel deployments (`healthtimes-client-preview`, `healthtimes-staging`, production) were **NOT modified**; `vercel curl` was never run; `$0` incremental spend.

| # | Section 11 Precondition | Current R4 Status | Accountable Owner / Blocker |
|---|---|---|---|
| **1** | Source published to PR #159 under separate Owner authority | **`HELD`** | Owner (`AUTH-06: source-only push for independent review`) |
| **2** | Required exact-head GitHub CI verified (`0` stale runs, `0` HTTP 402, Android `Top Stories` resolved) | **`HELD`** *(awaiting post-`AUTH-06` hosted run)* | G3/G5 Specialist + GitHub Actions |
| **3** | Independent source/security review accepted on exact pushed SHA | **`HELD`** *(awaiting CI green + `@11-eleven-skm`)* | `@11-eleven-skm` |
| **4** | Final artifact rebuilt or published-source equivalence independently proved | **`READY_LOCALLY_ONLY`** *(re-sealed onto `FINAL_R4_SHA`; must match pushed CI artifact)* | G3/G5 Specialist + CI (`g3-isolated-artifact-certification`) |
| **5** | Aggregate digest & build source SHA verified | **`VERIFIED_LOCALLY`** | `verify-vercel-manifest.mjs --verify --expected-sha $HEAD` |
| **6** | Protected Preview project configuration & Vercel SSO inspected | **`HELD`** *(SSO `302` intact; `HEALTHTIMES_MEDIA_BASE_URL` env verify before deploy)* | Owner + G3/G5 Specialist |
| **7** | Mutation barriers (`1ec72bf8...`), zero-secret bundle (`0` secrets), and `noindex` certified | **`PASS`** (`49/49` local; re-verified in CI post-`AUTH-06`) | G3/G5 Specialist |
| **8** | Explicit Owner authorization for Preview deployment | **`HELD`** | Owner (`AUTH-05`) |

---

## 4. Consolidated Pending Owner & Gate Decisions Register

1. **Immediate Next Action (`AUTH-06`):** Grant **`AUTH-06: source-only push for independent review`** so `local/ht-mvp-g3-client-integrated-preview-01-r4` fast-forwards `origin/fix/ht-mvp-owner-uat-p0-launch-rc1`, triggers exact-head CI, and enables `@11-eleven-skm` exact-head review.
2. **G2 Operational Gate (`#152` R13 -> Staging Unblock):** Grant **`HT-G2-RECOVERY-PROOF-OWNER-AUTH-01`** (read-only export + isolated restore + independent DBA `RECOVERY_PROOF_ACCEPTED`), then post-recovery checksum-bound DDL approval for `20261102160000` (`a1dbdeec...`) & `20261107130000` (`9f127811...`), `AUTH-02` (Reporter + Editor-in-Chief invites), `AUTH-03` (supervised 10-stage UAT), `AUTH-R05` (Audio `/listen` build vs formal Owner deferral), and `AUTH-A03` (`contact_segments` row).
3. **Migration Governor Governance (`E1`):** Route `20261102080000` (`2e4d28b7...`, Paynow `#150`/`#151`) and `20261107130000` (`9f127811...`, G2 `#152`) through their respective Security/Finance/Migration authorities before updating the frozen production manifest.
4. **Content Continuity & Client Launch Scope (`D-01`–`D-14`, `HT-FB-001`/`002`):** Supply `HT_P0_EDITORIAL_CLASSIFICATION_FILE` (`D-03` on `571` staged posts + post-Sep 18 articles), `HT-FB-002` / `D-07` media rights clearance, and `AUTH-05` Protected Preview deploy consent after Step 1 CI + `@11-eleven-skm` acceptance.
5. **Parallel PR #160 Consolidation & G4/G6:** Authorize coordinated post-R4 rebase of PR #160 (`68473405`) onto PR #159+R4 (re-testing `B1` patch against `models.ts`/`staging.ts` when `D-05`/`H-3` unlock), while keeping G4 Paynow LIVE OFF and G6 store submission HELD.

---

## 5. Master 9-Column R4 Acceptance Traceability Matrix

| REQUIREMENT | ORIGINAL GATE | EXACT SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Preserve R3 P0-1..P0-4 code, lockfiles & frozen Reader components** | G3 / G5 | `afcd65d4` / `515b9121` -> R4 | `g3-r3-defect-closure` (`7/7`), `staging-egress-control` (`9/9`), zero code/lockfile diff | Local worktree `htp-zw-g3-r2` | **`PASS`** (`0` regressions; `0` code edits after `afcd65d4`) | [R4-SOURCE-CUSTODY-AND-PUBLICATION-RECEIPT.md](R4-SOURCE-CUSTODY-AND-PUBLICATION-RECEIPT.md), [r3-browser-demo-results.json](evidence/r3-browser-demo-results.json) | None | G3/G5 Specialist |
| **Reconcile `E1`, `E2`, `E3` transparently without weakening guards** | G2 / G4 / G6 | `515b9121` | `tests/migration/*.test.mjs` (`32/37`), `icr05c` (`6/7`), `icr05a` (`node --check` + `46/46`) | Local Node v22 worktree `htp-zw-g3-r2` | **`PASS`** (all 3 accurately classified; `0` weakened guards) | [R4-MIGRATION-GOVERNOR-EXCEPTION-RECONCILIATION.md](R4-MIGRATION-GOVERNOR-EXCEPTION-RECONCILIATION.md) | `#150`/`#151`/`#152` approvals (`E1`, `E3`); `fe566927` scope (`E2`) | G4 (`#150`/`#151`), G2 (`#152`), ICR05C |
| **Audit exact-head CI (`955e62ee` stale) & `@11-eleven-skm` review gate** | G3 / G5 | `955e62ee` (remote), `4dae91fa` (prior approval) -> R4 | `gh run list`, `gh api check-runs`, `gh pr view 159`, `validate.yml` workflow inspection | GitHub API + Local CI spec | **`HELD_FOR_AUTH-06`** (`955e62ee` `7/14/1` non-certifying; `4dae91fa` review non-transferable) | [R4-EXACT-HEAD-CI-REGISTER.md](R4-EXACT-HEAD-CI-REGISTER.md), [R4-INDEPENDENT-REVIEW-REGISTER.md](R4-INDEPENDENT-REVIEW-REGISTER.md) | Owner `AUTH-06` -> fresh CI -> `@11-eleven-skm` | Owner -> `@11-eleven-skm` |
| **Reconcile PR #159+R4 vs PR #160 (`68473405`) across 8 domains** | G1–G6 | `515b9121` / R4 vs `68473405` | `comm -12` (`0` overlap), `git merge-tree`, B1 patch vs `models.ts`/`staging.ts` hunk inspection | Local Git object graph | **`PASS_WITH_WATCHPOINTS`** (textual `0` conflict; B1 `models.ts`/`staging.ts` watchpoint documented) | [R4-PR159-PR160-COMPATIBILITY-MATRIX.md](R4-PR159-PR160-COMPATIBILITY-MATRIX.md) | Coordinated Owner rebase approval | Owner + PR #160 Specialist |
| **Seal local Preview artifact, verify zero secrets & hold remote deploy** | G3 | Re-sealed `FINAL_R4_SHA` | `vercel build` (`env -u VERCEL_TOKEN`), `package-preview-artifact`, `public-media-mirror.sh verify`, `verify-vercel-manifest`, `49/49` G3 tests, PII/secret scan | Local `.vercel/output` (NEVER deployed; `$0` cost) | **`PASS_LOCAL_HELD_REMOTE`** (`READY_FOR_OWNER_SOURCE_PUBLICATION_AUTHORIZATION`) | [R4-PREVIEW-ARTIFACT-MANIFEST.md](R4-PREVIEW-ARTIFACT-MANIFEST.md), [r4-custody-ci-exceptions.json](evidence/r4-custody-ci-exceptions.json) | `AUTH-06` -> CI -> `@11-eleven-skm` -> `AUTH-05` | Owner + G3/G5 Specialist |
| **Complete G2 recovery/migrations/staff & Nov content sync for full G3** | G2 / G3 | `bzuvntbkevvuhfhqhkua` (`20261101235919`) | Read-only probe (`13/13 PASS`, `0` 402s) + disposable PG (`88/88` + `7/7`); live staging unmutated | Live Staging (read-only) + Live WP `#33947` | **`BLOCKED`** (full live publish->approve->Reader & Nov content held) | [R2-G2-DEPENDENCY-CONTRACT.md](R2-G2-DEPENDENCY-CONTRACT.md), [R2-CONTENT-FRESHNESS-PACKET.md](R2-CONTENT-FRESHNESS-PACKET.md) | `HT-G2-RECOVERY-PROOF-OWNER-AUTH-01`, `AUTH-01..03`, `HT-FB-001`/`002` | Owner + Publisher + G2 (`#152`) |
