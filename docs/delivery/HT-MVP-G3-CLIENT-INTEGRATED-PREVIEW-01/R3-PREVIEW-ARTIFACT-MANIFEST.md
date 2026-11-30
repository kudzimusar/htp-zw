# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R3` — Sealed Local Preview Artifact Manifest (Phase 11)

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** `#147` (Programme), `#152` (G2 Dependency), `#154` (G3 Current Workstream)  
**Build Profile:** `reader-only-preview` (`serviceMode: "source-parity"`, `previewLocked: true`, `EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW: "1"`)  
**Remote Deployment State:** **NOT DEPLOYED / HELD (`HOLD_RELEASE`)** — Local `.vercel/output` artifact only.

---

## 1. Fresh R3 Artifact Provenance & Integrity Digests

R2's artifact digest (`16b0867e...`) was superseded; this R3 artifact was freshly built cleanly from `CODE_SHA_R3 = afcd65d4f10a67e9b2787c31624be152e6b0ac66` and re-sealed onto the final R3 documentation commit (`FINAL_R3_SHA` recorded in [`README.md`](README.md)):

- **Build Command:**
  ```bash
  env -u VERCEL_TOKEN CI=1 \
    EXPO_PUBLIC_HEALTHTIMES_SERVICE_MODE=source-parity \
    EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW=1 \
    EXPO_PUBLIC_HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev \
    npx vercel build --yes < /dev/null
  node scripts/web/package-preview-artifact.mjs
  bash scripts/ci/public-media-mirror.sh verify .vercel/output/static
  node scripts/web/verify-vercel-manifest.mjs --verify --expected-sha "$(git rev-parse HEAD)"
  ```
- **Deterministic Package Manifest (`.vercel/package-manifest.json` at `CODE_SHA_R3 = afcd65d4`):**
  - **File Count:** **`199`** deterministic files (`153` static routes in `apps/mobile/dist/` -> `.vercel/output/static/`)
  - **Aggregate SHA-256 Digest (pre-docs commit `afcd65d4`):** **`c4ea2795b40baef578314a81b876b98065e337f145d2237463936190ab8a9a87`**
  - **Sealed Function Barrier (`api/preview-barrier.js`):** **`1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418`** (`2,125` bytes) applied identically to `newsroom.func`, `communications.func`, and `commerce.func` (`HEALTHTIMES_PREVIEW_LOCK="1"`, `HEALTHTIMES_ARTIFACT_PROFILE="reader-only-preview"`), with `public.func` preserved intact.
  - **Final Documentation Commit Re-Seal (`FINAL_R3_SHA`):** Re-executed immediately after committing R3 docs/evidence so `static/build-info.json` and `.vercel/package-manifest.json` bind cryptographically to the exact final HEAD commit, followed by **`49/49 PASS`** on `g3-compiled-artifact-security`, `g3-isolated-preview-security`, and `g3-manifest-verification-tamper`.

---

## 2. Security, CSP, Secret & Cost Verification

- **CSP Hashes:** `4` inline-script SHA-256 hashes verified by `prepare-phase4-vercel.js` (`vercel build` exited `0`); zero `'unsafe-eval'`; `frame-src 'none'`; `X-Robots-Tag: noindex, nofollow` on preview hosts.
- **Zero-Secret Profile:** Hermetic `.vercel/project.json` (`prj_preview_isolated`), `env -u VERCEL_TOKEN CI=1`, zero `SUPABASE_SERVICE_ROLE_KEY`, zero `PAYNOW_INTEGRATION_KEY`, and `0` canary leaks across `49/49` G3 security checks + `36/36` egress/readiness checks.
- **Media CDN Offload:** `public-media-mirror.sh verify .vercel/output/static` confirmed `https://healthtimes-media.pages.dev` compiled cleanly (`0` archive fallback to Supabase egress).
- **Cost & Protection Guard:** Vercel projects `healthtimes-client-preview` and `healthtimes-staging` remain untouched behind Vercel SSO (`302`); `vercel curl` never invoked (`$0` incremental spend).

---

## 3. Rollback & Owner Deployment Preconditions (`AUTH-05`)

- **Local Rollback:** `git checkout local/ht-mvp-g3-client-integrated-preview-01-r2` (`e6385811`) or `fix/ht-mvp-owner-uat-p0-launch-rc1` (`955e62ee`); untouched primary checkout `/Users/shadreckmusarurwa/Project AI/htp-zw` remains at `2a1f8ad7`.
- **Before Any Authorized Remote Deploy:** Owner push + `@11-eleven-skm` exact-head review (`AUTH-06`), explicit Owner approval for protected preview deployment (`AUTH-05`), and post-deploy verification with `vercel env run -- node scripts/web/g5-preview-verify.mjs --base https://<deployment>.vercel.app --browser` (never `vercel curl`).
