# HealthTimes 2.0 — Incoming Programme Moderator Continuity / 2026-12-05

**Record:** HT-MVP-MODERATOR-TAKEOVER-20261205-R1  
**Verified at:** 2026-12-05T04:07:06.511Z (GitHub source/PR/CI and live read-only staging SQL; other Mac execution receipts are separately classified as reported).  
**Governance:** [11-11-GM-GC-001 v1.0.0 pinned](https://github.com/kudzimusar/11-11-tech/blob/e6f8795fc3232f4228ee464a59b9289003879945/governance/global-moderator/STANDARD-v1.0.md); adoption must follow project/Owner gate. Central PR #16 remains Draft/open/unmerged at read.  
**Project authority:** [Programme #147](https://github.com/kudzimusar/htp-zw/issues/147), [G2 #152](https://github.com/kudzimusar/htp-zw/issues/152), [G3/G5 #154](https://github.com/kudzimusar/htp-zw/issues/154). Owner's latest explicit bounded decisions prevail; this record grants no new execution authority.  
**Scope:** Programme moderator continuity only. No application/source changes, migration, deployment, provider dispatch, staff invite, billing, DNS or merge authorized by this record.

## Owner goal and immutable programme gates
Make HealthTimes 2.0 a functioning secure public health-news Reader and authenticated Newsroom, then certified commercial services and native apps. Preserve original #147 **G1–G6** without narrowing exit criteria: **G1** unified reviewable engineering candidate; **G2** authorized migration provenance + real authenticated staging newsroom/newsletter UAT and Owner signoff; **G3** independently verified publishing/public-reader readiness; **G4** distinct finance/security real-merchant certification; **G5** certified Owner-approved public web release with monitoring/rollback; **G6** signed native apps and actual store release receipts. These are not all certified.

Canonical 30-case UAT historical evidence is **23 PASS / 0 FAIL / 7 BLOCKED / 0 Owner-authorized deferred**. Communications `COM-UAT-01..18` are **NOT_RUN**. Neither figure is a newly completed UAT claim.

## Independently verified source custody
| Ref | Current exact SHA | Scope/state |
|---|---|---|
| `main` | `6994aa18d37e2189dbc1d3f8efc76a638ee0971c` | protected source; unchanged |
| `release/ht-mvp-2.0-final` | `06aba72a59166f4c99f01bce401ad311bb67f7fc` | release branch; distinct from main |
| Draft PR #163 | `59dddb6e6687c76421addc3caa47177e7f62e03d` | Newsroom invitation/source; open, unmerged |
| Draft PR #164 | `538e3480e12721fefcd61bbd292f1bfa94e7f079` | Reader source; open, unmerged |
| Draft PR #165 | `4c146ee69eba9b9760416fe89ec37479e7b4ad46` | unified Customer UAT source; open, unmerged |
| **Draft PR #166** | **`08defff3b7b321177a06d8fcb0af1992eaad4f46`** | Communications candidate; 6 commits ahead / 0 behind PR #165 base; open, unmerged |

PR #166 changed from former `8206517cc7dc4681258fec78839cf509c70c5ca5` **by one descendant commit affecting only** the communications candidate SQL and its DB regression test. The SQL adds explicit `service_role` to two EXECUTE revocations; test `G2-03` checks staging-default function privileges and effective `PUBLIC` ACL via `aclexplode`. New Git SQL blob `fd3eb8b0a2b37646f89a01a5da051937cfd170b9`; specialist-reported SHA-256 `ecda6920f5d899d2289c9f378e77b7af73d9d81b40a3ddfe36c0a34ce4638d1f`. **Git blob independently re-read; SQL SHA-256 not independently recalculated in this moderator runtime.**

## Exact current decision gate
1. **Phase 0 read-only preflight accepted historically.** Six warrant errata corrected in Owner-private record; five finite owner-controlled recipient emails deferred to the Phase-3 hard stop. Do not publish those emails or use wildcard address substitutes.
2. **Owner previously signed Phase 1 for OLD SHA `8206517c...` + OLD candidate checksum `86a59583...` only**: staging-only risk exception `DEC-UAT-01`, Gate A verified fresh encrypted/off-device backup and real isolated PG17.11 restore/tests `DEC-UAT-02A`, then Gate B staging SQL only if every gate passed `DEC-UAT-02B`. This was NOT a production or independent-DBA certification.
3. Existing Mac execution specialist returned `BLOCK_PHASE1_PREAPPLY_PROOF` on old candidate because staging `pg_default_acl` gave `service_role` unintended EXECUTE on two authenticated-only RPCs. It halted BEFORE live staging DDL, correctly respecting gate. Owner-private encrypted backup, actual isolated PG17.11 restore and 9/9 old suite were specialist-reported; not independently rerun here.
4. Previous moderator chose strict least-privilege Option 2. Specialist has now reported new SQL/test fix on PR #166 HEAD `08defff3...`, isolated-restored PostgreSQL 17.11 `6/6` ACL parity, rollback/reapply `5→0→5`, and new `10/10 PASS, 0 FAIL, 0 SKIP` test suite; prior SQL reportedly fails newly added regression. **Source diff independently inspected; physical Mac test execution remains a specialist receipt, not an independent DBA certification.**
5. **Moderator gate: `BLOCK_PHASE1_GATE_B_PENDING_OWNER_EXACT_SHA_REBIND`.** The old Owner signature CANNOT authorize a different candidate file/HEAD. Do not execute live staging SQL before Owner explicitly rebinds the Phase-1 Gate B approval to new exact HEAD and SHA-256, and the original fresh-backup/current-baseline/restore/ACL/negative-test STOP checks are reverified by the authorized operator.

## Independently verified live STAGING READ ONLY
The correct HealthTimes staging project returned PostgreSQL **17.11**, **115** applied migrations (tip `20261202010000`), **zero** `20261205010000` candidate ledger rows, **zero** new communications candidate RPCs, legacy `communications_record_campaign_result` definition MD5 `41e051f74f70570067a7fc17956cea65`, and **127/127** public tables RLS-enabled at this takeover. **No SQL mutation** was made. This live read does not certify source deployment or backup custody.

## CI and review separation
At the takeover's new PR #166 HEAD `08defff3...`, 22 GitHub workflow runs: **14 success, 4 skipped, 1 failure, 3 in progress**. The failed workflow is `HT-MVP-UIAT-01-R3-ICR05B`; Native Binary Certification, UI-02 Phase 6A and Phase 10 Candidate Visual Conformance were still executing. This is **not a terminal clean CI census**; re-fetch exact SHA and run/job logs before any later acceptance. The older HEAD's terminal 16/4/2 workflow status MUST NOT be relabeled as current new-HEAD results. `@11-eleven-skm` submitted **COMMENTED** (not APPROVED) against previous HEAD; no independent post-patch DBA certifier is established. Owner staging-only waiver does not cure those release-certification holds.

## Active work / agent-and-risk register
| Track / task | Accountable role | Actual status | Reviewer | Next action / classification |
|---|---|---|---|---|
| COM Phase1 Option 2 / PR #166 | SAME existing G3/G5 MacBook specialist; actual prior local receipts recorded in #152/#154 | Candidate returned; **not claimed currently running** | Independent DBA **NOT_CERTIFIED**; `@11-eleven-skm` COMMENTED previous SHA | Owner exact-SHA rebind; no Gate B execution beforehand (**OWNER_POLICY/RELEASE_GATE**) |
| G2 recovery and staging controls / #152 | Existing G2 DBA/Security workstream, separate from communications author | Historical proof, independent review gap | Separately accountable DBA **NOT_ASSIGNED/NOT_VERIFIED** | Preserve PG17 backup/restore evidence and strict security boundary |
| Unified Reader/Newsroom / Draft #163–165 | Existing G3/G5 integration lane | Bounded prior source acceptance, all unmerged | Distinct source reviewer only as cited in controlling issues | No rediscovery; physical authenticated UAT still required |
| ICR05B & Phase10 Android | Release Engineering/G2 governance; Native Android specialist (assigned identity not independently established) | Exact-head failure/in-progress classification, not product UAT completion | Independent release certifier NOT_CERTIFIED | Separate release-gate evidence; do not suppress failures |
| Provider/COM-UAT Phase2–4 | Existing G3/G5 lane, under future Owner warrant | **NOT_STARTED / HELD** | Provider/security signoffs outstanding | No deployment, secrets, sends, staff invites, DNS, payments or customer UAT without separate permissions |

Do not mistake GitHub comments or assignments for evidence of an actively running agent. Only an actually dispatched/returned tool/session proves execution. The private warrant is in Owner-controlled storage; do not copy it into this public repo.

## Progress / gate ledger
**Formal accepted work-package coverage: `NOT_BASELINED`** — the Owner-approved frozen package denominator cannot be independently established, so no fabricated percentage. G1 engineering candidate source accepted with holds, **not merged**; G2 partial technical preflight, **not certified**; G3 source readiness partial, authentic runtime/public publishing **not certified**; G4 **held**; G5 **NO-GO**; G6 **not released**. COM-UAT 18/18 remain `NOT_RUN` (not automatically FAIL).

## Next ONE decision + hard boundary
**Owner decision:** either expressly **rebind** the previously signed `DEC-UAT-01/02` staging-only Phase-1 Gate B authority to **PR #166 HEAD `08defff3b7b321177a06d8fcb0af1992eaad4f46` and SQL SHA-256 `ecda6920f5d899d2289c9f378e77b7af73d9d81b40a3ddfe36c0a34ce4638d1f`**, subject to all original Gate A integrity/backup/no-drift verification and exact PG17.11 acceptance criteria; or continue to HOLD. A rebind, if made, is NOT permission for Phase2–4, provider sends, production, billing, DNS, staff invitations or merges. It is not a waiver of original G1–G6 certification.

**Successor instructions:** read #147/#152/#154 and exact central governance standard; re-read the latest PR #166 HEAD/parent diff, current workflow statuses, review objects, staging read-only ledger and Owner rebind decision. If anything changes mark `CUSTODY_DRIFT`, stop affected work, and issue one ACCEPT/REMEDIATE/BLOCK based on precise evidence. Update current agent/progress/risk and handoff records at every material return. Keep security-sensitive archives, secrets and private recipient addresses outside public GitHub.

**Continuity custody:** This record is introduced on a **governance-only Draft PR**, separate from every application/source PR. Until approved and merged, label it `PR_PENDING`; do not state `COMMITTED_ON_MAIN`. Historical checkpoints remain in #147/#152/#154. Owner authority for merge/Preview/production/billing/DB/DNS/stores: **HELD**, except the historical old-SHA Phase1 staging-only signature that now requires explicit exact-new-SHA rebind.

## Incoming Moderator exact-source remediation adjudication — 2026-12-05T04:13:23.634Z
**One specialist-return disposition: `ACCEPT_OPTION2_BOUNDED_SQL_SOURCE_CORRECTION`** at exact PR #166 HEAD `08defff3b7b321177a06d8fcb0af1992eaad4f46`, **source/isolated-proof reporting only; no staging execution certification**. GitHub independently verifies one descendant commit from `8206517cc7dc4681258fec78839cf509c70c5ca5`, two files changed (SQL exactly two `, service_role` revocations; `G2-03` +106 lines), no unrelated application or rollback changes. The moderator **independently recomputed SHA-256 of complete 41,001-byte GitHub SQL content**: `ecda6920f5d899d2289c9f378e77b7af73d9d81b40a3ddfe36c0a34ce4638d1f`, matches specialist and Git blob `fd3eb8b0a2b37646f89a01a5da051937cfd170b9`; the SHA-256 routine self-tested against `abc`.

**Evidence separation:** developer's isolated staging-parity PostgreSQL 17.11 `G2-03` red-before/green-after regression, `10/10 PASS`, `6/6` ACL matrix, `5→0→5` rollback/reapply, AEAD backup custody/readback remain **specialist-executed, not independently rerun with a separate DBA identity**. The earlier review object `COMMENTED` on old HEAD is not `APPROVED`. This acceptance does not substitute for independent DBA or production release.

**Repeat live read-only verification:** `bzuvntbkevvuhfhqhkua` PostgreSQL 17.11, 115 migrations, tip `20261202010000`, 0 candidate migration ledger entries, 0 candidate RPC functions, legacy MD5 `41e051f74f70570067a7fc17956cea65`, 127/127 public tables RLS. **No writes**. New-head PR workflow snapshot remains 22 runs: 14 success, 4 skipped, 1 failed (ICR05B deterministic-security-evidence; sibling disposable PG and G3 isolated artifact jobs passed), 3 in progress (Phase6A, Native Binary, Phase10). Re-fetch before future release statements.

**Gate:** `BLOCK_PHASE1_GATE_B_PENDING_OWNER_EXACT_SHA_REBIND`, separate from bounded source `ACCEPT`. No authority exists to apply the modified SQL to live staging because Owner signature was pinned to prior SHA+checksum. **Next ONE action:** seek Owner signature re-binding existing `DEC-UAT-01/02` staging-only Gate B, preserving original Gate A controls. If signed, the SAME existing Mac specialist must recheck HEAD/checksum/backup/restore/live baseline, run only permitted single-transaction SQL on correct staging, independently check post-apply ACLs, preserve ledger, document STOP/rollback boundaries, and publish sanitized #152/#154/#147 receipts. No provider send, deploy, fixture, invite, merge, money, DNS, production or publication. `COM-UAT-01..18=NOT_RUN`. Formal accepted-package coverage `NOT_BASELINED`. This record remains **PR_PENDING**, not merged.
