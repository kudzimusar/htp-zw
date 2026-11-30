# `HT-MVP-REUNIFICATION-EXEC-01` — Owner-Authorized Publication, Controlled Merge & G2 Recovery Execution Receipt

**Programme:** [`#147` (`HT-MVP-PUBLIC-LAUNCH-01`)](https://github.com/kudzimusar/htp-zw/issues/147) · **Approved Baseline Progress:** **`NOT_BASELINED`**  
**PR Under Certification:** [`#159`](https://github.com/kudzimusar/htp-zw/pull/159) (`fix/ht-mvp-owner-uat-p0-launch-rc1`) · **Independent Reviewer:** `@11-eleven-skm`  
**Owner Directive:** `AUTHORITY_EXPANDED — SOURCE_PUBLICATION_APPROVED — SAFE_MERGES_CONDITIONALLY_APPROVED — G2_READ_ONLY_RECOVERY_PROOF_APPROVED`

---

## 1. Workstream A — PR #159 Publication & Expo Patch Drift Remediation

1. **Ordinary Non-Forced Fast-Forward Push (`955e62ee -> 8a7d52d1`):** Pushed R5 candidate `8a7d52d15e89e70223170bd56354537b7e8a507c` onto `origin/fix/ht-mvp-owner-uat-p0-launch-rc1` via authenticated SSH with zero `--force` and zero history rewrite.
2. **Hosted CI Evaluation (`8a7d52d1`, `23` Workflow Runs):**
   - **`12` `SUCCESS`:** Including **`UI-02 Phase 6A Native Cross-Device Evidence` (`46325273927`, `6/6` jobs)**, **`Phase 10 Candidate Visual Conformance` (`46325274024`, `3/3` jobs incl. Android emulator Maestro `Top Stories` + iOS Simulator + Web/PWA)**, `G5 Web Foundation Certification` (`46325274010`), `HT-MVP-UIAT-01-R3-ICR05B` (`46325274050`), `Validate HealthTimes 2.0` (`46325274021`), `Isolated Reader Endurance` (`46325273917`), `Publisher Read-Only Freshness Probe` (`46325274032`), `UI-01 Phase 3` & `4`, and `UI-04 Reload` & `Phase 5`.
   - **`1` `SKIPPED`:** `UI-WF-01B-R2`.
   - **`10` `FAILURE`:** Inspected `--log-failed` across every failed workflow (`46325273914`, `46325273956`, `46325274033`, `46325274043`, `46325274036`, `46325269983`, `46325273954`, `46325274025`, `46325274023`, plus `readiness` inside `46325273973` where `android-debug-binary` and `ios-simulator-binary` both passed). **100% of failures stemmed from upstream npm SDK 57 patch releases** failing `npm run native:check` (`npx expo install --check`: `expo@~57.0.34`, `expo-constants@~57.0.25`, `expo-notifications@~57.0.26`, `expo-router@~57.0.32`). Notice inside `46325274036` (`Native Reader Product Gates`), all `15` functional product gates passed while `NATIVE_CHECK=failure` was the single blocker.
3. **Minimal Bounded Patch & Local Re-Verification:** Updated only those 4 Expo SDK 57 patch dependencies in [`apps/mobile/package.json`](../../../apps/mobile/package.json) and `apps/mobile/package-lock.json`; verified `CI=true npm run native:check` exits `0` (`Dependencies are up to date` + `tsc --noEmit`), `test:reader-product` **`33/33 PASS`**, and G3 security / closure / governor suites **`71/71 PASS`**. Hosted exact-head re-run URLs and `@11-eleven-skm` exact-head review request are recorded directly on PR [`#159`](https://github.com/kudzimusar/htp-zw/pull/159) post-push.

## 2. Workstream B — Controlled PR Merges & Release Isolation

| PR | Branch -> Base | Decision | Details |
| :--- | :--- | :--- | :--- |
| **[`#153`](https://github.com/kudzimusar/htp-zw/pull/153)** | `fix/ht-g2-rbac-session-boundary` -> `release/ht-mvp-2.0-final` | **`MERGED`** | `46f3b0bd0d7b3da7c929b723e673f7bf73fd424c` marked ready and merged via `--merge --match-head-commit` (`mergeCommit: 48de82ebcaa7abba59725e2de7fe5d8616c13d61`, `2026-11-30T00:05:54Z`). Non-`main` base; `0` `pages.yml` trigger. |
| **[`#156`](https://github.com/kudzimusar/htp-zw/pull/156)** | `feat/ht-g3-client-preview-isolation` -> `release/ht-mvp-2.0-final` | **`RETARGETED & HELD`** | Retargeted base cleanly after `#153` merge; `UNSTABLE` (`42479805629` iOS simulator/aggregate failure) -> **HELD**. |
| **[`#161`](https://github.com/kudzimusar/htp-zw/pull/161)** | `docs/ht-goal-fidelity-stage-control-20261119` -> `main` | **`BLOCK / HOLD`** | Targets `main`, `UNSTABLE` (`11` Nov 19 Web/Playwright failures + aggregate fail), and triggers un-ignored Vercel `11-11/dist` deployment. |
| **`#149` / `#157` / `#158` / `#159` / `#160`** | Stacked release / feature / G3 / parallel PRs | **`HOLD`** | Preserved intact; `#159` pending fresh post-fix CI + `@11-eleven-skm` exact-head approval; `#149` blocked by `main` `pages.yml` + `physical-live-fault-injection`. |

## 3. Workstreams C, D & E Summary

See [`REUNIFICATION-EXEC-01-G2-RECOVERY-AND-UAT-PACKET.md`](REUNIFICATION-EXEC-01-G2-RECOVERY-AND-UAT-PACKET.md) and [`evidence/reunification-exec-01-summary.json`](evidence/reunification-exec-01-summary.json):
- **Actual isolated PG17 restore + 11-RPC pre-G2 quarantine verified** (`RTO=4.07s`, `80,689` / `80,689` rows, `127/127` RLS, `112/112` `schema_migrations`, `49` byte-exact Storage binaries, AES-256-CBC PBKDF2 encrypted private archive `5a354bc2...`, container removed cleanly; awaiting independent DBA/Security acceptance).
- **Zero staging DDL applied; zero public production activation; zero unapproved Paynow/store actions; zero self-certification.**
