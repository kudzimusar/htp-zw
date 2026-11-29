# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R3` — Exact Source Custody, Compliance Matrix & CI Review Package

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Remote PR #159 HEAD (Untouched):** `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`  
**R3 Application Code SHA:** `afcd65d4f10a67e9b2787c31624be152e6b0ac66`  
**Reviewer Assigned:** `@11-eleven-skm` *(exact-head peer review awaits Owner push authorization `AUTH-06`)*

---

## 1. Required End-to-End Traceability Matrix (`REQUIREMENT | GATE | SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER`)

| REQUIREMENT | GATE | SOURCE SHA | TEST | ENVIRONMENT | RESULT | EVIDENCE | BLOCKER | OWNER |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P0-1. Fix 12 `?persona=` React `#418` hydration failures + preserve role isolation & watermark** | G3 | `afcd65d4` | [g3-r3-defect-closure.test.mjs](../../../tests/g3-r3-defect-closure.test.mjs) (`3` subtests) + [verify-reader-newsroom-demo.mjs](scripts/verify-reader-newsroom-demo.mjs) (`78/78` + `3/3` interactive) | Chromium `.vercel/output/static` `:8098` + Node | **`PASS`** (`0` `#418`, `0` console errs, `/studio` immune) | [r3-browser-demo-results.json](evidence/r3-browser-demo-results.json), [390px-preview-reporter-finance-denied.png](screenshots-r3/390px-preview-reporter-finance-denied.png), [1280px-preview-reporter-today.png](screenshots-r3/1280px-preview-reporter-today.png) | None | G3/G5 Specialist |
| **P0-2. Expose real web `<h1>`–`<h4>` + native a11y headings + keyboard Tab/labels without layout regressions** | G3 | `afcd65d4` | `tsc --noEmit` (`0`), `g3-r3-defect-closure` (`2` subtests), LR03 (`78/78`), Demo (`78/78` with `h1>=1`, `headingCount>=1`), `234/234` UI suites | Chromium `.vercel/output` (`279`–`1920px`) + RN-Web/Native AST | **`PASS`** (`h1=1`, `0px` overflow, frozen blobs intact) | [a11y.ts](../../../apps/mobile/src/ui/a11y.ts), [r3-browser-demo-results.json](evidence/r3-browser-demo-results.json), [r3-lr03-results.json](evidence/r3-lr03-results.json) | None | G3/G5 Specialist |
| **P0-3. Fix 5 Newsroom worktree-guard failures (`182/187` -> clean isolated execution)** | G3 | `afcd65d4` | `ht-nr02*`, `ht-nr03*`, `ht-nr05b/c/cb/d/db`, `ht-nr06a/c` (`247/247 PASS`) + `g3-r3-defect-closure` | Isolated worktree `htp-zw-g3-r2` (`htp-zw` UAT untouched) | **`PASS`** (`247/247 PASS`, `0 FAIL`) | [worktree-guard.mjs](../../../apps/mobile/tests/support/worktree-guard.mjs) | None | G3/G5 Specialist |
| **P0-4. Close `DEF-003` assertion + run disposable Postgres 16 UAT (`7/7`) & DB suites (`88/88`)** | G2 / G3 | `afcd65d4` | `uat-r02-j02-remediation.test.mjs` + `uat-r02-r03-physical-e2e.test.mjs` (`7/7`) + `tests/database/*.test.mjs` (`88/88`) | Ephemeral `postgres:16-alpine` (`127.0.0.1:55432`, stopped/removed) | **`PASS`** (`7/7` UAT, `88/88` DB); `tests/migration/*.test.mjs` `32/37` (`20261102080000` unreviewed) | [r3-database-uat-results.json](evidence/r3-database-uat-results.json), [R3-DEFECT-CLOSURE-REGISTER.md](R3-DEFECT-CLOSURE-REGISTER.md) | `ht-migration-governor` `20261102080000` (G2/G4 item) | G3/G5 + G2/G4 |
| **Reader 6-width, Cloudflare magic-byte decode, Search & Edge CSP/SEO** | G3 / G5 | `afcd65d4` | LR03 (`78/78` + `7/7` CF), Edge Lab (`14/14`), `/search` Playwright audit (`3/3`), `g5-web-edge`/`p0-*` (`188/188`), Batch B (`497/497`) | Chromium `:8098` + Live Cloudflare CDN + Live WP `id=33947` | **`PASS`** (`0` `402`s, `0` CSP errs, `bodyHtml: null` on Premium) | [r3-lr03-results.json](evidence/r3-lr03-results.json), [r3-g5-edge-lab.json](evidence/r3-g5-edge-lab.json), [r3-search-audit.json](evidence/r3-search-audit.json) | `HT-FB-001` & `HT-FB-002` for live Nov feed sync | G3/G5 + Owner |
| **Staging Connectivity, Fail-Closed Auth/RBAC & Newsroom Read/Negative Boundaries** | G2 / G3 | `afcd65d4` | `probe-staging-connectivity.mjs` (`13/13` DB + `7/7` CF), `g3-connectivity-boundary` (`11/11`), `ht-nr04..16` + `identity`/`ca01` (`243/243`), `api/newsroom.js` (`7/7`) | Live Staging `bzuvntbkevvuhfhqhkua` (read-only) + Node mocks | **`PASS`** (read-only/denials); **`BLOCKED`** live multi-role workflow | [r3-connectivity-probe.json](evidence/r3-connectivity-probe.json), [r3-g5-edge-lab.json](evidence/r3-g5-edge-lab.json) | G2 `AUTH-01`–`AUTH-03` (`#152`, `7` UAT cases) | Owner + G2 (`#152`) |
| **Real Multi-Role Editorial Flow (`Reporter -> Editor -> Publisher -> Reader`)** | G2 / G3 | `afcd65d4` | 10-stage acceptance contract & executable G2 runbook; `icr05a-fault-injection` live login fails as expected without secrets | Staging `bzuvntbkevvuhfhqhkua` (unmutated) | **`BLOCKED`** (`Stages 1–7, 9`); **`PASS`** (`Stages 8, 10`) | [R2-G2-DEPENDENCY-CONTRACT.md](R2-G2-DEPENDENCY-CONTRACT.md) | `2` migrations (`20261102160000`, `20261107130000`), `0` Reporter/Editor, `UAT-R05/J01/J02/J04/E01/E02/A03` | Owner + G2 (`#152`) |
| **PR #159 + R3 vs PR #160 (`68473405`) Consolidation & G4/G6 Compatibility** | G1–G6 | `afcd65d4` vs `68473405` | `comm -12` (`0` overlap) + `git merge-tree --write-tree` -> `3d39f484...` (`0` conflicts) | Local Git object graph | **`PASS`** (clean tree; G4 OFF, G6 HELD) | [R2-PR159-PR160-RECONCILIATION.md](R2-PR159-PR160-RECONCILIATION.md) | Owner coordination & rebase consent | Owner + PR #160 Specialist |
| **Compiled Sealed Preview Artifact, Secrets & Tamper Security** | G3 | `afcd65d4` -> Final R3 HEAD | `vercel build` (`0` secrets) + `package-preview-artifact` + `public-media-mirror.sh verify` + `verify-vercel-manifest` + `49/49` G3 security tests + `36/36` security/egress | Isolated `.vercel/output` (NEVER deployed) | **`PASS`** (`READY_FOR_OWNER_REVIEW_PUBLICATION` / local sealed) | [R3-PREVIEW-ARTIFACT-MANIFEST.md](R3-PREVIEW-ARTIFACT-MANIFEST.md), [R3-CERTIFICATION-RECEIPT.md](R3-CERTIFICATION-RECEIPT.md) | Owner push auth (`AUTH-06`) + deploy consent (`AUTH-05`) | Owner + `@11-eleven-skm` |

---

## 2. Exact Code & Harness Diff From Remote PR #159 (`955e62ee..afcd65d4`, 27 Files Outside Delivery Docs)

- **R2 Hardening Preserved (`955e62ee..94ef3704`):** `models.ts` (`+16`), `connectivity.ts` (`+216/-36`), `Studio.tsx` (`+43/-15` R2 + R3 `+23/-9` -> `+66/-24` total), `g3-connectivity-boundary.test.mjs` (`+324`), `run-lr03-six-width-uat.mjs` (`+163/-33`), `g3-r2-integration-certification.test.mjs` (`+255`).
- **R3 Additions/Fixes (`e6385811..afcd65d4`):**
  - Hydration `#418` & query immunity: `personaQuery.ts` (`+34`), `OwnerPreviewStudio.tsx` (`+64/-21`), `OwnerPreviewStoryWorkspace.tsx` (`+5/-3`), `apps/mobile/app/studio/index.tsx` (`+10/-4`).
  - Cross-platform semantic headings & accessibility: `a11y.ts` (`+28`), `Layout.tsx` (`+27/-7`), `Cards.tsx` (`+14/-6`), `index.tsx` (`+1`), `search.tsx` (`+4/-3`), `article/[id].tsx` (`+2/-1`), `author/[slug].tsx` (`+2/-1`), `premium.tsx` (`+2/-1`), `Studio.tsx` (`headingProps` + labels).
  - Worktree guards: `worktree-guard.mjs` (`+72`), `ht-nr05b` (`+2/-10`), `ht-nr05c` (`+2/-12`), `ht-nr05cb` (`+2/-12`), `ht-nr05d` (`+2/-5`), `ht-nr05db` (`+3/-6`), `ht-nr06c` (`+2/-5`).
  - UAT/DB harness & R3 tests: `uat-r02-j02-remediation.test.mjs` (`+65/-23`), `g3-r3-defect-closure.test.mjs` (`+182`).

---

## 3. Exact Proposed Owner Authorization & Independent `@11-eleven-skm` Review Procedure

**Do NOT run any push without explicit Owner approval (`AUTH-06`).** When authorized, fast-forward PR #159's remote branch (`fix/ht-mvp-owner-uat-p0-launch-rc1`, never force-push) from this verified local R3 HEAD (`FINAL_R3_SHA` recorded in [`README.md`](README.md)):

```bash
# Run only AFTER explicit Owner authorization (AUTH-06):
git push origin local/ht-mvp-g3-client-integrated-preview-01-r3:fix/ht-mvp-owner-uat-p0-launch-rc1
```

Then `@11-eleven-skm` inspects on the exact pushed commit SHA:
1. GitHub CI green across web build, compiled `.vercel/output` security/manifest checks, and disposable Postgres 16 DB suites.
2. Hydration `#418` fix across direct `?persona=` URLs, reloads, Back/Forward navigation, and `/studio` query immunity.
3. Cross-platform semantic `h1`–`h4` headings and frozen SHA-1 file preservation.
4. Dynamic `worktree-guard.mjs` without Owner UAT file deletion.
5. Remaining G2 blockers (`AUTH-01`–`AUTH-04`) preserved strictly unbypassed.
