# HT-MVP-NEWSROOM-STAFF-RECOVERY-01-R2-LR03 — Sanitized Security & Lifecycle Evidence Receipt

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`https://github.com/kudzimusar/htp-zw/issues/147`)  
**Workstreams:** G2 (`https://github.com/kudzimusar/htp-zw/issues/152`) & G3/G5 (`https://github.com/kudzimusar/htp-zw/issues/154`)  
**Pull Request:** Draft PR `#163` (`https://github.com/kudzimusar/htp-zw/pull/163`)  
**Working Branch:** `fix/ht-newsroom-staff-invite-provider-r2-20261201`  
**Prior Starting Verified HEAD:** `ced157bb488b537839ba5c4859d75cee6789e45a`  
**Final Remediation HEAD:** Commit introducing this receipt on `fix/ht-newsroom-staff-invite-provider-r2-20261201` (exact SHA recorded in Draft PR `#163`, GitHub Actions check runs, and PR/Issue comments)  
**Target Release Branch / SHA:** `release/ht-mvp-2.0-final` @ `06aba72a59166f4c99f01bce401ad311bb67f7fc`  
**Protected `main` SHA:** `6994aa18d37e2189dbc1d3f8efc76a638ee0971c`  
**Specialist Disposition:** `ACCEPT_SOURCE_SECURITY_CANDIDATE — READY_FOR_INDEPENDENT_G2_AND_G3_CERTIFICATION`  
**Independent Security Reviewer Status:** `NOT_ASSIGNED` (awaiting independent G2 DBA/Security and G3 review on the pushed exact final commit SHA; self-report does not constitute independent certification)

> **Operational Hold Statement:** No staging DDL, no staging `auth.users`/`staff_profiles`/`authors` writes, no production/release/main edits, no Vercel redeploy, no real client invitations, and no PR merge occurred during this remediation. This receipt contains zero personal emails, credentials, tokens, or secrets.

---

## 1. Authorized Scope & Changed Paths

All LR03 additions and fixes are strictly scoped to the Newsroom staff lifecycle security remediation, isolated PostgreSQL verification, callback/redirect hardening, CI workflow wiring, and sanitized evidence:

- `supabase/migrations/candidates/20261202010000_ht_nr_r2_staff_rbac_ceiling_and_lifecycle.sql` (hardened P0-01..P0-04 SQL functions + Auth sync trigger + restrictive grants; kept unapplied under `candidates/`)
- `api/newsroom.js` (P1-01 `sameOrigin` HTTPS/localhost + malformed host guard, `configuredAccountAccessRedirect` optional `NEWSROOM_ALLOWED_REDIRECT_HOSTS` allowlist, and `bearerInvite` origin-vs-redirect host verification)
- `tests/harness/ht-newsroom-staff-invitation-r2.test.cjs` (provider mock contract, host allowlist, bearer-vs-cookie isolation tests)
- `apps/mobile/tests/ht-nr08-staff-operations.test.mjs` (`bindStaffPublicAuthor` positive/denial tests + service regression tests)
- `apps/mobile/tests/p0-deep-link-security.test.mjs` (cross-origin, malformed, consumed-once, and blocked/expired invite callback tests)
- `tests/database/newsroom-staff-rbac-lifecycle.test.mjs` *(new)* (disposable PostgreSQL 16 verification harness covering canonical baseline + held G2 migrations + candidate migration + 18-row RBAC matrix + SQL suite + rollback/re-apply SHA-256 function def & ACL parity)
- `supabase/tests/ht_nr_r2_staff_rbac_lifecycle.sql` *(new)* (transactional `BEGIN; ... ROLLBACK;` 8-step PostgreSQL verification suite)
- `.github/workflows/ht-newsroom-staff-invite-r2.yml` (added TypeScript `typecheck` and `disposable-postgres-staff-rbac` CI job on `postgres:16-alpine` with TAP assertions)
- `docs/delivery/evidence/HT-MVP-NEWSROOM-STAFF-RECOVERY-01-R2-LR03-SECURITY-RECEIPT.md` *(this sanitized evidence index)*

Untouched protected artifacts preserved:
- `docs/delivery/ht-mvp-production-migration-manifest.json` (immutable `HT-MVP-REL-COM-01-R3` manifest unchanged)
- `.github/workflows/ht-mvp-uiat01-r3-icr05b-certification.yml` (signed-warrant & branch allowlist unchanged; feature branch remains intentionally excluded)
- `release/ht-mvp-2.0-final` (`06aba72a59166f4c99f01bce401ad311bb67f7fc`) and `main` (`6994aa18d37e2189dbc1d3f8efc76a638ee0971c`)

---

## 2. Migration Custody, Checksums & Ledger Reconciliation

### A. Verified SHA-256 Checksums

| Classification | File Path | SHA-256 | Staging Status |
|---|---|---|---|
| Held G2 Reader Title Authority | `supabase/migrations/20261102160000_ht_mvp_r3_story_title_authority.sql` | `a1dbdeec24009519cc3ec9d52ac6fa76ec75f713cb84ad4033d491a783be123b` | Unapplied / Separately Held |
| Held G2 RBAC & Session Boundary | `supabase/migrations/20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql` | `9f127811265632be4cd61eafcb9114810fc4c3858c99b029e8cb46f365f27daf` | Unapplied / Separately Held |
| New G2 Staff RBAC & Lifecycle Candidate | `supabase/migrations/candidates/20261202010000_ht_nr_r2_staff_rbac_ceiling_and_lifecycle.sql` | `ac50dd462769202ec36ecb673a8590e4c120e79afa7aa97256d2355df54fa12a` | Unapplied (`candidates/` only) |

### B. Existing Database Ledger Reconciliation

- **On-disk `supabase/migrations/*.sql` count:** `114` files
  - `110` entries in the immutable `docs/delivery/ht-mvp-production-migration-manifest.json` `catalog` (`HT-MVP-REL-COM-01-R3` production plan; manifest metadata also records `staging_ledger_records_count: 112`, `staging_ledger_tip: 20261102160000`).
  - `2` quarantined staging-only files excluded from the production catalog (`20261029080000_ht_mvp_com_final01_r2_r2_financial_fixture_reconciliation.sql`, `20261029090000_ht_mvp_com_final01_r2_r3_security_privilege_remediation.sql`).
  - `2` unmanifested files excluded from canonical baseline harness replay (`20261102080000_ht_mvp_paynow_usd01_ambiguous_initiation_safety.sql`, `20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql`).
- **On-disk `supabase/migrations/candidates/*.sql` count:** `5` unapplied candidates (`20261102090000`, `20261102130000`, `20261102131000`, `20261114120000`, and `20261202010000`).
- **Live Staging Database (`bzuvntbkevvuhfhqhkua`):** Per verified Moderator census on `2026-12-02T01:15:56Z` (read-only), staging remains at `112` applied migrations with both separately held migrations (`20261102160000`, `20261107130000`) and candidate `20261202010000` unapplied, `5` Auth users, `4` active staff profiles, `0` open invitations, and `0` staff-author bindings. Deployed protected Vercel staging remains `dpl_59u15yBEPVMELLanqkgexp5cCLxr` (`Ready`, deploying accepted `06aba72a59166f4c99f01bce401ad311bb67f7fc`, Vercel SSO active).

### C. Isolated PostgreSQL 16.15 Ordering & Compatibility Proof

In `tests/database/newsroom-staff-rbac-lifecycle.test.mjs`, an isolated loopback PostgreSQL `16.15` (`postgres:16-alpine` on `127.0.0.1:55439`, database `ht_nr_r2_staff_rbac_lifecycle_test`) executed in exact order:
1. Canonical baseline replay via `tests/database/support/canonical-schema.mjs` (`createCanonical()`)
2. Held migration `20261102160000_ht_mvp_r3_story_title_authority.sql`
3. Held migration `20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql`
4. Pre-candidate snapshot (`pg_get_functiondef` SHA-256 digests + `anon`/`authenticated`/`service_role` EXECUTE ACLs across all 6 target signatures)
5. Candidate migration `candidates/20261202010000_ht_nr_r2_staff_rbac_ceiling_and_lifecycle.sql`
6. Full positive/negative DB RBAC matrix, `supabase/tests/ht_nr_r2_staff_rbac_lifecycle.sql` (8 transactional `BEGIN; ... ROLLBACK;` assertions), rollback execution, byte-identical SHA-256 function definition and ACL restoration verification, and clean re-apply of the candidate migration.

### D. Review of Auth-Identity Trigger & Function Changes

All six hardened database objects run `SECURITY DEFINER SET search_path = public, auth` with `EXECUTE` revoked from `PUBLIC` and `anon` (and `newsroom_sync_staff_from_auth()` additionally revoked from `authenticated`):
1. `public.newsroom_create_invitation(text,text,text,text,text,uuid)`: Enforces active unrevoked Publisher/EIC actor with valid registered session, normalizes aliases before checking ceilings, blocks creation of `Publisher / Owner`, limits EIC to the 10 non-administrative editorial roles, and rejects emails already present in `public.staff_profiles` (`P0-02` / `P0-04`).
2. `public.newsroom_change_staff_role(uuid,text)`: Locks target row `FOR UPDATE OF sp`, forbids self-role modification and revoked/deactivated target updates, forbids promoting any account to `Publisher / Owner`, and confines EIC to editorial-to-editorial transitions (`P0-04`).
3. `public.newsroom_revoke_staff(uuid,text)`: Locks target row `FOR UPDATE OF sp`, forbids self-revocation and EIC revocation of protected management roles, blocks downgrading `revoked`/`deactivated` (or non-null `revoked_at`) accounts back to `suspended`, and revokes all active `newsroom_sessions` (`P0-01` / `P0-04`).
4. `public.newsroom_update_staff_status(uuid,text)`: Locks target row `FOR UPDATE OF sp`, blocks `revoked`/`deactivated` -> `active`/`suspended` laundering and unconfirmed `invited` -> `active` transitions, allows `suspended -> active` only when `revoked_at IS NULL`, preserves `revoked_at` on `revoked`/`deactivated`, never restores revoked `newsroom_sessions`, and logs `previous_status`, `new_status`, `actor_role`, `target_role`, and `outcome` (`P0-01` / `P0-04`).
5. `public.newsroom_sync_staff_from_auth()` + trigger `on_auth_user_newsroom_sync` (`AFTER INSERT OR UPDATE OF email_confirmed_at, raw_user_meta_data, email ON auth.users`): Locks matching `newsroom_staff_invitations` and `staff_profiles` rows `FOR UPDATE`, validates `newsroom_invitation_id` UUID + matching lowercase email + matching `auth_user_id`, allows idempotent re-delivery only for already-active non-revoked same-identity users, rejects `cancelled`/`expired` invites, blocks email-only Auth identity takeover (`auth_user_id`, `role_id`, `public_author_id`, historical `revoked`/`deactivated` rows remain immutable), and only transitions matching `status='invited'` with `revoked_at IS NULL` (`P0-02`).
6. `public.newsroom_cancel_invitation(uuid)`: Locks invitation `FOR UPDATE`, enforces Publisher/EIC authority and target-role ceiling, handles `cancelled` idempotently while rejecting `accepted` and `expired` invitations, checks `GET DIAGNOSTICS v_cancelled_rows = ROW_COUNT` (`= 1`), and revokes `staff_profiles` only when `auth_user_id`, lowercase `email`, `role_id`, unactivated `'invited'` status, `revoked_at IS NULL`, and absence of any newer `pending`/`sent`/`accepted` invitation all hold simultaneously (`P0-03`).

### E. Rollback & Recovery Design

- The candidate migration modifies only function definitions, trigger wiring (`on_auth_user_newsroom_sync`), and function `EXECUTE` grants; it adds **zero** table columns or destructive data migrations.
- Before future authorized staging promotion, G2 captures `pg_get_functiondef` + privilege ACL statements from the pre-candidate state (`20261102160000` + `20261107130000` baseline) alongside the encrypted base backup (`docs/delivery/HT-MVP-BACKUP-RECOVERY.md`).
- Rollback executes those captured DDL + `REVOKE`/`GRANT` statements in a single atomic transaction (`BEGIN; ... COMMIT;`) without dropping tables or losing editorial/Auth state; verified in `tests/database/newsroom-staff-rbac-lifecycle.test.mjs` test 8 to produce exact SHA-256 function definition and ACL parity and clean re-apply.

### F. Why Zero Applied Staging Schema Changes Are Necessary for Source-Only Acceptance

Source-only certification evaluates code, SQL logic, privilege boundaries, failure modes, and schema compatibility before any live database state is altered. Executing unreviewed DDL on shared protected staging `bzuvntbkevvuhfhqhkua` prior to independent G2/G3 certification and an explicit Owner warrant would violate separation of duties, mutate staging beyond accepted `06aba72a59166f4c99f01bce401ad311bb67f7fc`, and risk corrupting live test fixtures or existing Auth/staff rows before rollback custody is armed. Isolated PostgreSQL 16.15 proves exact runtime SQL behavior, transaction locking, and rollback deterministically offline while keeping staging intact.

### G. Required Scope of a Future Owner Staging-Operation Warrant

No staging DDL, staff/Auth writes, or real emails may proceed until an explicit signed/documented Owner staging-operation warrant authorizes:
1. Exact SHA-256 checksums and ordered execution of held migrations (`20261102160000` = `a1dbdeec...`, `20261107130000` = `9f127811...`) and promoted candidate `20261202010000` (`ac50dd46...`), plus manifest update governance if promoted to `supabase/migrations/`.
2. Fresh pre-DDL verified encrypted backup & restore custody (`HT-MVP-BACKUP-RECOVERY.md`) + captured exact rollback SQL for `20261202010000`.
3. Independent G2 DBA/Security + G3 source certification against the exact final commit SHA of PR `#163` and explicit authorization to deploy to protected staging.
4. Verified private roster / approved employment roles / trusted internal mailbox configuration (`NEWSROOM_INVITE_REDIRECT_URL`, `NEWSROOM_RECOVERY_REDIRECT_URL`, `NEWSROOM_ALLOWED_REDIRECT_HOSTS`, `SUPABASE_SERVICE_ROLE_KEY`).
5. Explicit bounds permitting genuine internal invitation test(s), Publisher-approved account recovery, canonical WordPress author binding (`1`, `2`, `3`), and authenticated editorial UAT (`UAT-J01`, `UAT-J02`, `UAT-J04`, `UAT-E01`, `UAT-E02`, `UAT-A03`), while keeping LIVE Paynow, production DNS, billing, app stores, and bulk client outreach prohibited.

---

## 3. Defect Register & Local Verification Summary

- **P0-01 (`FIXED`):** `newsroom_update_staff_status` & `newsroom_revoke_staff` fail closed on `revoked`/`deactivated` reactivation and suspension laundering; old sessions stay revoked.
- **P0-02 (`FIXED`):** `newsroom_create_invitation` & `newsroom_sync_staff_from_auth` block existing-email overwrites, Auth UID hijacking, role escalation, and cancelled/expired invite replay while keeping valid repeated callbacks idempotent.
- **P0-03 (`FIXED`):** `newsroom_cancel_invitation` locks `FOR UPDATE`, enforces `ROW_COUNT = 1`, rejects `accepted`/`expired`, handles repeated `cancelled` safely, and scopes unactivated `'invited'` revocation strictly by `auth_user_id` + `role_id` + absence of newer open/accepted invites.
- **P0-04 (`FIXED`):** All 6 SQL functions enforce DB-level Publisher/EIC RBAC ceilings, self-protection, active unrevoked session checks, `SECURITY DEFINER SET search_path = public, auth`, and strict `EXECUTE` ACLs.
- **P1-01 (`FIXED`):** `api/newsroom.js` enforces strict HTTPS/localhost + non-spoofed host checks in `sameOrigin`, optional `NEWSROOM_ALLOWED_REDIRECT_HOSTS` allowlist in `configuredAccountAccessRedirect`, and `bearerInvite` origin-vs-redirect host agreement.
- **P1-02 (`FIXED`):** Preserved invite/recovery `/account-access` password setup without Owner activation leakage; verified malformed, expired/error, consumed-once, and cross-origin callback denials.
- **P1-03 (`FIXED`):** Verified `newsroom_bind_staff_public_author` and `bindStaffPublicAuthor()` preserve canonical WordPress author IDs (`1`, `2`, `3`) without duplicating authors and fail closed for unauthorized roles.

### Local Verification Census (Pre-Commit Exact State on Isolated Docker `postgres:16-alpine` 16.15)

| Suite | Result |
|---|---|
| `tests/database/newsroom-staff-rbac-lifecycle.test.mjs` (`HT_DISPOSABLE_PG_BASE_URI=127.0.0.1:55439`, including `supabase/tests/ht_nr_r2_staff_rbac_lifecycle.sql` 8 assertions & TAP grep check) | **9 PASS / 0 FAIL / 0 SKIP** |
| `tests/database/g2-rbac-session-boundary.test.mjs` (`HT_DISPOSABLE_PG_BASE_URI=127.0.0.1:55439`, TAP grep check) | **10 PASS / 0 FAIL / 0 SKIP** |
| `node --check api/newsroom.js` | **EXIT 0 (PASS)** |
| `npm run test:newsroom:invites` (`tests/harness/ht-newsroom-staff-invitation-r2.test.cjs`, mocked Supabase provider) | **19 PASS / 0 FAIL / 0 SKIP** |
| `npm --prefix apps/mobile run test:ht-nr08` (`apps/mobile/tests/ht-nr08-staff-operations.test.mjs`) | **16 PASS / 0 FAIL / 0 SKIP** |
| `node --test apps/mobile/tests/p0-deep-link-security.test.mjs` | **55 PASS / 0 FAIL / 0 SKIP** |
| `npm --prefix apps/mobile run typecheck` (`tsc --noEmit`) | **EXIT 0 (PASS)** |
| Migration governor CI tests (`migration-governor-catalog-integrity.test.mjs`, `migration-governor-process-safety.test.mjs`) | **3 PASS / 0 FAIL / 0 SKIP** |
| `tests/g3-r2-integration-certification.test.mjs` | **3 PASS / 0 FAIL / 0 SKIP** |
| UI & Security Contract suites (`apps/mobile/tests/ht-mvp-uat04b-staging-contracts.test.mjs`, `apps/mobile/tests/ht-nr-owner-preview.test.mjs`, `apps/mobile/tests/ht-ux-conv-01-dashboard-workspace.test.mjs`, `apps/mobile/tests/identity-security.test.mjs`) | **65 PASS / 0 FAIL / 0 SKIP** |

### UAT Baseline Impact

- **Retained Canonical UAT Baseline:** **23 PASS / 0 FAIL / 7 BLOCKED** (`UAT-J01`, `UAT-J02`, `UAT-J04`, `UAT-E01`, `UAT-E02`, `UAT-A03` remain `BLOCKED`; `UAT-R05` remains subject to separate Owner audio decision). No UAT case is promoted without authorized live execution.
- **What LR03 Unblocks:** Eliminates source-level privilege escalation, account takeover, revoked-account laundering, and cancellation race defects blocking independent G2/G3 certification of PR `#163`.
- **What Remains Blocked Pending Owner Action:** Independent review assignment & sign-off (`NOT_ASSIGNED`), Owner staging DDL/staff-write warrant, protected staging deployment of accepted code, verified staff inbox delivery (`auth/v1/invite`), canonical author bindings, and authenticated Reporter -> EIC -> Publisher -> Reader UAT.
