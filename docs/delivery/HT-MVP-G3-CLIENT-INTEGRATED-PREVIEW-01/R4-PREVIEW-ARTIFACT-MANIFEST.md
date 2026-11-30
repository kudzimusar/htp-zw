# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R4` — Sealed Local Preview Artifact Manifest & Rollback Control

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** [`#147`](https://github.com/kudzimusar/htp-zw/issues/147), [`#152`](https://github.com/kudzimusar/htp-zw/issues/152), [`#154`](https://github.com/kudzimusar/htp-zw/issues/154)  
**Build Profile:** `reader-only-preview` (`serviceMode: "source-parity"`, `previewLocked: true`, `EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW: "1"`, `EXPO_PUBLIC_HEALTHTIMES_MEDIA_BASE_URL: "https://healthtimes-media.pages.dev"`)  
**Remote Deployment State:** **`NOT DEPLOYED / HELD`** — Local `.vercel/output` artifact only. Zero Vercel deployments altered.

---

## 1. Exact Source-to-Artifact Provenance Chain

Because R4 modifies **zero** application, edge, CSP, or lockfile sources after `CODE_SHA_R3 = afcd65d4f10a67e9b2787c31624be152e6b0ac66`, the compiled web application and serverless barrier remain functionally identical to the verified R3 build while `.vercel/output/static/build-info.json` and `.vercel/package-manifest.json` are cryptographically re-sealed to match the exact committed final R4 branch SHA (`FINAL_R4_SHA`).

| Artifact Checkpoint | Git SHA | File Count | Sealed Barrier (`api/preview-barrier.js`) | Verified Aggregate SHA-256 Digest | Verification Command & Status |
|---|---|---|---|---|---|
| **R3 Application Pre-Docs Build** | `afcd65d4f10a67e9b2787c31624be152e6b0ac66` | `199` (`153` routes) | `1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418` | `c4ea2795b40baef578314a81b876b98065e337f145d2237463936190ab8a9a87` | Historical R3 pre-docs seal (`PASS`) |
| **R3 Final Docs Seal** | `515b9121b79bdee884b005e20bedd7d41d33e068` | `199` (`153` routes) | `1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418` | `d108209cef0e734197b4b02b3dab460dc75f010f2a6c18d8f21f4b5a8293ce84` | Verified on `2026-11-29`: `verify-vercel-manifest.mjs --verify --expected-sha 515b9121...` (`PASS`) |
| **R4 Final Sealed Artifact** | `FINAL_R4_SHA` *(committed on `local/ht-mvp-g3-client-integrated-preview-01-r4` prior to gitignored `.vercel/` re-seal)* | `199` (`153` routes) | `1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418` | Recorded directly in the R4 return receipt (`static/build-info.json` + `.vercel/package-manifest.json`) | Verified immediately post-commit via `verify-vercel-manifest.mjs --verify --expected-sha "$FINAL_R4_SHA"` + `49/49` G3 security tests (`PASS`) |

### Exact Re-Seal & Verification Command Sequence
```bash
env -u VERCEL_TOKEN CI=1 \
  EXPO_PUBLIC_HEALTHTIMES_SERVICE_MODE=source-parity \
  EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW=1 \
  EXPO_PUBLIC_HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev \
  npx vercel build --yes < /dev/null
node scripts/web/package-preview-artifact.mjs
bash scripts/ci/public-media-mirror.sh verify .vercel/output/static
node scripts/web/verify-vercel-manifest.mjs --verify --expected-sha "$(git rev-parse HEAD)"
node --test tests/g3-compiled-artifact-security.test.mjs \
  tests/g3-isolated-preview-security.test.mjs \
  tests/g3-manifest-verification-tamper.test.mjs
```

---

## 2. Security, CSP, Secret, Cost & Rollback Invariants

- **Hermetic Zero-Secret Build:** Uses `.vercel/project.json` (`prj_preview_isolated`, `team_preview_isolated`), `env -u VERCEL_TOKEN CI=1`, zero `SUPABASE_SERVICE_ROLE_KEY`, zero `sb_secret` / `sbp_`, zero `PAYNOW_INTEGRATION_KEY`.
- **Function Barrier:** `api/preview-barrier.js` (`2,125` bytes, SHA-256 `1ec72bf8...`) replaces `newsroom.func`, `communications.func`, and `commerce.func` in compiled output with fail-closed `403 PREVIEW_MUTATION_BLOCKED` while preserving `public.func`.
- **CSP & SEO Headers (`vercel.json`):** `4` inline script SHA-256 hashes verified during `vercel build`; zero `'unsafe-eval'`; `frame-src 'none'`; explicit `img-src` / `media-src` origins (Cloudflare archive, YouTube thumbnails, exact staging host, HealthTimes hosts); `X-Robots-Tag: noindex, nofollow` on `*.vercel.app`.
- **Cost & Remote Protection:** Zero Vercel API mutations, zero `vercel curl` invocations (`$0` incremental spend); both existing preview/staging projects remain untouched behind Vercel SSO (`302`).
- **Rollback Plan:**
  - Local rollback inside `htp-zw-g3-r2`: `git checkout local/ht-mvp-g3-client-integrated-preview-01-r3` (`515b9121`) or `fix/ht-mvp-owner-uat-p0-launch-rc1` (`955e62ee`).
  - Remote PR #159 (`955e62ee`), PR #160 (`68473405`), PR #161 (`5541e957`), Staging Supabase (`bzuvntbkevvuhfhqhkua`), Vercel projects, and primary checkout `/Users/shadreckmusarurwa/Project AI/htp-zw` (`2a1f8ad7`) remain **100% unmodified**.
  - Wait for Owner `AUTH-06` -> hosted exact-head CI -> `@11-eleven-skm` acceptance -> Owner `AUTH-05` before any protected Preview deployment (`vercel env run -- node scripts/web/g5-preview-verify.mjs --base https://<deployment>.vercel.app --browser`).
