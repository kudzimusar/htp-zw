# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R5` — EXACT-HEAD CI AND INDEPENDENT ACCEPTANCE RECEIPT

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` ([`#147`](https://github.com/kudzimusar/htp-zw/issues/147))  
**Approved Baseline Progress:** **`NOT_BASELINED`**  
**Controlling G3 Issue:** [`#154`](https://github.com/kudzimusar/htp-zw/issues/154) · **G2 Dependency Issue:** [`#152`](https://github.com/kudzimusar/htp-zw/issues/152)  
**PR Under Certification:** [`#159`](https://github.com/kudzimusar/htp-zw/pull/159) (`fix/ht-mvp-owner-uat-p0-launch-rc1`, Draft/open/unmerged)  
**Mandatory Final R5 Recommendation:** **`BLOCKED_SOURCE_PUBLICATION_AUTHORITY`**  
**Full G3 Product Gate Status:** **`NOT ACCEPTED / BLOCKED`** *(separately blocked until real Issue `#152` G2 authenticated editorial publishing evidence is accepted)*

---

## 1. Starting and Final Source SHAs
- **Remote Starting HEAD (`origin/fix/ht-mvp-owner-uat-p0-launch-rc1`):** `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` *(verified zero remote drift via `git fetch origin fix/ht-mvp-owner-uat-p0-launch-rc1` and `git ls-remote origin` on `2026-11-29`)*.
- **Verified R4 Candidate HEAD (`local/ht-mvp-g3-client-integrated-preview-01-r4`):** `7daba0d3e59ed5d6da8cf40954e5b40dc930242c` *(preserved untouched; strict fast-forward descendant of `955e62ee`: `git merge-base --is-ancestor 955e62ee 7daba0d3` = `YES`)*.
- **Accepted Earlier `@11-eleven-skm` Source Check-Point:** `4dae91fafc059f46b4fb8692ca7ad97654ba31af` (`PRR_kwDOUS6D3c8AAAABZOwwCA`).
- **R3 Application Source SHA:** `afcd65d4f10a67e9b2787c31624be152e6b0ac66` *(zero application/runtime/lockfile/migration changes in `515b9121`, `7daba0d3`, or this local R5 evidence branch)*.
- **Local R5 Evidence Branch:** `local/ht-mvp-g3-client-integrated-preview-01-r5` *(in `/Users/shadreckmusarurwa/Project AI/htp-zw-g3-r2`; sealed `.vercel/output` rebuilt & verified at active R5 HEAD)*.
- **Primary Owner Checkout (`/Users/shadreckmusarurwa/Project AI/htp-zw`):** Untouched at `2a1f8ad7c0d1f24a6a1401c0819f6e3205a15264` (preserving `docs/owner-uat/*` and `:8091`).

## 2. Owner Source-Publication Authorization Receipt (`AUTH-06`)
- **Status:** **`MISSING / NOT_GRANTED`** (`BLOCKED_SOURCE_PUBLICATION_AUTHORITY`).
- **Verification Checked (`2026-11-29`):** Inspected PR `#159` comments/reviews (`13` comments / `3` reviews), Issue `#154` (`46` comments), and Issue `#147` (`22` comments). Zero `AUTH-06: source-only push for independent review` authorization exists in any repository issue, PR, or this R5 assignment brief (which explicitly states: *"Owner authorization `AUTH-06` is required before this phase. This task does not grant it."*).
- **Exact Prepared Non-Forced Fast-Forward Command (Held Pending `AUTH-06`):**
  ```bash
  # Ordinary fast-forward push ONLY (NO --force, NO --force-with-lease):
  git push origin \
    7daba0d3e59ed5d6da8cf40954e5b40dc930242c:refs/heads/fix/ht-mvp-owner-uat-p0-launch-rc1
  ```
  *(Owner may alternatively authorize pushing the R5 evidence commit tip `FINAL_R5_SHA` on `local/ht-mvp-g3-client-integrated-preview-01-r5`, which also fast-forwards `955e62ee` with zero runtime code diff after `afcd65d4`.)*

## 3. Actual Remote Publication Result
- **Not executed.** Strictly held at Phase B gate because `AUTH-06` has not been granted. Zero pushes, force-pushes, PR replacements, or PR `#160` / `#161` moves occurred.

## 4. GitHub PR #159 Final HEAD
- **Unchanged:** [`https://github.com/kudzimusar/htp-zw/pull/159`](https://github.com/kudzimusar/htp-zw/pull/159) (`Draft`, `OPEN`, unmerged) remains at **`955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`**.

## 5. Complete CI Census (`955e62ee` Stale vs Held Exact-Head Runs)
- **Hosted Exact-Head Runs on `7daba0d3` / R5:** **NOT EXECUTED** (`0` runs triggered because `AUTH-06` push is held).
- **Historical Remote `955e62ee` Census (`30` Repo Workflows):** `22` triggered (**`7` SUCCESS / `14` FAILURE / `1` SKIPPED** — explicitly non-certifying for R3/R4/R5) + `8` excluded by PR path/branch filters (`5` Paynow path-filtered, `2` push-only, `1` `ui-wf02a`). See [`R4-EXACT-HEAD-CI-REGISTER.md`](R4-EXACT-HEAD-CI-REGISTER.md).
- **Post-Seal Local Security & Closure Replay:** `49/49 PASS` (`g3-compiled-artifact-security`, `g3-isolated-preview-security`, `g3-manifest-verification-tamper`) + `19/19 PASS` (`staging-egress-control`, `migration-governor-catalog-integrity`, `migration-governor-process-safety`, `g3-r3-defect-closure`).

## 6. Android / iOS / Web Results
- **Fresh Hosted Exact-Head Device / Browser Runs on `7daba0d3` / R5:** **NOT EXECUTED** (`BLOCKED_SOURCE_PUBLICATION_AUTHORITY`).
- **Historical `955e62ee` Device/Web Findings Still Requiring Fresh Proof Post-`AUTH-06`:**
  - `Phase 10 Candidate Visual Conformance` (`44832714285`): iOS Simulator **PASS**; Web/PWA failed (`HOSPAZ authority RPC HTTP 402` + `:4174` offline); **Android emulator job `136621389704` failed Maestro `Assert that "Top Stories" is visible`** (must be re-verified honestly on hosted CI — never assumed caused by `402`).
  - `UI-02 Phase 6A` (`44832714154`): `4/4` real phone/tablet emulator/simulator evidence jobs **PASS**; contract (`staff_profiles ... HTTP 402`) & aggregate **FAIL**.
  - `Native Binary Certification` (`44832714276`): Android debug & iOS simulator binaries **PASS**; `readiness` (`Auth settings HTTP 402`) **FAIL**.
- **Prior Local Web Verification on Identical Code SHA `afcd65d4` (Pre-Push Evidence Only):** Reader 6-width LR03 `78/78 PASS`, Integrated Demo `78/78 + 3/3` interactive PASS (`0` React `#418`), G5 Edge Lab `14/14 PASS`.

## 7. Supabase & Cloudflare Media Verification (`2026-11-29` Read-Only Probe)
- Executed fresh live read-only probe [`evidence/r5-connectivity-probe.json`](evidence/r5-connectivity-probe.json) (`2026-11-29T10:49:42.718Z`) against staging `bzuvntbkevvuhfhqhkua` without any mutation:
  - **Supabase API (`13/13 PASS`):** `0` HTTP `402` errors across `/rest/v1/*`, `/auth/v1/*` (`v2.199.0`), `/storage/v1/*`, and public RPCs; anonymous `FROM stories` and `newsroom_current_context` cleanly fail closed with `HTTP 401` (`42501`). *(Historical Nov 20 HTTP 402 confirmed cleared in read-only probe; hosted runner re-verification still required post-`AUTH-06`.)*
  - **Cloudflare CDN (`https://healthtimes-media.pages.dev`, `7/7 PASS`):** All `7` showcase assets return `HTTP 200` on `HEAD` & `GET`; `.vercel/output/static` verified compiled to Cloudflare mirror via `public-media-mirror.sh verify` (`0` Supabase archive fallback).
  - **Live WordPress (`healthtimes.co.zw/wp-json/wp/v2/posts`):** Reachable; latest post `id=33947` (`chirumhanzu-95-percent-viral-suppression-children-hiv`, `2026-11-28T18:53:26`), confirming the 71-day freshness hold (`HT-FB-001` / `HT-FB-002`).

## 8. Reviewed Code & Regression Changes Preserved (`955e62ee..7daba0d3`)
- Zero runtime/code/lockfile/migration edits added in R5 (or R4). Preserves `27` audited code/test/harness files (`+1,565 / -213`) introduced in `955e62ee..afcd65d4`: connectivity classifier (`models.ts`, `connectivity.ts`), Cloudflare magic-byte decode (`run-lr03-six-width-uat.mjs`), responsive Studio header (`Studio.tsx`), `?persona=` React `#418` hydration fix (`personaQuery.ts`, `OwnerPreviewStudio.tsx`, `OwnerPreviewStoryWorkspace.tsx`, `studio/index.tsx`), cross-platform `h1`–`h4` headings (`a11y.ts` + Reader/Studio routes), dynamic `worktree-guard.mjs` + `6` Newsroom suites, `DEF-003` loopback PG harness (`uat-r02-j02-remediation.test.mjs`), and R2/R3 regression tests (`g3-r2-integration-certification.test.mjs`, `g3-r3-defect-closure.test.mjs`), plus zero diff on `package*.json`, `vercel.json`, `.github/workflows/*`, `supabase/migrations/*`, and `docs/governance/*`.

## 9. Independent Reviewer & Exact Commit Decision
- **Assigned Reviewer:** `@11-eleven-skm`.
- **R5 Decision Status:** **NOT SUBMITTED (`HELD_PENDING_AUTH-06`)** — cannot request an exact-head GitHub review on `7daba0d3e59ed5d6da8cf40954e5b40dc930242c` while remote PR #159 remains at `955e62ee`.
- **Prior Review Non-Carryover:** Historical `APPROVED` review `PRR_kwDOUS6D3c8AAAABZOwwCA` covers `4dae91fafc059f46b4fb8692ca7ad97654ba31af` only and does NOT certify R1–R5. Self-approval is prohibited.

## 10. All Remaining Failures & Blocked Tests
- **`E1` [`tests/migration/*.test.mjs`](../../../tests/migration/migration-governor.test.mjs) (`32/37 PASS, 5 FAIL`):** [`ht-migration-governor.mjs`](../../../scripts/release/ht-migration-governor.mjs#L244) rightly fails closed on unclassified `20261102080000_ht_mvp_paynow_usd01_ambiguous_initiation_safety.sql` (`2e4d28b7...`, Paynow `#150`/`#151`) and `20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql` (`9f127811...`, G2 `#152`). Preserved unweakened; `validate.yml` (`3/3`) passes cleanly on the frozen 110-entry pre-integration manifest.
- **`E2` [`tests/harness/icr05c-custody-verifier.test.mjs`](../../../tests/harness/icr05c-custody-verifier.test.mjs#L87) (`6/7 PASS, 1 FAIL` at line 87):** Bound to historical PR `#146` `fe566927`; preserved unmodified (`OUT_OF_GATE_HISTORICAL_CUSTODY_CONTRACT`).
- **`E3` [`tests/harness/icr05a-fault-injection.test.mjs`](../../../tests/harness/icr05a-fault-injection.test.mjs#L174):** **`BLOCKED_G2_AUTHENTICATED_UAT`** (requires Owner-provisioned `AUTH-02`/`AUTH-03` actors).
- **Historical `955e62ee` CI Failures:** `14` runs (`13` staging HTTP `402` + `1` unresolved Android Maestro `Top Stories` assertion) require fresh exact-head CI post-`AUTH-06`.

## 11. PR #160 Reconciliation Status
- Untouched remote Draft PR [`#160`](https://github.com/kudzimusar/htp-zw/pull/160) (`feat/ht-mvp-g2g4g6-parallel-close-01` at `684734057b0dd3a04d69e85fc2d0ae7534dfc2f2`, `17` additive files off `4fa9768a`): **`0` overlapping files**; `git merge-tree --write-tree` produces a clean zero-conflict tree (`d8963c0b0ebc88276b0c0b959d5816f9d1125e9d` at `7daba0d3`, re-verified at R5 tip). Zero rebase or merge executed; [`R4-PR159-PR160-COMPATIBILITY-MATRIX.md`](R4-PR159-PR160-COMPATIBILITY-MATRIX.md) preserves `B1` patch `models.ts`/`staging.ts` watchpoint and `icr05b` branch filter.

## 12. G2 Dependency & Migration-Governance Status
- Issue [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) R13 (`#issuecomment-6717512314`) remains controlling: requires narrow **`HT-G2-RECOVERY-PROOF-OWNER-AUTH-01`** (read-only export + isolated restore + independent DBA `RECOVERY_PROOF_ACCEPTED`) before checksum-bound DDL approval of `20261102160000` (`a1dbdeec...`) & `20261107130000` (`9f127811...`), `AUTH-02` Reporter/Editor-in-Chief invites, `AUTH-03` 10-stage UAT (`UAT-R05, J01, J02, J04, E01, E02, A03` all kept `BLOCKED`), and Publisher `HT-FB-001` / `HT-FB-002` freshness classification. Zero staging mutations or generic G2 planning runs created.

## 13. Client Preview Eligibility (Read-Only Gate Check)
- **Not yet eligible for deployment authorization (`AUTH-05`)** solely because **`AUTH-06` -> fresh hosted exact-head CI -> `@11-eleven-skm` exact-head acceptance** have not executed yet.
- Locally on committed HEAD, `.vercel/output` passes source/build SHA binding (`verify-vercel-manifest.mjs`), `199`-file deterministic digest, sealed `api/preview-barrier.js` (`1ec72bf8...` -> `49/49` security PASS), Cloudflare media verify, zero `service_role` secrets, `4` CSP script hashes, `noindex` headers, commerce OFF (`false`), and explicit archival/`SAMPLE_ONLY` labeling.
- Read-only HTTP HEAD check to `https://healthtimes-client-preview.vercel.app` on `2026-11-29` returned `HTTP/2 404` (`x-vercel-error: DEPLOYMENT_NOT_FOUND`); zero Vercel projects, settings, or deployments were modified (`$0` cost).

## 14. Rollback & Security Guarantees
- **Rollback:** Local `local/ht-mvp-g3-client-integrated-preview-01-r4` remains untouched at `7daba0d3e59ed5d6da8cf40954e5b40dc930242c`; `local/ht-mvp-g3-client-integrated-preview-01-r3` at `515b9121`; remote PR `#159` at `955e62ee`; primary Owner checkout at `2a1f8ad7`. Reverting local R5 requires only `git checkout local/ht-mvp-g3-client-integrated-preview-01-r4`.
- **Security:** `0` secrets or PII in committed files/artifacts; `0` force-pushes; `0` staging writes; `0` weakened migration governors; `0` unapproved deployments or payments.

## 15. One Next Release-Related Decision
**Owner explicitly grants `AUTH-06: source-only push for independent review` to execute the ordinary non-forced fast-forward push of `7daba0d3e59ed5d6da8cf40954e5b40dc930242c` (or committed R5 evidence tip) to `origin/fix/ht-mvp-owner-uat-p0-launch-rc1`, enabling fresh hosted exact-head CI (including Android `Top Stories`) and `@11-eleven-skm`'s exact-head GitHub review.**

---

## R5 9-Column Compliance Matrix

| REQUIREMENT | ORIGINAL GATE | EXACT SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Phase A: Verify custody, zero drift & protected-path integrity** | G1 / G3 | `955e62ee` -> `7daba0d3` | `git fetch`, `ls-remote`, `merge-base --is-ancestor`, `diff` protected paths | Worktree `htp-zw-g3-r2` + GitHub read-only | **`PASS`** (`FF_COMPATIBLE=YES`, `0` drift, `0` protected edits) | [`r5-publication-authority-block.json`](evidence/r5-publication-authority-block.json) | None | G3/G5 Specialist |
| **Phase B–D: `AUTH-06` push, hosted exact-head CI & `@11-eleven-skm` review** | G3 / G5 | Held at `7daba0d3` (PR `#159` at `955e62ee`) | Inspected PR `#159`, Issue `#154`, Issue `#147` for `AUTH-06` | GitHub API (no push executed) | **`BLOCKED_SOURCE_PUBLICATION_AUTHORITY`** (`0` pushes, no self-review) | [R5-EXACT-HEAD-ACCEPTANCE-RECEIPT.md](R5-EXACT-HEAD-ACCEPTANCE-RECEIPT.md) | Owner `AUTH-06` grant -> CI -> `@11-eleven-skm` | Owner (`AUTH-06`) -> `@11-eleven-skm` |
| **Fresh live staging & Cloudflare readiness probe (read-only)** | G2 / G3 | `bzuvntbkevvuhfhqhkua` (`20261101235919`) | `probe-staging-connectivity.mjs` + `curl -sI` + `public-media-mirror.sh verify` | Live Staging + Cloudflare + WP `#33947` | **`PASS`** (`13/13` Supabase `0` `402`s, `7/7` CF; WP `#33947` confirmed) | [`r5-connectivity-probe.json`](evidence/r5-connectivity-probe.json) | Hosted CI re-run + `HT-FB-001/002` + G2 (`#152`) | Owner + G2 (`#152`) |
| **Artifact integrity, G3 security & PR #160 text compatibility** | G1–G6 | Final R5 tip | `verify-vercel-manifest.mjs`, `49/49` G3 security, `19/19` core/closure, `git merge-tree` | Local `.vercel/output` (NEVER deployed) | **`PASS_LOCAL_HELD_REMOTE`** (`199` files, `0` secrets, `0` conflicts) | [R4-PREVIEW-ARTIFACT-MANIFEST.md](R4-PREVIEW-ARTIFACT-MANIFEST.md) | `AUTH-06` -> CI -> `@11-eleven-skm` -> `AUTH-05` | Owner + G3/G5 Specialist |
