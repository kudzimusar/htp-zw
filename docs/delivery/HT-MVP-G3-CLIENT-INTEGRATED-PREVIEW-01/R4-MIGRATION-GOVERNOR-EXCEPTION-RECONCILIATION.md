# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` — CI & Governance Exception Reconciliation (`E1`, `E2`, `E3`)

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147), [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) (G2), [`#154`](https://github.com/kudzimusar/htp-zw/issues/154) (G3), `#150` / `#151` (Paynow Security / Finance)  
**Reconciliation Rule:** Reproduce every non-passing test transparently, distinguish **fail-closed security/custody enforcement** from implementation defects, weaken **zero** guards or manifests, and identify the exact accountable gate owner.

---

## 1. Exception E1 — Migration Governor (`tests/migration/*.test.mjs`: `32/37 PASS, 5 FAIL`)

### 1.1 Live Reproduction & Mechanism Inspection (`2026-11-29`)
Re-running `node --test tests/migration/*.test.mjs` at `515b9121b79bdee884b005e20bedd7d41d33e068` yielded **`32 PASS, 5 FAIL` (`37` total)**:
- `tests/migration/migration-governor-catalog-integrity.test.mjs`: **`2/2 PASS`**
- `tests/migration/migration-governor-process-safety.test.mjs`: **`1/1 PASS`**
- `tests/migration/paynow-edge-callback.test.mjs`: **`17/17 PASS`**
- `tests/migration/paynow-usd01-premium-contract.test.mjs`: **`6/6 PASS`**
- `tests/migration/migration-governor.test.mjs`: **`6/11 PASS, 5 FAIL`** (`Tamper detection`, `PostgreSQL URI parsing`, `Database attestation`, `Governed SQL execution adapter`, `Dependency gap`, and `Atomic ledger wrapping` all **PASS**).

Every one of the `5` failures threw the exact fail-closed error from [`scripts/release/ht-migration-governor.mjs`](../../../scripts/release/ht-migration-governor.mjs#L244-L246) inside `scanMigrationCatalog()`:
```
CRITICAL_FAIL_CLOSED: Unreviewed migration detected: 20261102080000_ht_mvp_paynow_usd01_ambiguous_initiation_safety.sql. All migrations must be explicitly reviewed and categorized before release.
```

### 1.2 Root-Cause, Hash Provenance & Dual Unclassified File Discovery
Direct inspection of `scripts/release/ht-migration-governor.mjs`, [`docs/delivery/ht-mvp-production-migration-manifest.json`](../../ht-mvp-production-migration-manifest.json), [`docs/delivery/ht-g1-r1-migration-inventory.json`](../../ht-g1-r1-migration-inventory.json), and `supabase/migrations/` established the complete technical facts:

1. **Frozen Manifest Scope (`HT-MVP-REL-COM-01-R3`):** The immutable production manifest freezes **`112`** pre-integration migrations (**`102`** baseline + **`6`** canonical commercial DDL + **`2`** canonical reader DDL = **`110`** production plan entries, plus **`2`** quarantined staging-only UAT reconcilers).
2. **Actual Disk Inventory (`114` top-level + `4` held in `candidates/`):** Top-level `supabase/migrations/*.sql` currently holds **`114`** files. Cross-checking disk filenames against the governor's four arrays reveals **two** unclassified top-level migrations (NOT just one):
   - **File A (throws first alphabetically at index 113):** `supabase/migrations/20261102080000_ht_mvp_paynow_usd01_ambiguous_initiation_safety.sql`
     - **SHA-256:** `2e4d28b7178d7846b0e513ee6761850f7a3e785958273b479404bd31aec45f4d`
     - **Git Origin:** Commit `df1e6d8e` (`fix(paynow): fail closed on ambiguous initiation and preserve USD evidence`, `HT-MVP-PAYNOW-USD-01-R1`). Defines `payment_claim_paynow_initiation` and `payment_release_paynow_initiation_lease` (`SECURITY DEFINER`, `service_role` only).
     - **Staging Provenance vs Approval:** Per Issue `#152` R13 (`#issuecomment-6717512314`) and `docs/delivery/HT-MVP-PUBLIC-LAUNCH-01-G1-INTEGRATION-LEDGER.md`, live staging `bzuvntbkevvuhfhqhkua` records tip **`20261101235919`** (`ht_mvp_paynow_usd01_ambiguous_initiation_safety`), whose function behavior matches this SQL statement (`2e4d28b7...`). However, **R13 explicitly rules that content match is NOT historical approval** and **Paynow Security (`#150`) and Finance (`#151`) still have no independent final decisions**.
   - **File B (masked by File A throwing first):** `supabase/migrations/20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql`
     - **SHA-256:** `9f127811265632be4cd61eafcb9114810fc4c3858c99b029e8cb46f365f27daf`
     - **Git Origin:** Commit `5d80096c` (`DEF-G2-SQL-REVOKE-NULL-ACTOR`, G2 PR `#153`). Hardens 9 `SECURITY DEFINER` RPCs with null-actor rejection & `newsroom_session_authorized()`.
     - **Staging Provenance & Approval:** Independently Security APPROVED in G2 PR `#153` (`@11-eleven-skm`, `#pullrequestreview-5812305602`); currently **`UNAPPLIED`** on staging `bzuvntbkevvuhfhqhkua`, gated on `HT-G2-RECOVERY-PROOF-OWNER-AUTH-01` + post-recovery checksum-bound Owner DDL approval (`#issuecomment-6717512314`).
   - **Independently Confirmed by `validate.yml` (`migration-governor-catalog-integrity.test.mjs:34`):** Lines 33–36 of that CI test explicitly copy all migrations *except* `20261102080000_` and `20261107130000_` into an isolated temp directory when verifying the `110`-entry pre-integration manifest!
3. **Held Candidate Migrations (`4` files in `supabase/migrations/candidates/`):** `20261102090000` (`R3` live USD attested, `fd691b8d...`), `20261102130000` (`R5` shared rate, `1a653603...`), `20261102131000` (`R5` identity-bound USD, `fa0d5188...`), and `20261114120000_ht_mvp_g5_account_deletion_contract.sql` (not scanned by `scanMigrationCatalog()`, intentionally held outside production plan).

### 1.3 Individual Justified Dispositions for All 5 Failing Tests

| # | Test Name & Location | Exact Failure Observed | Security vs Defect Classification | Accountable Gate & Owner | Disposition |
|---|---|---|---|---|---|
| **1** | `GOVERNOR: Approved manifest passes read-only immutability verification` ([migration-governor.test.mjs:22](../../../tests/migration/migration-governor.test.mjs#L22)) | `verifyManifest()` -> `buildMigrationPlan("production")` -> `scanMigrationCatalog()` throws `CRITICAL_FAIL_CLOSED` on unreviewed `20261102080000` (and would next reject unreviewed `20261107130000`). | **Expected Fail-Closed Security Rejection.** Governor correctly refuses to silently pass unclassified SQL outside frozen manifest `HT-MVP-REL-COM-01-R3`. | G4 Security (`#150`) + G4 Finance (`#151`) + G2 Migration Authority (`#152`) | **`EXPECTED_FAIL_CLOSED_SECURITY_REJECTION — DO_NOT_WEAKEN`** |
| **2** | `GOVERNOR: All 112 migrations in repository are strictly classified with zero unreviewed files` ([migration-governor.test.mjs:27](../../../tests/migration/migration-governor.test.mjs#L27)) | `scanMigrationCatalog()` throws on `20261102080000`; additionally `assert.equal(catalog.length, 112)` reflects the pre-Paynow/pre-G2 count before `114` top-level files accumulated. | **Expected Security Rejection + Stale Assertion Count (`112` vs `114`).** Updating to `114` is forbidden without formal G4 + G2 approval of both files and a newly signed manifest. | Same (`#150` / `#151` / `#152`) | **`EXPECTED_FAIL_CLOSED_SECURITY_REJECTION — DEFER_TO_G2_G4_MANIFEST_AUTHORITY`** |
| **3** | `GOVERNOR: Production migration plan strictly excludes quarantined staging UAT migrations` ([migration-governor.test.mjs:36](../../../tests/migration/migration-governor.test.mjs#L36)) | `buildMigrationPlan("production")` aborts during `scanMigrationCatalog()` before filtering quarantined entries (`20261029080000`, `20261029090000`). | **Expected Fail-Closed Cascade.** Quarantined exclusions remain intact (`quarantined_staging_only_migrations` unmodified), verified in isolation by `migration-governor-catalog-integrity.test.mjs`. | Same | **`EXPECTED_FAIL_CLOSED_CASCADE — QUARANTINE_INTACT`** |
| **4** | `GOVERNOR: Canonical commercial DDL sequence is preserved in exact order` ([migration-governor.test.mjs:49](../../../tests/migration/migration-governor.test.mjs#L49)) | `buildMigrationPlan("production")` aborts during `scanMigrationCatalog()` on `20261102080000` before checking the 6 commercial DDL files. | **Expected Fail-Closed Cascade.** The 6 commercial DDL entries (`20261029020000`..`20261030100000`) remain exact in manifest & disk. | Same | **`EXPECTED_FAIL_CLOSED_CASCADE — COMMERCIAL_SEQUENCE_INTACT`** |
| **5** | `GOVERNOR: Canonical reader DDL sequence is preserved in exact order` ([migration-governor.test.mjs:58](../../../tests/migration/migration-governor.test.mjs#L58)) | `buildMigrationPlan("production")` aborts during `scanMigrationCatalog()` on `20261102080000` before checking the 2 reader DDL files (`20261101210000`, `20261102160000`). | **Expected Fail-Closed Cascade.** Both reader DDL entries remain exact in manifest & disk. | Same | **`EXPECTED_FAIL_CLOSED_CASCADE — READER_SEQUENCE_INTACT`** |

**Conclusion for E1:** Zero defect in `ht-migration-governor.mjs`. Turning these 5 tests green by adding `20261102080000` or `20261107130000` to an allowlist or bumping `112 -> 114` without formal `#150`/`#151`/`#152` approvals would create a bypass. Note: `validate.yml` runs `migration-governor-process-safety.test.mjs` and `migration-governor-catalog-integrity.test.mjs` (`3/3 PASS`), NOT `migration-governor.test.mjs`.

---

## 2. Exception E2 — ICR05C Custody Verifier (`tests/harness/icr05c-custody-verifier.test.mjs`: `6/7 PASS, 1 FAIL`)

Re-running `node --test tests/harness/icr05c-custody-verifier.test.mjs` at `515b9121` yielded **`6/7 PASS, 1 FAIL`** (`line 87`):
- **Intended Gate:** Historical native cross-device physical certification unit **`HT-MVP-UIAT-01-R3-ICR06-R4-LR01`** (Draft PR `#146`, branch `cert/ht-mvp-uiat01-r3-icr05c-final-physical-cert`), checking whether documentation/Maestro remediation commits after `e7248a67ebb24e236a89b7771168695f511eb3a4` modified any application runtime code relative to **`acceptedR4ApplicationCodeSha`**.
- **Expected Baseline SHA (`acceptedR4ApplicationCodeSha`):** `fe5669278768c2a5cab44670425fcf05a7a7d1a7` (from `docs/delivery/evidence/HT-MVP-UIAT-01-R3-ICR05C-LR01/records/UIAT01-R3-ICR05C-LR01-verification.json`).
- **Actual Candidate SHA:** `515b9121b79bdee884b005e20bedd7d41d33e068` / R4 HEAD — which is **`178` commits ahead** of `fe566927...` (`git rev-list --count fe566927..515b9121 = 178`), legitimately including all G2, R7, G5, R1, R2, and R3 convergence commits across `api/`, `apps/mobile/`, `lib/`, and `supabase/` (`60+` changed files).
- **Root Cause Analysis:** The test does NOT contain a path or ancestry bug — lines 73–87 intentionally compute `git diff --name-only fe566927 HEAD -- apps/mobile/app apps/mobile/src api app lib supabase` to certify that *nothing in runtime code changed since `fe566927`*. Invoking it against the later G3 convergence branch naturally reports non-empty runtime diffs (`6/7` other checks in the file — SHA format/commit resolution, `e7248a67^ = 0fc17ba4`, UI-03 RPC authority, UI-02 `41614064581` records, and `Phase 10` + `UI-02` 20 negative-path simulations — all **PASS**).
- **Correct Invocation:** `git checkout e7248a67ebb24e236a89b7771168695f511eb3a4 && node --test tests/harness/icr05c-custody-verifier.test.mjs` (or against an ICR05C-scoped descendant without runtime diffs). Zero GitHub workflows run `icr05c-custody-verifier.test.mjs` on PR #159.
- **Disposition:** **`OUT_OF_GATE_HISTORICAL_CUSTODY_CONTRACT — PRESERVED_UNMODIFIED`** (neither suppressed nor patched to waive runtime diffs).

---

## 3. Exception E3 — Protected Live Session Fault-Injection (`tests/harness/icr05a-fault-injection.test.mjs:174`)

- **Mechanism Verified ([icr05a-fault-injection.test.mjs:174-247](../../../tests/harness/icr05a-fault-injection.test.mjs#L174-L247)):** Requires Owner-provisioned staging actor credentials (`HEALTHTIMES_UAT_ACTORS_JSON`), live GoTrue password token grant (`/auth/v1/token?grant_type=password`), live `newsroom_register_session` RPC, and live Supabase Management API query (`/v1/projects/bzuvntbkevvuhfhqhkua/database/query`) to prove concurrent Session B survives when Session A is revoked.
- **CI Containment Verified ([ht-mvp-uiat01-r3-icr05b-certification.yml](../../../.github/workflows/ht-mvp-uiat01-r3-icr05b-certification.yml#L36-L39)):** In PR #159 CI, `deterministic-security-evidence` runs syntax check `node --check tests/harness/icr05a-fault-injection.test.mjs` plus `46` offline deterministic/workflow-containment tests; job `physical-live-fault-injection-disabled` is explicitly `if: false`; live fault-injection executes exclusively via external `scripts/release/owner-trusted-uat-bootstrap.mjs`.
- **Disposition:** **`BLOCKED_G2_AUTHENTICATED_UAT`** — remains strictly blocked until Issue `#152` completes `HT-G2-RECOVERY-PROOF-OWNER-AUTH-01` -> `AUTH-01` -> `AUTH-02` -> `AUTH-03`. Zero arbitrary actors or credentials created.

---

## 4. Mandatory 9-Column Exception Traceability Matrix

| REQUIREMENT | ORIGINAL GATE | EXACT SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **E1: Reconcile `tests/migration/*.test.mjs` without weakening fail-closed governor** | G4 / G2 / REL-COM-01 | `515b9121` (code unchanged since `afcd65d4`) | `node --test tests/migration/*.test.mjs` (`32/37 PASS, 5 FAIL`); `catalog-integrity` + `process-safety` (`3/3 PASS`) | Local Node v22 worktree `htp-zw-g3-r2` | **`EXPECTED_FAIL_CLOSED`** on unclassified `20261102080000` (`2e4d28b7...`) + `20261107130000` (`9f127811...`) | [ht-migration-governor.mjs](../../../scripts/release/ht-migration-governor.mjs#L244), [migration-governor.test.mjs](../../../tests/migration/migration-governor.test.mjs#L22-L65) | `#150`/`#151` Paynow approval + `#152` G2 recovery & manifest signing | G4 Security/Finance (`#150`/`#151`) + G2 (`#152`) |
| **E2: Diagnose `icr05c-custody-verifier.test.mjs` line 87 failure** | ICR05C / G6 (`#146`) | `515b9121` vs `fe566927` (`+178` commits) | `node --test tests/harness/icr05c-custody-verifier.test.mjs` | Local Node v22 worktree `htp-zw-g3-r2` | **`6/7 PASS, 1 FAIL`** (`line 87`: non-empty runtime diff since `fe566927`) | [icr05c-custody-verifier.test.mjs](../../../tests/harness/icr05c-custody-verifier.test.mjs#L51-L88) | Wrong gate baseline (hardcoded to `UIAT01-R3-ICR06-R4` `fe566927`) | Historical PR `#146` / G6 Custody Owner |
| **E3: Classify `icr05a-fault-injection.test.mjs` live credential dependency** | G2 (`#152`) | `515b9121` | `node --check icr05a-fault-injection.test.mjs` + `icr05b` (`46/46 PASS`) | Local check + GH Actions containment (`physical-live` `if: false`) | **`BLOCKED_G2_AUTHENTICATED_UAT`** (live login) / **`PASS`** (`46/46` deterministic/containment) | [icr05a-fault-injection.test.mjs](../../../tests/harness/icr05a-fault-injection.test.mjs#L174), [ht-mvp-uiat01-r3-icr05b-certification.yml](../../../.github/workflows/ht-mvp-uiat01-r3-icr05b-certification.yml#L36-L52) | Issue `#152` `AUTH-02` / `AUTH-03` Owner credentials | Owner + G2 (`#152`) |
