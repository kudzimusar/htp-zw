# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` — Independent Exact-HEAD GitHub Review Register

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147) (Programme), [`#154`](https://github.com/kudzimusar/htp-zw/issues/154) (G3), [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) (G2)  
**PR Under Review:** [`#159`](https://github.com/kudzimusar/htp-zw/pull/159) (`fix/ht-mvp-owner-uat-p0-launch-rc1`, Draft/open/unmerged)  
**Assigned Independent Reviewer:** `@11-eleven-skm`  
**Current R4 GitHub Review Submission Status:** **`NOT_SUBMITTED — HELD_PENDING_AUTH-06_SOURCE_PUSH`**

---

## 1. Exact Audit of Historical `@11-eleven-skm` Reviews on PR #159

Direct GitHub API query (`gh pr view 159 --json headRefOid,reviews`) on `2026-11-29` confirms three historical reviews exist on PR #159:

| Review ID | Submitted At (UTC) | State | Exact Commit Reviewed (`commit.oid`) | Actual Scope Certified vs Non-Certified Boundaries |
|---|---|---|---|---|
| [`PRR_kwDOUS6D3c8AAAABY95lVw`](https://github.com/kudzimusar/htp-zw/pull/159#pullrequestreview) | `2026-11-19T06:43:50Z` | `CHANGES_REQUESTED` | `e8a2207f4ac7067d562628e85178e1bf762bde13` | Accepted source-level `N1`, `N2`, `N3`, `N5`, `N6`; rejected `N4` CSP (`https:`) and `B2` shared fallback author identity; held `HT-FB-002` media leads. |
| `PRR_kwDOUS6D3c8AAAABY-YVNw` | `2026-11-19T07:32:32Z` | `COMMENTED` | `844bb28620e8cced83a0635626a9dc8cffd7ab35` | Flagged `B2` conflicting WordPress author ID defect (`post.author` vs `_embedded.author[0].id`) and disclosed same GitHub identity authored prior fix commits. |
| `PRR_kwDOUS6D3c8AAAABZOwwCA` | `2026-11-20T05:53:51Z` | `APPROVED` | `4dae91fafc059f46b4fb8692ca7ad97654ba31af` | **Bounded source approval only** (accepted `N4` explicit CSP, `B2` slugless stories, and `R7` `resolveWpAuthorAttribution` under disclosed Owner governance exception). Explicitly held: deployed Preview verification, `HT-FB-002` media leads, G2 authenticated UAT, G4, G5, and G6. |

### Non-Carryover Certification Rule
- `PRR_kwDOUS6D3c8AAAABZOwwCA` (`4dae91fafc059f46b4fb8692ca7ad97654ba31af`) **does NOT certify**:
  1. Untouched remote PR #159 HEAD `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` (LR03 runner commit added after approval);
  2. R2 application commits `2a1f8ad7`, `54d55898`, `94ef3704`, and `e6385811`;
  3. R3 application & documentation commits `afcd65d4f10a67e9b2787c31624be152e6b0ac66` and `515b9121b79bdee884b005e20bedd7d41d33e068`;
  4. R4 branch `local/ht-mvp-g3-client-integrated-preview-01-r4`.
- **Self-Certification Prohibited:** This specialist workspace cannot issue the independent `@11-eleven-skm` acceptance review, and zero review was forged or submitted because `AUTH-06` remote source publication has not yet been granted by the Owner.

---

## 2. Mandatory 12-Item Exact-HEAD Review Checklist for `@11-eleven-skm` *(Post-`AUTH-06` Push)*

Once Owner grants `AUTH-06` and hosted exact-head CI finishes on the new remote PR #159 SHA (`FINAL_R4_SHA`), request a fresh GitHub-native review by `@11-eleven-skm` explicitly inspecting every item below against the **exact pushed commit OID**:

| # | Inspection Domain (Section 7 of R4 Mandate) | Exact Target Files & Verification Evidence |
|---|---|---|
| **1** | **R2/R3 cumulative code diff (`955e62ee..afcd65d4`, 27 code/harness files)** | Confirm zero unintended deletions or edits outside the 27 scoped files; lockfiles (`package.json`, `package-lock.json`, `apps/mobile/package.json`, `apps/mobile/package-lock.json`) unchanged. |
| **2** | **Hydration `#418` and persona-query security** | Inspect [`personaQuery.ts`](../../../apps/mobile/src/preview/personaQuery.ts), [`OwnerPreviewStudio.tsx`](../../../apps/mobile/src/preview/OwnerPreviewStudio.tsx), [`OwnerPreviewStoryWorkspace.tsx`](../../../apps/mobile/src/preview/OwnerPreviewStoryWorkspace.tsx), and [`apps/mobile/app/studio/index.tsx`](../../../apps/mobile/app/studio/index.tsx): confirm SSR and initial client render match `"owner"` before `popstate` / query sync, authentic `/studio/*` ignores `?persona=` completely, and [`evidence/r3-browser-demo-results.json`](evidence/r3-browser-demo-results.json) shows `78/78 + 3/3 PASS` with `0` `#418` errors. |
| **3** | **Real web heading semantics & native compatibility** | Inspect [`a11y.ts`](../../../apps/mobile/src/ui/a11y.ts), `Layout.tsx`, `Cards.tsx`, `Studio.tsx`, `(reader)/index.tsx`, `search.tsx`, `article/[id].tsx`, `author/[slug].tsx`, `premium.tsx`: confirm `headingProps()` emits `h1`–`h4` on web, omits web-only `"aria-level"` on iOS/Android, preserves Studio `390px`/`768px`/`1280px` zero-overlap/clipping layout, and preserves frozen SHA-1 blobs (`tests/g3-r3-defect-closure.test.mjs`). |
| **4** | **Dynamic worktree-guard correctness** | Inspect [`worktree-guard.mjs`](../../../apps/mobile/tests/support/worktree-guard.mjs) and the `6` updated Newsroom test files (`ht-nr05b/c/cb/d/db`, `ht-nr06c`): confirm strict `git status --porcelain -uno === ""` tracked-file cleanliness is preserved without deleting Owner UAT artifacts (`247/247 PASS`). |
| **5** | **Disposable DB & UAT harness changes** | Inspect [`tests/product-defects/uat-r02-j02-remediation.test.mjs`](../../../tests/product-defects/uat-r02-j02-remediation.test.mjs): confirm loopback-only `HT_DISPOSABLE_PG_BASE_URI`, `Platform.OS === "web"` `pushState` check, isolated DB teardown, `7/7` UAT PASS, and `88/88` DB suite PASS on `PostgreSQL 16.15` (`evidence/r3-database-uat-results.json`). |
| **6** | **Staging connectivity diagnostics** | Inspect [`models.ts`](../../../apps/mobile/src/domain/models.ts#L310-L339), [`connectivity.ts`](../../../apps/mobile/src/platform/connectivity.ts), and `g3-connectivity-boundary.test.mjs` (`11/11 PASS`): confirm HTTP `402` is `provider_quota_402`, anonymous `FROM stories` fails closed (`anonymous_direct_denied`), and public RPC HTTP `200` warns `authenticated_role_required` rather than claiming Newsroom auth. |
| **7** | **Cloudflare media integrity & decode verification** | Inspect [`run-lr03-six-width-uat.mjs`](../../../docs/owner-uat/run-lr03-six-width-uat.mjs) and [`evidence/r3-lr03-results.json`](evidence/r3-lr03-results.json): confirm `HEAD` + `GET` magic-byte (`JPEG`/`PNG`/`WebP`) + `naturalWidth > 0` verification (`7/7 PASS`), negative controls (`6/6 PASS`), and `0` leaked `HT-FB-002` leads (`tests/g3-r2-integration-certification.test.mjs`). |
| **8** | **Reader and Newsroom behavior + `HT-FB-005`** | Verify Reader 6-width routes (`78/78 PASS`), `/search` Articles vs Authors scope (`evidence/r3-search-audit.json`), `bodyHtml: null` on Premium stories, and fail-closed `/studio` boundaries (`api/newsroom.js` `7/7` negative tests PASS). |
| **9** | **Preview mutation barrier & CSP/SEO** | Confirm `api/preview-barrier.js` (SHA-256 `1ec72bf8...`) returns `403 PREVIEW_MUTATION_BLOCKED` on compiled `/api/newsroom`, `/api/commerce`, `/api/communications`, `vercel.json` keeps `4` CSP script hashes + explicit media origins + `noindex`, and commerce stays `false` (`49/49` G3 security tests + `14/14` edge lab). |
| **10** | **Migration-governance & custody exceptions (`E1`, `E2`, `E3`)** | Review [`R4-MIGRATION-GOVERNOR-EXCEPTION-RECONCILIATION.md`](R4-MIGRATION-GOVERNOR-EXCEPTION-RECONCILIATION.md): confirm `ht-migration-governor.mjs` was NOT weakened (unclassified `20261102080000` & `20261107130000` cleanly assigned to G4/G2), `icr05c` scope (`fe566927`), and `icr05a` (`BLOCKED_G2_AUTHENTICATED_UAT`) remain honest. |
| **11** | **Compiled artifact, manifest & workflow provenance** | Confirm hosted `g3-isolated-artifact-certification`, `validate.yml`, and `g5-web-foundation` check out the exact pushed commit SHA (`verify-vercel-manifest.mjs --verify --expected-sha $FINAL_R4_SHA`, `199` files, zero secrets) and evaluate whether historical Phase 10 Android `Top Stories` recurs on hosted CI. |
| **12** | **PR #160 semantic compatibility & G2/G4/G6 holds** | Review [`R4-PR159-PR160-COMPATIBILITY-MATRIX.md`](R4-PR159-PR160-COMPATIBILITY-MATRIX.md): confirm PR #160 (`68473405`) stays unmerged/unrebased cleanly (`0` text overlap; `B1` patch watchpoint on `models.ts` / `staging.ts` documented), G2 (`#152` R13) stays held, and G4/G6 stay held. |

**Mandatory Acceptance Rule:** Require a GitHub review (`state` + `commit.oid`) on the exact pushed SHA. If `@11-eleven-skm` returns `CHANGES_REQUESTED`, remediate the exact findings on this implementation branch, generate a new commit SHA, re-run affected tests + `.vercel/output` re-seal, and obtain fresh exact-head approval.

---

## 3. Mandatory 9-Column Independent Review Traceability Matrix

| REQUIREMENT | ORIGINAL GATE | EXACT SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Audit historical `@11-eleven-skm` PR #159 review scope & non-carryover** | G3 / G5 | `4dae91fa` (reviewed) vs `955e62ee` / `515b9121` | `gh pr view 159 --json headRefOid,reviews` | GitHub PR `#159` API | **`PASS`** (bounded N4/B2/R7 on `4dae91fa` only; does NOT cover R2/R3/R4) | Review `PRR_kwDOUS6D3c8AAAABZOwwCA` | New push `AUTH-06` + fresh exact-head review | G3/G5 Specialist |
| **Obtain fresh exact-head `@11-eleven-skm` GitHub review on final R4 SHA** | G3 | Pending pushed `FINAL_R4_SHA` | 12-item Section 7 review checklist + GitHub review state on `commit.oid` | GitHub PR `#159` (held pre-push) | **`HELD`** (`NOT_SUBMITTED` — remote push held; no self-certification) | [R4-INDEPENDENT-REVIEW-REGISTER.md](R4-INDEPENDENT-REVIEW-REGISTER.md) | Owner `AUTH-06` -> fresh CI -> `@11-eleven-skm` | Owner (`AUTH-06`) -> `@11-eleven-skm` |
