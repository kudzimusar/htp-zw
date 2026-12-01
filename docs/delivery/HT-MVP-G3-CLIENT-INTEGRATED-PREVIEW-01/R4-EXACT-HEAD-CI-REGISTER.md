# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` — Exact-HEAD CI Workflow Census & Post-`AUTH-06` Plan

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147), [`#152`](https://github.com/kudzimusar/htp-zw/issues/152), [`#154`](https://github.com/kudzimusar/htp-zw/issues/154)  
**Historical Remote PR #159 HEAD:** `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` *(stale/non-certifying for R3/R4)*  
**Local R4 Branch Status:** **Source Push Held (`AUTH-06` Pending)** — Exact-head hosted GitHub Actions on the new R4 SHA have **NOT** run yet.

---

## 1. Complete Repository CI Workflow Inventory (`30` Workflows Total)

Every workflow under `.github/workflows/*.yml` was audited on `2026-11-29`. Of `30` repository workflows, **`22`** triggered on PR #159 commit `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` (**`7` SUCCESS / `14` FAILURE / `1` SKIPPED**, comprising `39` individual check-runs + `2` Vercel status contexts), and **`8`** intentionally did not trigger due to PR path or branch filters.

### 1.1 Historical Workflow Census on `955e62ee` *(Explicitly Non-Certifying for R3/R4)*

| Workflow File | Workflow Name | Run ID | Conclusion (`955e62ee`) | Exact Observed Root Cause / Job Summary |
|---|---|---|---|---|
| `validate.yml` | Validate HealthTimes 2.0 | [`44832714212`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714212) | **`SUCCESS`** | Ran `migration-governor-process-safety`, `migration-governor-catalog-integrity` (isolated catalog), `staging-egress-control`, JS/HTML/Newsroom OS validation. |
| `ht-mvp-g5-web-foundation.yml` | HT-MVP-PUBLIC-LAUNCH-01 — G5 Web Foundation Certification | [`44832714140`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714140) | **`SUCCESS`** | `g5-offline-contracts-and-edge-lab` + `g5-account-deletion-disposable-postgres` passed. |
| `ht-mvp-uiat01-r3-icr05b-certification.yml` | HT-MVP-UIAT-01-R3-ICR05B — Session and Evidence Certification | [`44832714358`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714358) | **`SUCCESS`** | `deterministic-security-evidence`, `disposable-postgres-rbac-boundary`, `g3-isolated-artifact-certification` passed; `physical-live-fault-injection-disabled` `SKIPPED` (`if: false`). |
| `ht-mvp-owner-uat-p0-browser-endurance.yml` | HT-MVP-OWNER-UAT-P0 — Isolated Reader Endurance (279-1920) | [`44832714099`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714099) | **`SUCCESS`** | Isolated `source-parity` browser endurance passed across 279–1920px. |
| `ht-mvp-owner-uat-p0-readonly-publisher.yml` | HT-MVP-OWNER-UAT-P0 — Publisher Read-Only Freshness Probe | [`44832714304`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714304) | **`SUCCESS`** | `public-publisher-freshness` + `source-sync-disposable-postgres` passed. |
| `phase10-visual-evidence.yml` | Phase 10 Web/PWA Evidence | [`44832714181`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714181) | **`SUCCESS`** | Final Web/PWA visual evidence passed. |
| `ui04-edition-full-reload-diagnostic.yml` | UI-04 Edition Full Reload Persistence | [`44832713981`](https://github.com/kudzimusar/htp-zw/actions/runs/44832713981) | **`SUCCESS`** | Edition full-reload behavioral regression passed. |
| `ui-wf01b-r2-owner-home-evidence.yml` | UI-WF-01B-R2 Owner Checkpoint Home Evidence | [`44832714296`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714296) | **`SKIPPED`** | Scope-skipped (`if: github.event.pull_request.head.ref == 'feat/ui-wf01a-compact-reader-shell'`). Not a pass. |
| `ag05-nm07-phase7-premium-hospaz.yml` | AG-05 + NM-07 Phase 7 Premium + HOSPAZ | [`44832714292`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714292) | **`FAILURE`** | `BLOCKED_STAGING_402`: `ag05_hospaz_direct_ad_preview` & `ag05_public_story_document` returned HTTP `402 exceed_cached_egress_quota` in both jobs. |
| `nm07-phase6-migrated-corpus.yml` | NM-07 Phase 6 Migrated Corpus Reader | [`44832714336`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714336) | **`FAILURE`** | `BLOCKED_STAGING_402`: `ag05_public_story_document` & `ag05_resolve_public_path` returned HTTP `402 exceed_cached_egress_quota` in both jobs. |
| `uat.yml` | Chromium UAT — Canonical Reader | [`44832714098`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714098) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError on live staging read probe. |
| `native-mobile.yml` | Native Mobile Foundation + Staging + Contracts + Reader + Growth + Security + Certification | [`44832714366`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714366) | **`FAILURE`** | `BLOCKED_STAGING_402`: `Auth settings returned HTTP 402`. |
| `native-reader-product.yml` | Native Reader Product Gates | [`44832714036`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714036) | **`FAILURE`** | `BLOCKED_STAGING_402`: `ag05_public_story_document` & `ag05_resolve_public_path` returned HTTP `402 exceed_cached_egress_quota`. |
| `ui01-phase3-discovery.yml` | UI-01 Phase 3 Discovery Conformance | [`44832714288`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714288) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError. |
| `ui01-phase4-media.yml` | UI-01 Phase 4 Media Conformance | [`44832714410`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714410) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError. |
| `ui03-commercial-reader-conformance.yml` | UI-03 Commercial Reader Conformance | [`44832713997`](https://github.com/kudzimusar/htp-zw/actions/runs/44832713997) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError. |
| `ui04-phase5-reader-ownership.yml` | UI-04 Phase 5 Reader Ownership Conformance | [`44832714184`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714184) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError. |
| `ui05-phase6b-accessibility-states-responsive.yml` | UI-05 Phase 6B Accessibility States Responsive Quality | [`44832714067`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714067) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError. |
| `ui06-phase6c-final-cross-device-certification.yml` | UI-06 Phase 6C Final Recertification After Edition Fix | [`44832714193`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714193) | **`FAILURE`** | `BLOCKED_STAGING_402`: `402 !== 200` AssertionError. |
| `native-certification.yml` | Native Binary Certification | [`44832714276`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714276) | **`FAILURE`** | `android-debug-binary` & `ios-simulator-binary` **PASS**; `readiness` failed (`Auth settings returned HTTP 402`). |
| `ui02-phase6a-native-cross-device.yml` | UI-02 Phase 6A Native Cross-Device Evidence | [`44832714154`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714154) | **`FAILURE`** | `4/4` real simulator/emulator device jobs (`Android phone/tablet`, `iOS phone/tablet`) **PASS**; `Phase 6A contract` failed (`staff_profiles ... received HTTP 402`) -> aggregate failed. |
| `phase10-visual-conformance.yml` | Phase 10 Candidate Visual Conformance | [`44832714285`](https://github.com/kudzimusar/htp-zw/actions/runs/44832714285) | **`FAILURE`** | `Candidate iOS Simulator screenshots` **PASS**; `Web/PWA` failed (`HOSPAZ authority RPC HTTP 402` + `:4174` offline); **`Candidate Android emulator screenshots` failed Maestro `Assert that "Top Stories" is visible`** in `staging` mode (**requires exact-head re-evaluation — never assumed passed or purely 402**). |

### 1.2 Eight Non-Triggered Repository Workflows (Verified Intentional Path / Branch Filters)
- **`5` Paynow PR Path-Filtered Workflows (`ht-mvp-paynow-usd01-r1..r5.yml`):** Trigger on push to dedicated Paynow branches or PRs modifying `lib/paynow-*`, `api/commerce.js`, `supabase/functions/paynow-test-callback/**`, `supabase/migrations/*paynow*`, `tests/migration/paynow-*`, `apps/mobile/tests/ht-ext01a-payment-finance-readiness.test.mjs`, `apps/mobile/app/payment/return.tsx`, or `tests/browser/paynow-r4-return.browser.cjs`. PR #159 + R4 touches zero of those paths.
- **`2` Push-Only Workflows:** `pages.yml` (`main`, `feat/native-mobile-nm07-native-certification`, `deployment/ui-phase0-pages-recovery`), `ui-wf01b-r2-p2-owner-android-apk.yml` (`feat/ui-wf01a-compact-reader-shell`).
- **`1` Foreign PR-Branch Workflow:** `ui-wf02a-search-native-visual.yml` (PR `feat/ui-wf01a-compact-reader-shell` / push `feat/ui-wf02a-search-wireframe-convergence`).

---

## 2. Live Staging `HTTP 402` Quota Status & Unresolved Failures Assessment

- **Supabase Quota Recovery Verified Read-Only (`2026-11-29`):** While all 13 staging-calling workflows hit HTTP `402 exceed_cached_egress_quota` on `2026-11-20` (`955e62ee`), read-only probing against `bzuvntbkevvuhfhqhkua` on `2026-11-29` ([`evidence/r3-connectivity-probe.json`](evidence/r3-connectivity-probe.json)) recorded **`13/13 PASS` with `0` HTTP `402` responses** across `/rest/v1/*`, `/auth/v1/*`, and `/storage/v1/*` (`media` offloaded to `https://healthtimes-media.pages.dev`).
- **Mandatory Integrity Rule:** Prior `2026-11-29` local read-only clearance does **NOT** certify `955e62ee` or R4 on GitHub-hosted runners. Once `AUTH-06` pushes `FINAL_R4_SHA`, hosted workflows MUST run cleanly and prove `0` HTTP `402` recurrences AND resolve whether `Phase 10 Candidate Android emulator screenshots` passes `"Top Stories" is visible` cleanly when staging egress quota is not exhausted!

---

## 3. Local Pre-Push Replay Results (`R3 afcd65d4` + `R4` Custody & Artifact Replay)

| Suite / Check | Source SHA | Environment | Observed Result |
|---|---|---|---|
| `validate.yml` migration-governor & egress core tests (`catalog-integrity`, `process-safety`, `staging-egress-control`) | `515b9121` / R4 | Local Node v22 worktree `htp-zw-g3-r2` | **`12/12 PASS`** (`2` catalog-integrity + `1` process-safety + `9` staging-egress-control; **`19/19 PASS`** when run alongside `g3-r3-defect-closure.test.mjs`) |
| `tests/g3-r3-defect-closure.test.mjs` | `afcd65d4` / R4 | Local Node v22 | **`7/7 PASS`** (hydrates `#418` fix, `h1`–`h4` web & native omission of `aria-level`, frozen SHA-1 integrity, `worktree-guard`, `DEF-003` loopback URI) |
| G3 compiled/isolated/tamper security (`g3-compiled-artifact-security`, `g3-isolated-preview-security`, `g3-manifest-verification-tamper`) | Final re-sealed R4 SHA | Local Node v22 + `.vercel/output` | **`49/49 PASS`** (executed after final R4 commit + `.vercel/output` re-seal; exact final digest reported in receipt) |
| Full `tests/migration/*.test.mjs` (`E1`) | `515b9121` | Local Node v22 | **`32/37 PASS, 5 FAIL`** (expected fail-closed rejection on unclassified `20261102080000` + `20261107130000`; see [`R4-MIGRATION-GOVERNOR-EXCEPTION-RECONCILIATION.md`](R4-MIGRATION-GOVERNOR-EXCEPTION-RECONCILIATION.md)) |
| `tests/harness/icr05c-custody-verifier.test.mjs` (`E2`) | `515b9121` | Local Node v22 | **`6/7 PASS, 1 FAIL`** (`line 87` bound to `UIAT01-R3-ICR06-R4` `fe566927`) |
| Prior R3 `afcd65d4` suites (`r3-*` JSON receipts — zero code changes after `afcd65d4`) | `afcd65d4` | Local Playwright + Disposable PG `16.15` + Live CDN | Reader 6-width LR03 **`78/78`** + **`7/7`** Cloudflare decode; Integrated Demo **`78/78` + `3/3`** interactive; Newsroom **`247/247`**; DB **`88/88`** + UAT **`7/7`**; G5 Edge Lab **`14/14`**. *(Must still be independently verified on pushed exact HEAD by CI + `@11-eleven-skm`.)* |

---

## 4. Mandatory 10-Step Post-`AUTH-06` Hosted GitHub CI Verification Protocol

Once Owner grants `AUTH-06` and executes the fast-forward push of `local/ht-mvp-g3-client-integrated-preview-01-r4` (`FINAL_R4_SHA`) to `origin/fix/ht-mvp-owner-uat-p0-launch-rc1`:
1. Confirm GitHub PR #159 `headRefOid === FINAL_R4_SHA`.
2. Verify all **`22`** triggered workflows (within the `30`-workflow catalog) initiate automatically for `pull_request` on `FINAL_R4_SHA`.
3. Confirm every workflow concludes without reusing historical `955e62ee` runs.
4. Classify every conclusion honestly (verify zero suppressed failures).
5. Investigate any remaining source, native (`Phase 10 Android Top Stories`), migration, or provider failure immediately.
6. Confirm HTTP `402 exceed_cached_egress_quota` does **not** recur across the `13` staging-probing workflows (and verify Cloudflare mirror offload remains active).
7. Verify `g3-isolated-artifact-certification` build provenance matches `buildInfoSha === FINAL_R4_SHA`, workflow checkout SHA `=== FINAL_R4_SHA`, and `.vercel/package-manifest.json` SHA `=== FINAL_R4_SHA`.
8. Preserve `UI-WF-01B-R2` and `physical-live-fault-injection-disabled` `SKIPPED` conclusions strictly as branch-policy skips (never reported as passing).
9. Never mask `BLOCKED_G2_AUTHENTICATED_UAT` (`icr05a`) as PASS.
10. Trigger `@11-eleven-skm` exact-head review against `FINAL_R4_SHA` only after inspecting all exact-head CI artifacts and logs.

---

## 5. Mandatory 9-Column CI Traceability Matrix

| REQUIREMENT | ORIGINAL GATE | EXACT SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Census `30` workflows / `22` PR #159 runs (`955e62ee`) & expose stale non-certifying status** | G3 / G5 / G6 | `955e62ee` (remote untouched) | `gh run list --commit 955e62ee` + per-job `--log-failed` + workflow YAML triggers | GitHub Actions REST API | **`PASS`** (`7` SUCCESS / `14` FAIL [`13` 402-linked, `1` Android `Top Stories`] / `1` SKIPPED; `8` filter-excluded) | [R4-EXACT-HEAD-CI-REGISTER.md](R4-EXACT-HEAD-CI-REGISTER.md) | `AUTH-06` push required for fresh `FINAL_R4_SHA` runs | G3/G5 Specialist |
| **Execute exact-head hosted CI across all triggered workflows on pushed R4 HEAD** | G3 / G5 | Pending pushed `FINAL_R4_SHA` | 10-step Section 4 protocol on `fix/ht-mvp-owner-uat-p0-launch-rc1` | GitHub Actions hosted runners | **`HELD`** (`NOT_EXECUTED` — remote push held pending `AUTH-06`) | Section 4 checklist above | Owner grant of `AUTH-06` + `Phase 10 Android Top Stories` verification | Owner (`AUTH-06`) -> G3/G5 Specialist |
