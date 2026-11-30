# `HT-MVP-REUNIFICATION-EXEC-01` — Sanitized G2 Recovery Proof, DDL Packet & UAT Continuity Register

**Programme:** [`#147` (`HT-MVP-PUBLIC-LAUNCH-01`)](https://github.com/kudzimusar/htp-zw/issues/147) · **Approved Baseline Progress:** **`NOT_BASELINED`**  
**Controlling G2 Issue:** [`#152`](https://github.com/kudzimusar/htp-zw/issues/152) (R13 `#issuecomment-6717512314`) · **Controlling G3 Issue:** [`#154`](https://github.com/kudzimusar/htp-zw/issues/154)  
**Target Staging Project:** `bzuvntbkevvuhfhqhkua` (PostgreSQL `17.11`)  
**Safety Stance:** Read-only backup and isolated loopback PG 17 restore proof ONLY; **zero** staging DDL/DML writes, **zero** unapproved production activation, and **explicitly NOT self-certified** (requires independent DBA/Security acceptance before any DDL request).

---

## 1. Read-Only Backup & Isolated PG17 Recovery Proof Summary (Workstream C)

- **Authorization:** Executed under `HT-MVP-REUNIFICATION-EXEC-01` (`G2_READ_ONLY_RECOVERY_PROOF_APPROVED`).
- **Private Custodial Store (Strictly Outside Git, `chmod 700`/`600`):** Local private store `20261130-bzuvntbkevvuhfhqhkua/` outside all git worktrees.
- **Isolated Target Container:** Ephemeral loopback-bound `ht-g2-recovery-proof-pg17` (`public.ecr.aws/supabase/postgres:17.6.1.167` at `127.0.0.1:55433`, destroyed immediately after verification via `docker rm -f ht-g2-recovery-proof-pg17`).
- **Measured Restore + Quarantine RTO:** **`4.07s`** (`T0=2026-11-30T01:07:52Z` to `T1=2026-11-30T01:07:56Z` on pre-extracted local SQL dump artifacts into initialized loopback PG 17 target, excluding prior remote network export time).
- **Documented RPO Limits:**
  - `bzuvntbkevvuhfhqhkua` operates on **Supabase Free Tier** without native continuous PITR/WAL archiving.
  - Recovery point is bounded strictly to the read-only logical snapshot window captured cleanly across schema + split public/platform dumps (`08:50`–`09:56` JST / `23:50`–`00:56` UTC); writes occurring during/after the logical export window fall outside the RPO boundary.
  - Snapshot telemetry: `auth.users = 5` (`5` confirmed, `1` banned), `auth.sessions = 2`, `newsroom_sessions = 2,763` (including `15` unrevoked rows captured before any production key/session rotation).

---

## 2. Exact Parity, RLS, Trigger, Quarantine & Storage Binary Verification

| Verification Check | Live Staging (`bzuvntbkevvuhfhqhkua`) | Isolated PG17 Restore (`127.0.0.1:55433`) | Result |
| :--- | --- | --- | :--- |
| Public tables / RLS enabled (`relrowsecurity=true`) | `127` / `127` | `127` / `127` | **EXACT MATCH** |
| Public RLS policies / Storage RLS policies / Auth triggers | `74` public policies | `74` public / `8` storage / `2` auth triggers | **VERIFIED** |
| Total rows across all `128` tables (`127` `public` + `schema_migrations`) | `80,689` | `80,689` (`ON_ERROR_STOP=1` strict binary load) | **EXACT MATCH** |
| Key table row parity (`stories` / `legacy_sources` / `story_tags` / `tags`) | `5,799` / `9,063` / `20,586` / `10,283` | `5,799` / `9,063` / `20,586` / `10,283` | **EXACT MATCH** |
| Secondary table parity (`audit_logs` / `seo_metadata` / `legacy_url_mappings` / `media_usage` / `media_assets`) | `7,989` / `5,786` / `5,786` / `3,299` / `3,278` | `7,989` / `5,786` / `5,786` / `3,299` / `3,278` | **EXACT MATCH** |
| Identity & Governance parity (`staff_profiles` / `newsroom_sessions` / `newsroom_roles` / `schema_migrations`) | `1,358` / `2,763` / `19` / `112` (tip `20261101235919`) | `1,358` / `2,763` / `19` / `112` (tip `20261101235919`) | **EXACT MATCH** |
| Platform tables (`auth.users` / `auth.identities` / `auth.sessions` / `storage.buckets` / `storage.objects`) | `5` / `5` / `2` / `5` / `2,319` | `5` / `5` / `2` / `5` / `2,319` | **EXACT MATCH** |
| Storage binary downloads (`newsroom-public` / `newsroom-private` / `migrated-media`) | `1` / `1` / `2,317` | `1/1` / `1/1` / `47/2,317` verified sample (`49` files, `24,596,627` B, `0` byte mismatches) + full `2,319`-row DB manifest | **BOUNDED_VERIFIED** *(300s CLI cap on `migrated-media`; `8` canceled partial files removed & re-checksummed)* |
| Active Edge Functions inventory | `11` `ACTIVE` functions | Metadata captured via `supabase functions list` | **INVENTORIED** |

### Pre-G2 RPC Quarantine Applied Immediately on Restore Before Enabling Access

All `11` unhardened `SECURITY DEFINER` / pre-G2 RPCs (`9` from `20261107130000` + `2` from `20261102160000`) had `EXECUTE` revoked from `PUBLIC, anon, authenticated` immediately at `T1` (`quarantined_exposed_to_anon_or_auth = 0`), with negative role checks passing (`authenticated` and `anon` both fail with `42501 permission denied for function`):

1. `public.newsroom_revoke_session(uuid, text)`
2. `public.newsroom_progress_assignment(uuid)`
3. `public.newsroom_create_thread(text, text, uuid, uuid, text, timestamptz)`
4. `public.newsroom_set_thread_member(uuid, uuid, boolean)`
5. `public.newsroom_close_thread(uuid)`
6. `public.newsroom_finalize_communication_attachment(uuid)`
7. `public.newsroom_mark_communication_attachment_deleted(uuid)`
8. `public.communications_finalize_attachment(uuid)`
9. `public.communications_delete_attachment(uuid)`
10. `public.newsroom_create_story(jsonb)`
11. `public.newsroom_save_story(uuid, integer, jsonb, text)`

### Encrypted Archive & Export SHA-256 Digests (`chmod 600`, Outside Repo)

| Private Artifact (Under `20261130-bzuvntbkevvuhfhqhkua/`) | SHA-256 Digest |
| :--- | :--- |
| `data/01-roles.sql` | `168a95a9c745af5ed4679751f90419ac9dc434240a213b03e32a06d5664c2308` |
| `data/02-schema.sql` | `fc0ffc15f46fa0182dcfead7a1b65096c647a64202b2bbff0b135d32f2b54a68` |
| `data/02b-schema-platform.sql` | `b7192ab356b7815cd410f1daa04483c1b18a70cc1ce5f2ad0ddc44a7558907d4` |
| `data/03a-data-public-small.sql` (`117` tables) | `bc00e322798a8b0816bfa9ef8a050321d8a102c7331727b40909431aa2e275a1` |
| `data/03b-data-public-audit_logs.sql` | `bfb51419aa1f824997ad525ea947cb66d1f81c6aafc36d67e7b335d931bcdc64` |
| `data/03b-data-public-legacy_sources.sql` | `e7fcd13233f5f7eaa34c017de407fda05830e5b29515b3e1129460b68645a9ab` |
| `data/03b-data-public-legacy_url_mappings.sql` | `bf38b2c8ac6ace164844bf2445d7a5495fc4a99f3be907accbfb15cae5a97f05` |
| `data/03b-data-public-media_assets.sql` | `8b963ebffc1ebaedf272d826be8652bb401dcd54d5bf1c69eed7fda04a7a2b23` |
| `data/03b-data-public-media_usage.sql` | `97625cd554c726154ec57642e36d9e8187bc7ebf21f4bff1b6d539dc2451ec5c` |
| `data/03b-data-public-newsroom_sessions.sql` | `8000c40e91fecbc0c978dd17a2731e7832ba12bf511611d42ae8d94dcdcb4c42` |
| `data/03b-data-public-seo_metadata.sql` | `b66bfea372ec6fdbc95ba660595275a1ec392acc812ba8df7256ce6920bfba7c` |
| `data/03b-data-public-stories.sql` | `15820f8637643b96fcd11630f00446277dfd058ffab80698a03d8eaa763a62b0` |
| `data/03b-data-public-story_tags.sql` | `441ccb7bc28897b286aa4f5cc9ab92ba9415fc33b00446231ef92a69ce00c793` |
| `data/03b-data-public-tags.sql` | `1aab26aca0f95adce79c1f2e91112d95e8649ccc8cda3e7b2d0d0fa6a0725ad5` |
| `data/04-data-platform.sql` | `3aecb6237ec46f39fda6c9fc151c44101455c04f2bed7a7a02913b2284558757` |
| `archives/recovery-proof-verification.json` | `dad03b00ef8643134cd987e68dcd461422501edd0d3657ff20dd598cc8cf285e` |
| `archives/bzuvntbkevvuhfhqhkua-20261130.tar.gz.enc` (`AES-256-CBC PBKDF2`) | `5a354bc2e56de5126366a27a4fa241ee4e6f007d793e38e9c9c94d7b27430078` |

---

## 3. Migration Ledger Reconciliation & Checksum-Bound Post-Recovery G2 DDL Packet

Reconciliation of `112` rows in staging `supabase_migrations.schema_migrations` (tip `20261101235919`) against all `112` local `.sql` files in `supabase/migrations/`:
- **Already Applied on Staging (`110` logical migrations):** All `110` baseline + newsroom + Paynow migrations up through `20261102080000_ht_mvp_paynow_usd01_ambiguous_initiation_safety.sql` (which is already recorded on staging as `version = 20261101235919`, `name = ht_mvp_paynow_usd01_ambiguous_initiation_safety`, alongside `28` other earlier migrations stamped with Management-API timestamps whose `name` columns match the local filenames).
- **Pending Unapplied G2 Migrations (`2` files ONLY — Strictly HELD):**
  1. [`supabase/migrations/20261102160000_ht_mvp_r3_story_title_authority.sql`](../../../supabase/migrations/20261102160000_ht_mvp_r3_story_title_authority.sql) — `sha256: a1dbdeec24009519cc3ec9d52ac6fa76ec75f713cb84ad4033d491a783be123b`
  2. [`supabase/migrations/20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql`](../../../supabase/migrations/20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql) — `sha256: 9f127811265632be4cd61eafcb9114810fc4c3858c99b029e8cb46f365f27daf`

**Prerequisites Before Applying Pending G2 DDL to Staging:**
1. Independent DBA / Security inspection of private archive checksums, quarantine evidence, and RPO limits -> formal **`RECOVERY_PROOF_ACCEPTED`** (no self-certification).
2. Explicit separate **Owner G2 DDL execution authorization** bound to exact SHA-256 digests `a1dbdeec...` and `9f127811...` (alongside controlled `supabase_migrations.schema_migrations` ledger reconciliation so `supabase db push` never replays already-applied stamped migrations).
3. `AUTH-02` (Reporter, Editor-in-Chief, Publisher protected identity provisioning) & `AUTH-03` (10-stage real Journalist -> Editor -> Publisher UAT run).

---

## 4. Preserved Blocked UAT Cases & Cross-Gate Holds (Workstream E)

- **Canonical G2 UAT Blocked Cases Preserved Unwaived (`7` Cases):**
  - `UAT-R05` · `UAT-J01` · `UAT-J02` · `UAT-J04` · `UAT-E01` · `UAT-E02` · `UAT-A03` — all remain **`BLOCKED`** pending `RECOVERY_PROOF_ACCEPTED`, checksum-bound G2 DDL authorization, `AUTH-02` actors, and `AUTH-03` real staging execution.
- **Unweakened Structural Test Holds Preserved:**
  - `E1` `tests/migration/migration-governor.test.mjs` (`32/37 PASS`, fails closed on `20261102080000` [`2e4d28b7...`] and `20261107130000` [`9f127811...`] per frozen 110-entry catalog).
  - `E2` `tests/harness/icr05c-custody-verifier.test.mjs` (`6/7 PASS`, bound to historical `fe566927`).
  - `E3` `tests/harness/icr05a-fault-injection.test.mjs` (`BLOCKED_G2_AUTHENTICATED_UAT`).
- **Owner Content/Visual Feedback & Programme Holds Preserved:**
  - `HT-FB-001` (content freshness hold: WordPress `#33947` on `2026-11-28` vs staging `2026-09-18` archival baseline) and `HT-FB-002` (Hero / Top Stories media coverage in older Preview).
  - G4 Commercial / Paynow (`#150`–`#151`, commerce remains `OFF` / no LIVE Paynow) and G6 Stores remain **`HOLD / NOT RELEASED`**.
