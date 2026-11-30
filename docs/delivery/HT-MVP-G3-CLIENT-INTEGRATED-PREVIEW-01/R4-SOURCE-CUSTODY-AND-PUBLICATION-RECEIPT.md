# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` — Exact Source Custody & Publication Readiness Receipt

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01`  
**Controlling Programme Issue:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147) (G1–G6 binding sequence; approved baseline progress: **`NOT_BASELINED`**)  
**Controlling G3 Issue:** [`#154`](https://github.com/kudzimusar/htp-zw/issues/154)  
**G2 Dependency Issue:** [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) (R13 formal decision: [`#issuecomment-6717512314`](https://github.com/kudzimusar/htp-zw/issues/152#issuecomment-6717512314))  
**Local R4 Branch (Unpushed):** `local/ht-mvp-g3-client-integrated-preview-01-r4` *(branched strictly fast-forward from untouched R3 `515b9121b79bdee884b005e20bedd7d41d33e068` in isolated worktree `/Users/shadreckmusarurwa/Project AI/htp-zw-g3-r2`)*  
**Publication State:** **LOCAL ONLY — SOURCE PUSH HELD PENDING `AUTH-06`**

---

## 1. Independently Verified Git & Worktree Custody Table

Every commit SHA, branch ref, remote ref, and worktree below was independently re-verified via `git rev-parse`, `git log`, `git ls-remote origin`, and `git worktree list --porcelain` on `2026-11-29`.

| Custody Entity / Reference | Location / Ref | Verified Commit SHA | Status & Integrity Verification |
| :--- | :--- | :--- | :--- |
| **Protected Default Branch** | `origin/main` | `6994aa18d37e2189dbc1d3f8efc76a638ee0971c` | Untouched (`git ls-remote origin`). |
| **Common Merge-Base (PR #159 ↔ PR #160)** | `git merge-base` (`MB160`) | `4fa9768a7f9ac85fd6d4fa2097af78cf93681b80` | Exact common ancestor of PR #159 (`955e62ee`), PR #160 (`68473405`), R3 (`515b9121`), and R4. |
| **Previously Accepted Bounded Source** | PR #159 historical review (`PRR_kwDOUS6D3c8AAAABZOwwCA`) | `4dae91fafc059f46b4fb8692ca7ad97654ba31af` | `@11-eleven-skm` `APPROVED` for bounded N4/B2/R7 source corrections only (NOT R2/R3/R4, NOT full G3). |
| **Remote PR #159 HEAD (Draft / Open)** | `origin/fix/ht-mvp-owner-uat-p0-launch-rc1` | `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` | **Zero remote drift.** Equals `4dae91fa` + `docs(uat)` LR03 commit (`+470` lines across `2` files in `docs/owner-uat/`). |
| **Parallel G2/G4/G6 PR #160 (Draft / Open)** | `origin/feat/ht-mvp-g2g4g6-parallel-close-01` | `684734057b0dd3a04d69e85fc2d0ae7534dfc2f2` | Untouched. `17` purely additive (`A`) files off `4fa9768a` (`+0` overlapping files with `515b9121`). |
| **Governance PR #161 (Draft / Open)** | `origin/docs/ht-goal-fidelity-stage-control-20261119` | `5541e957f372cc8255224d34d080b1ebd31cd6f9` | Untouched. No `docs/governance/` edits created on this branch. |
| **Primary Owner Checkout (Protected)** | `/Users/shadreckmusarurwa/Project AI/htp-zw` (`local/ht-mvp-g3-client-integrated-preview-01`) | `2a1f8ad7c0d1f24a6a1401c0819f6e3205a15264` | Untouched. Preserves untracked `docs/owner-uat/` (`HT-MVP-G3-LOCAL-FIRST-UAT-2026-11-20.md`, `lr03-results.json`, `lr03-screenshots/`) and running Expo process on `:8091`. |
| **Local R2 Historic Checkpoint** | `local/ht-mvp-g3-client-integrated-preview-01-r2` | `94ef3704324b86c730d9fbb3a55910f393d01630` (code) / `e63858118407b2c429e74e07eeb3176cdf151370` (docs) | Preserved immutable. Includes `54d55898` + `94ef3704` (A1/A2/A3 fixes). |
| **Local R3 Historic Checkpoint** | `local/ht-mvp-g3-client-integrated-preview-01-r3` | `afcd65d4f10a67e9b2787c31624be152e6b0ac66` (code) / `515b9121b79bdee884b005e20bedd7d41d33e068` (docs) | Verified clean (`git status --short` = `""`), fast-forward from `955e62ee` (`FF_COMPATIBLE=YES`), sealed `.vercel/output` (`199` files, digest `d108209cef0e734197b4b02b3dab460dc75f010f2a6c18d8f21f4b5a8293ce84`). Preserved immutable. |
| **Local R4 Candidate Branch** | `/Users/shadreckmusarurwa/Project AI/htp-zw-g3-r2` (`local/ht-mvp-g3-client-integrated-preview-01-r4`) | Commit of R4 docs over `515b9121` *(recorded at commit time; zero runtime code changes after `afcd65d4`)* | Adds R4 source-acceptance, CI/review, E1/E2/E3 exception reconciliation, PR #160 matrix, client readiness, G2 addendum, and machine-readable receipt without mutating R2/R3 historical files. |

### Verified Commit Ancestry From `4dae91fa` Through R4 Base `515b9121`
1. `4dae91fafc059f46b4fb8692ca7ad97654ba31af` — accepted earlier bounded PR #159 application source (`@11-eleven-skm`).
2. `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` — `docs(uat): add LR03 local-first UAT receipt and six-width runner` *(current untouched remote PR #159 HEAD)*.
3. `2a1f8ad7c0d1f24a6a1401c0819f6e3205a15264` — R1 connectivity remediation + client demo receipt.
4. `54d55898...` — R2 connectivity classifier, Cloudflare decode checks, `390px` Studio header fix.
5. `94ef3704...` — R2 Studio `1024px` compact header threshold & viewport bounds checks (`CODE_SHA_R2`).
6. `e6385811...` — R2 certification receipt, G2/content/reconciliation contracts, manifest, evidence.
7. `afcd65d4f10a67e9b2787c31624be152e6b0ac66` — R3 code/test/harness fixes: hydration `#418`, semantic `h1`–`h4` web/native headings, dynamic worktree-guard, DEF-003 + disposable Postgres UAT harness (`CODE_SHA_R3 = R4 application code SHA`).
8. `515b9121b79bdee884b005e20bedd7d41d33e068` — R3 docs, evidence, and sealed `.vercel/output` receipt.
9. `local/ht-mvp-g3-client-integrated-preview-01-r4` — R4 docs/evidence commit (`+0` runtime/app/test code changes after `afcd65d4`).

---

## 2. Section 5 Source-Publication Readiness Verification (All 10 Mandatory Checks)

| # | Required Check | Verification Method & Result |
|---|---|---|
| **1** | **Git fast-forward compatibility** | `git merge-base --is-ancestor 955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4 HEAD` exited `0` (`FF_COMPATIBLE=YES`). No rebase or force-push needed. |
| **2** | **Full changed-file inventory (`955e62ee..HEAD`)** | Outside `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/`, exactly **`27` files** changed (`+1,565 / -213` lines across `955e62ee..afcd65d4`, zero code changes in `515b9121..R4`):<br>• **Reader / Studio / Preview App (`15`):** `apps/mobile/app/(reader)/index.tsx`, `search.tsx`, `article/[id].tsx`, `author/[slug].tsx`, `premium.tsx`, `studio/index.tsx`, `src/domain/models.ts`, `src/platform/connectivity.ts`, `src/preview/OwnerPreviewStoryWorkspace.tsx`, `OwnerPreviewStudio.tsx`, `personaQuery.ts`, `src/ui/Cards.tsx`, `Layout.tsx`, `Studio.tsx`, `a11y.ts`.<br>• **Tests & UAT Tooling (`12`):** `apps/mobile/tests/g3-connectivity-boundary.test.mjs`, `ht-nr05b-story-media.test.mjs`, `ht-nr05c-video-desk.test.mjs`, `ht-nr05cb-public-watch.test.mjs`, `ht-nr05d-live-desk.test.mjs`, `ht-nr05db-live-blog-updates.test.mjs`, `ht-nr06c-push-alerts.test.mjs`, `tests/support/worktree-guard.mjs`, `docs/owner-uat/run-lr03-six-width-uat.mjs`, `tests/g3-r2-integration-certification.test.mjs`, `tests/g3-r3-defect-closure.test.mjs`, `tests/product-defects/uat-r02-j02-remediation.test.mjs`. |
| **3** | **Diff against previous accepted source (`4dae91fa..HEAD`)** | Equal to the exact `2` LR03 files added in `955e62ee` (`HT-MVP-G3-LOCAL-FIRST-UAT-LR03-2026-11-20.md`, `run-lr03-six-width-uat.mjs`), the `27` R2/R3 files in `955e62ee..afcd65d4`, plus the delivery package under `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/`. |
| **4** | **Diff against untouched remote PR #159 (`955e62ee..HEAD`)** | Strictly confined to R1/R2/R3 code + tests (`27` files) and `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/`. Zero modifications to `.github/workflows/*`, `vercel.json`, `api/*`, `lib/*`, `scripts/release/*`, `supabase/migrations/*`, or `docs/governance/*`. |
| **5** | **No unrelated file modifications** | Confirmed. Preserved frozen Reader blobs (`watch.tsx`, `live.tsx`, `edition.tsx`, `ReaderDiscussion.tsx`, `ca01-communications.test.mjs`) verified byte-for-byte via `tests/g3-r3-defect-closure.test.mjs`. |
| **6** | **No credentials, personal data, or private test fixtures** | `grep -rnE` scan across `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/` and `git diff 955e62ee..HEAD` confirmed `0` secret tokens (`sb_secret`, `service_role`, `sbp_`, `VERCEL_TOKEN`, `ghp_`, `eyJhbGci`) and `0` real personal emails or test-actor credentials. |
| **7** | **Build reproducibility** | Hermetic zero-secret build (`env -u VERCEL_TOKEN CI=1 EXPO_PUBLIC_HEALTHTIMES_SERVICE_MODE=source-parity EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW=1 EXPO_PUBLIC_HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev npx vercel build --yes`) + `package-preview-artifact.mjs` + `verify-vercel-manifest.mjs --verify --expected-sha HEAD` reproduces **`199`** deterministic files (`153` static routes) and matches exact commit SHA. |
| **8** | **Dependency lockfile integrity** | `git diff --stat 955e62ee..HEAD -- package.json package-lock.json apps/mobile/package.json apps/mobile/package-lock.json` is empty (**zero changes**). |
| **9** | **Preview security invariants** | `api/preview-barrier.js` (SHA-256 `1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418`) seals `newsroom.func`, `communications.func`, `commerce.func` (`403 PREVIEW_MUTATION_BLOCKED`); `49/49` G3 compiled/isolated/tamper tests PASS; `4` CSP inline script hashes preserved; `noindex` on `*.vercel.app` preserved; commerce OFF (`5/5` PASS). |
| **10** | **Documented effect on original G1–G3 ancestry** | `46f3b0b` (G2) -> `7434e70` (frozen G3) -> `fe566927` -> `4dae91fa` -> `955e62ee` -> `afcd65d4` -> `515b9121` -> `local/ht-mvp-g3-client-integrated-preview-01-r4`: strict linear/fast-forward ancestry preserved without rewriting G1, G2, or PR #159 history. Satisfies `icr05b` workflow branch ancestry predicate (`^fix/ht-mvp-owner-uat-p0-` descendant of `7434e70d...`). |

---

## 3. Exact Intended `AUTH-06` Source-Publication Procedure (**NOT EXECUTED**)

Per R4 Section 5, remote publication is **HELD** pending explicit Owner authorization (`AUTH-06: source-only push for independent review`). **Do NOT force-push.** Before executing, verify remote PR #159 HEAD has not drifted from `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`:

```bash
# Step 1 (Guard): Confirm untouched remote ref and fast-forward ancestry BEFORE push
git ls-remote origin refs/heads/fix/ht-mvp-owner-uat-p0-launch-rc1
# Expected: 955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4  refs/heads/fix/ht-mvp-owner-uat-p0-launch-rc1

git merge-base --is-ancestor 955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4 local/ht-mvp-g3-client-integrated-preview-01-r4

# Step 2 (Execute ONLY AFTER explicit Owner AUTH-06 grant): fast-forward + lease guard
git push --force-with-lease=refs/heads/fix/ht-mvp-owner-uat-p0-launch-rc1:955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4 \
  origin local/ht-mvp-g3-client-integrated-preview-01-r4:refs/heads/fix/ht-mvp-owner-uat-p0-launch-rc1
```

*Note:* `--force-with-lease=...:955e62ee...` combined with `merge-base --is-ancestor` strictly enforces a fast-forward update that aborts immediately if `origin/fix/ht-mvp-owner-uat-p0-launch-rc1` moved unexpectedly. This push authorizes CI + `@11-eleven-skm` exact-head review only; it does NOT authorize PR merge, Vercel deployment, staging DB mutation, Paynow activation, or release.

---

## 4. Proposed PR #161 Governance Continuity Entries *(No `docs/governance/` Edit on This Branch)*

To respect PR #161 (`5541e957f372cc8255224d34d080b1ebd31cd6f9`) ownership, zero files under `docs/governance/` were touched on this branch. Once PR #161's governance owner ingests this R4 status:
1. **`docs/governance/HT-MOD-HANDOFF-CURRENT.md`:** Record `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` completed locally on `local/ht-mvp-g3-client-integrated-preview-01-r4` (application code `afcd65d4`; documentation & evidence sealed at final R4 HEAD), holding remote push pending `AUTH-06: source-only push for independent review`, holding Vercel Preview deployment pending CI + `@11-eleven-skm` review + `AUTH-05`, and keeping live multi-role G3 publishing `BLOCKED` pending Issue `#152` G2 (`HT-G2-RECOVERY-PROOF-OWNER-AUTH-01` -> `AUTH-01`/`02`/`03`).
2. **`docs/governance/HT-MOD-AGENT-PROGRESS-LEDGER.md`:** Keep approved baseline progress strictly **`NOT_BASELINED`** (do not replace with synthetic percentages); record E1 (`ht-migration-governor.mjs` intentionally rejecting unclassified `20261102080000` + `20261107130000`), E2 (`icr05c` bound to PR #146 baseline `fe566927`), and E3 (`icr05a` bound to external `AUTH-02`/`AUTH-03` credentials).
3. **`docs/governance/FEEDBACK_STAGE_REGISTER.md`:** Retain `HT-FB-001` (Publisher-owned `HT_P0_EDITORIAL_CLASSIFICATION_FILE` + `571` staging `premium_marker_review` cohort) and `HT-FB-002` (3 quarantined Cloudflare archive leads pending editorial/rights verification).

---

## 5. Mandatory 9-Column Traceability Matrix

| REQUIREMENT | ORIGINAL GATE | EXACT SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Verify local/remote Git & worktree custody (zero drift, clean tree)** | G1 / G3 | `955e62ee` (remote), `515b9121` (local R3), `2a1f8ad7` (primary checkout) | `git ls-remote`, `git worktree list`, `git status --short`, `git merge-base --is-ancestor` | Local git worktree `htp-zw-g3-r2` + GitHub read-only | **`PASS`** (`FF_COMPATIBLE=YES`, `0` drift, clean) | [R4-SOURCE-CUSTODY-AND-PUBLICATION-RECEIPT.md](R4-SOURCE-CUSTODY-AND-PUBLICATION-RECEIPT.md), [r4-custody-ci-exceptions.json](evidence/r4-custody-ci-exceptions.json) | None | G3/G5 Specialist |
| **Preserve dependency lockfiles & frozen Reader components** | G3 / G5 | `afcd65d4` / `515b9121` | `git diff --stat 955e62ee..HEAD -- *package*.json` + `g3-r3-defect-closure.test.mjs` | Local repo + Node `--test` | **`PASS`** (`0` lockfile edits; frozen SHA-1 match) | [g3-r3-defect-closure.test.mjs](../../../tests/g3-r3-defect-closure.test.mjs) | None | G3/G5 Specialist |
| **Prepare `AUTH-06` source-only push without executing unapproved remote push** | G3 | `local/ht-mvp-g3-client-integrated-preview-01-r4` over `515b9121` | Dry-run custody, `grep -rnE` secret/PII scan, exact CLI spec | Local worktree (remote untouched at `955e62ee`) | **`HELD`** (`READY_FOR_OWNER_SOURCE_PUBLICATION_AUTHORIZATION`) | Section 3 above; `0` secrets/PII | Owner grant of `AUTH-06` | Owner |
