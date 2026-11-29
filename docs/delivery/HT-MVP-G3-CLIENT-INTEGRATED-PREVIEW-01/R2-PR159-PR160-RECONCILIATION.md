# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R2` — PR #159 vs PR #160 Consolidation & Compatibility Report (Phase E)

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Scope:** Exact Git ancestry, file-by-file delta, conflict proof (`git merge-tree`), and G2/G4/G6 compatibility between Draft PR #159, Local R2 Candidate, and Parallel Draft PR #160.  
**Rule:** Keep G4 LIVE payments **OFF** and G6 native store submission **HELD**. Do NOT merge any PR without separate Owner authorization.

---

## 1. Exact Git Custody & Ancestor Verification

| Reference | Exact Commit SHA | Relationship / Ancestry |
| :--- | :--- | :--- |
| **`main`** | `6994aa18d37e2189dbc1d3f8efc76a638ee0971c` | Baseline protected default branch (unmodified). |
| **Common Merge-Base (PR #159 ↔ PR #160)** | `4fa9768a7f9ac85fd6d4fa2097af78cf93681b80` | Exact common Git ancestor of PR #159 and PR #160. |
| **Accepted Earlier Application Source** | `4dae91fafc059f46b4fb8692ca7ad97654ba31af` | Historically approved PR #159 application code before LR03 tooling commit. |
| **Remote PR #159 (`fix/ht-mvp-owner-uat-p0-launch-rc1`)** | `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` | `4dae91faf...` + 1 LR03 commit (`docs/owner-uat/*`). **22 changed files** since merge-base `4fa9768a`. Unmodified on remote. |
| **Parallel PR #160 (`feat/ht-mvp-g2g4g6-parallel-close-01`)** | `684734057b0dd3a04d69e85fc2d0ae7534dfc2f2` | Branched from `4fa9768a`. **17 purely additive (`A`) files** since merge-base `4fa9768a`. Unmodified on remote. |
| **Governance PR #161 (`docs/ht-goal-fidelity-stage-control-20261119`)** | `5541e957f372cc8255224d34d080b1ebd31cd6f9` | Governance docs off `main`. Unmodified. |
| **Local R1 Candidate (`local/ht-mvp-g3-client-integrated-preview-01`)** | `2a1f8ad7c0d1f24a6a1401c0819f6e3205a15264` | Branched from `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`. |
| **Local R2 Candidate (`local/ht-mvp-g3-client-integrated-preview-01-r2`)** | `94ef3704324b86c730d9fbb3a55910f393d01630` (code; after `54d55898`) + docs commit | Branched from `2a1f8ad7c0...`; adds A1/A2/A3 fixes + `tests/g3-r2-integration-certification.test.mjs` + R2 package. |

---

## 2. File-by-File Delta & Overlap Proof

### 2.1 Files Changed in Remote PR #159 Since `4fa9768a` (22 Files)
- **CI / Guard / Edge (`7`):** `.github/workflows/ht-mvp-g5-web-foundation.yml`, `api/public.js`, `lib/ag05-capability.js`, `scripts/ci/offline-network-guard.mjs`, `scripts/web/build-provenance.js`, `scripts/web/prepare-phase4-vercel.js`, `vercel.json`
- **App & Author Attribution (`6`):** `apps/mobile/app/+not-found.tsx`, `apps/mobile/app/article/[id].tsx`, `apps/mobile/package.json`, `apps/mobile/src/services/public-web.ts`, `apps/mobile/src/services/source-parity.ts`, `apps/mobile/src/services/wp-author-attribution.ts`
- **Regression & UAT Tooling (`9`):** `apps/mobile/tests/g5-public-web-client.test.mjs`, `apps/mobile/tests/g5-route-metadata.test.mjs`, `apps/mobile/tests/ht-nr05c-video-desk-staging.test.mjs`, `apps/mobile/tests/ht-nr05c-video-desk.test.mjs`, `apps/mobile/tests/r7-b2-wp-author-conflict.test.mjs`, `apps/mobile/tests/source-parity.test.mjs`, `tests/g5-web-edge.test.mjs`, `docs/owner-uat/HT-MVP-G3-LOCAL-FIRST-UAT-LR03-2026-11-20.md`, `docs/owner-uat/run-lr03-six-width-uat.mjs`

### 2.2 Files Added in Parallel PR #160 Since `4fa9768a` (17 Purely New Files)
- **Delivery Docs & Register (`7`):** `docs/delivery/g2g4g6-close-01/A-CONTENT-CONTINUITY-RUNBOOK.md`, `B-NATIVE-COMPLIANCE.md`, `C-G4-CERTIFICATION-AND-OPERATIONS.md`, `D-OWNER-DECISION-REGISTER.md`, `README.md`, `evidence/A-pilot-manifest-continuity-report.json`, `evidence/TEST-EVIDENCE.md`
- **Account Deletion Patch & Operator (`4`):** `docs/delivery/g2g4g6-close-01/patches/B1-in-app-account-deletion.patch`, `scripts/account/process-account-deletions.mjs`, `tests/account/process-account-deletions.test.mjs`, `tests/database/account-deletion-operator.test.mjs`
- **Continuity Tooling (`6`):** `scripts/continuity/capture-reader-snapshot.mjs`, `scripts/continuity/content-continuity.mjs`, `scripts/continuity/snapshot-from-migration-output.mjs`, `tests/continuity/content-continuity.test.mjs`, `tests/continuity/fixtures/redirect-manifest-pilot.json`, `tests/continuity/legacy-url-preservation.test.mjs`

### 2.3 Overlap, Conflict & Migration Check
- **Common Modified Paths (`comm -12`):** **`0` overlapping files** (completely disjoint sets).
- **SQL Migration Collisions:** **`0` overlapping or new migrations** in PR #159 or PR #160 since `4fa9768a` (note PR #160 holds `patches/B1-in-app-account-deletion.patch` unapplied until Owner retention policy `D-05` and H-3 `account_deletion_due_requests` contract).
- **`git merge-tree --write-tree` Conflict Proof:**
  - `git merge-tree --write-tree 955e62ee 68473405` → **Exit `0`** (clean merged tree `3518c36c05cf4cb7b89c40802e10796a5d42c3c0`, **0 conflict markers**).
  - `git merge-tree --write-tree 94ef3704 68473405` → Cleanly disjoint as well because R2 only modified `models.ts`, `connectivity.ts`, `Studio.tsx`, `g3-connectivity-boundary.test.mjs`, `run-lr03-six-width-uat.mjs`, added `tests/g3-r2-integration-certification.test.mjs`, and docs under `docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/` — **0 overlaps with PR #160**!
- **Corrected Ancestor Note:** If PR #160 (`68473405`) is compared via a naive `git diff 955e62ee..68473405` *without* three-way merge/rebase, it appears to lack PR #159's `wp-author-attribution.ts` (`R7-B2`), `offline-network-guard.mjs`, `build-provenance.js`, and LR03 files simply because PR #160 predates them off `4fa9768a`. **NEVER overwrite PR #159 with PR #160 or squash without rebasing PR #160 cleanly onto PR #159 + R2.**

---

## 3. G2 / G4 / G6 Compatibility & R7 Preservation Analysis

- **R7 & Security-Guard Preservation:** Three-way rebase/merge preserves all R7 author attribution (`wp-author-attribution.ts` + `r7-b2-wp-author-conflict.test.mjs`), HTML sanitization (`public-html-sanitizer.mjs`), G3 fail-closed barriers (`api/preview-barrier.js` SHA `1ec72bf8...`), CSP hashes (`vercel.json`), and Staging connectivity/Cloudflare image-decode hardening (R2 A1/A2/A3).
- **G2 Continuity Compatibility:** Merging PR #160's `scripts/continuity/*` + `tests/continuity/*` onto PR #159 + R2 provides immediate read-only `D-03`/`D-07` continuity tooling once staging migrations & G2 credentials unlock — zero changes to G3 public delivery.
- **G4 Commercial Safety (`HELD`):** PR #160's `C-G4-CERTIFICATION-AND-OPERATIONS.md` is documentation only (`C-8` to `C-18` gaps remain open); `EXPO_PUBLIC_HEALTHTIMES_COMMERCE_ENABLED` remains `false`, preserving `100%` of G5/G3 commerce-disabled guards (`5/5 PASS`).
- **G6 Native Safety (`HELD`):** PR #160's `patches/B1-in-app-account-deletion.patch` stays unapplied until G5 deletion contract `H-3` (`account_deletion_due_requests`) and `D-04`/`D-05`/`D-10` Owner decisions, preserving store-submission hold.

---

## 4. Deterministic Reconciliation Procedure (Authorized Order — Execute Only After Owner Consent)

1. **Preserve Remote Baseline:** Keep PR #159 (`955e62ee`), PR #160 (`68473405`), and PR #161 (`5541e957`) untouched until Owner authorizes push/merge.
2. **Stage 1 (G3 Source Convergence — Fast-Forward / Push PR #159):** Upon Owner authorization, fast-forward PR #159 (`fix/ht-mvp-owner-uat-p0-launch-rc1`) to include R2 commits (`local/ht-mvp-g3-client-integrated-preview-01-r2`), wait for `@11-eleven-skm` / peer exact-head review and CI green on exact new HEAD.
3. **Stage 2 (G2/G4/G6 Continuity Rebase — PR #160 onto PR #159+R2):** After Stage 1 settles, rebase `feat/ht-mvp-g2g4g6-parallel-close-01` cleanly onto updated PR #159 HEAD:
   ```bash
   git fetch origin
   git checkout feat/ht-mvp-g2g4g6-parallel-close-01
   git rebase origin/fix/ht-mvp-owner-uat-p0-launch-rc1
   ```
   Verify `R7-B2` (`wp-author-attribution.ts`), `offline-network-guard.mjs`, `build-provenance.js`, A1/A2/A3 fixes, and PR #160's 17 files are all intact (`git diff --name-only`), then re-run CI & full G3 + Continuity tests before any Owner merge approval.
4. **Stage 3 (Governance PR #161):** Handle independently on `main` per 11-11 Tech standard (`PR #16`).
5. **Stage 4 (Post-Rebase G5/G6 Handover):** Track `H-1` through `H-4` (`/?p=<id>` shortlinks, `account_deletion_due_requests` RPC, B1 deletion patch) as separate gate-scoped commits under G5/G6, never bundled silently into G3.

---

## 5. R3 Final Consolidation Re-Evaluation (`CODE_SHA_R3 = afcd65d4` vs PR #160 `68473405`)

Re-verified against all 7 integration domains after closing R3 P0-1 through P0-4:

- **Merge-Tree & Overlap:** `comm -12` between `4fa9768a..afcd65d4` (`27` code/test files outside `docs/delivery/`) and `4fa9768a..68473405` (`17` purely additive files) = **`0` overlapping files**. `git merge-tree --write-tree afcd65d4 68473405` exits `0` with clean tree `3d39f4842b637ef39325faa425d0274b6621d170`.
- **1. Reader & WordPress Source Authority:** R3 `a11y.ts` heading attributes and `Layout`/`Cards`/`search` updates preserve `source-parity.ts`, `wp-author-attribution.ts` (`R7-B2`), `articleMetadata()`, and all PR #159 `p0-*.test.mjs` / `source-parity` guards (`497/497` Batch B PASS; `0` impact on PR #160 `scripts/continuity/*`).
- **2. Media Mapping:** `public-media-mirror.sh verify .vercel/output/static` and `g5-edge-lab.mjs` (`14/14` true) confirm `https://healthtimes-media.pages.dev` remains compiled cleanly with `0` Supabase archive fallback; PR #160's media rights register (`D-07`, `81/100` unverified legacy assets) remains respected.
- **3. G2 RBAC & Schema Migrations:** R3 added `0` SQL migrations. All `88/88` `tests/database/*.test.mjs` suites (including PR #160's `account-deletion-contract` & `source-sync-writer` dependencies) pass cleanly on `PostgreSQL 16.15`, while `ht-migration-governor` `20261102080000` (`32/37`) stays flagged for G2/G4 coordination.
- **4. G4 Paynow & Finance Interfaces:** `EXPO_PUBLIC_HEALTHTIMES_COMMERCE_ENABLED` stays `false`, `commerce.func` stays sealed (`1ec72bf8...`, `49/49` G3 PASS), `g5-commerce-disabled.test.mjs` passes `100%`, and R3's Owner Preview Finance hydration fix leaves sample UI completely isolated from live payments.
- **5. G6 Native Mobile Compatibility:** `headingProps(level)` explicitly strips web-only `"aria-level"` when `Platform.OS !== "web"` (`tests/g3-r3-defect-closure.test.mjs` PASS), `native-certification.test.mjs` & `phase10-visual-conformance.test.mjs` pass `100%`, and PR #160's `B1-in-app-account-deletion.patch` remains unapplied until `H-3`/`D-05`.
- **6. Build Provenance:** Fresh zero-secret R3 build matches exact git SHA (`c4ea2795...` at `afcd65d4`; re-sealed onto final doc HEAD) with all 4 CSP hashes verified (`prepare-phase4-vercel.js`).
- **7. Network Isolation & Security:** Dynamic `worktree-guard.mjs`, `staging-egress-control`, `client-readiness-security`, `icr05b-session-negative` (`36/36` PASS), `api/newsroom.js` boundary (`7/7` PASS), and `/studio?persona=` server-RBAC immunity (`3/3` interactive PASS) all hold simultaneously. **PR #160 remains untouched (`68473405`); rebase/merge requires separate Owner authorization and PR #160 specialist coordination.**
