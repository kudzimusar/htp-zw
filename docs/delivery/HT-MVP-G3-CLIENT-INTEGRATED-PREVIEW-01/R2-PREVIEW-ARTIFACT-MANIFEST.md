# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R2` — Local Immutable Preview Artifact Manifest & Provenance Receipt (Phase G)

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** `#147` (Programme), `#152` (G2 Dependency), `#154` (G3 Current Workstream)  
**Artifact Build State:** **`READY_FOR_OWNER_DEPLOYMENT_AUTHORIZATION`** *(Built and cryptographically verified locally; **NOT** deployed, aliased, promoted, or shared remotely.)*  
**Cost Posture:** `$0-first`

---

## 1. Artifact Provenance & Integrity Digests

- **Local Work Branch:** `local/ht-mvp-g3-client-integrated-preview-01-r2` *(unpushed)*
- **Verified Application Source SHA (Phase A Code + Harness Build):** `94ef3704324b86c730d9fbb3a55910f393d01630`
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
- **Deterministic Package Manifest (`.vercel/package-manifest.json` at Code SHA `94ef37043`):**
  - **File Count:** **`199`** deterministic files (`0` symlinks, `0` extraneous bundles)
  - **Aggregate SHA-256 Digest:** **`229ecb18f6e29f0026147de79a86ca0e84056103df2522b3639c625d44ebfc16`**
  - *(Note: After committing R2 docs onto `local/ht-mvp-g3-client-integrated-preview-01-r2`, `package-preview-artifact.mjs` + `verify-vercel-manifest.mjs` + G3 compiled/isolated/tamper suites are re-executed against the final HEAD commit so `static/build-info.json` matches exact `git rev-parse HEAD`.)*
- **`static/build-info.json` Policy Fields:**
  - `presentation`: `"apps/mobile"`
  - `capability`: `"cp5-phase3-v1"`
  - `basePath`: `"/"`
  - `serviceMode`: `"source-parity"`
  - `previewLocked`: `true`
  - `profile`: `"reader-only-preview"`
- **Sealed Function Barrier (`api/preview-barrier.js`) SHA-256:**
  - **`1ec72bf8c9567d1ba168558f6e24b24471c2be73d46378b9830f0e536bdb1418`** (`2,125` bytes)
  - Applied identically to:
    - `functions/api/newsroom.func/api/newsroom.js`
    - `functions/api/communications.func/api/communications.js`
    - `functions/api/commerce.func/api/commerce.js`
  - Extraneous `preview-barrier.func` removed; `functions/api/public.func/api/public.js` preserved intact (`runtime: nodejs24.x`, `architecture: arm64`, `environment: {}`).

---

## 2. Secret-Free Configuration Manifest

The compiled Preview artifact was generated with **zero secrets**, **zero `VERCEL_TOKEN`**, and **zero `SUPABASE_SERVICE_ROLE_KEY` / `PAYNOW_INTEGRATION_KEY`**:

| Configuration Key | Build / Baked Value | Security Purpose |
| :--- | :--- | :--- |
| `.vercel/project.json` | `projectName: "healthtimes-client-preview"`, `projectId: "prj_preview_isolated"`, `orgId: "team_preview_isolated"` | Hermetic zero-secret build profile; never pulls staging env secrets. |
| `EXPO_PUBLIC_HEALTHTIMES_SERVICE_MODE` | `source-parity` | Locks public Reader to verified archival snapshot + safe server read-only boundaries (`production` adapter throws). |
| `EXPO_PUBLIC_HEALTHTIMES_MEDIA_BASE_URL` | `https://healthtimes-media.pages.dev` | Routes archive images through free Cloudflare Pages CDN (verified via `public-media-mirror.sh verify`); zero Supabase cached-egress drain. |
| `EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW` | `1` *(non-production only)* | Enables watermarked `SAMPLE_ONLY` visual UI at `/owner-preview/studio/*`; `api/preview-barrier.js` keeps server mutations HTTP `403`. |
| `HEALTHTIMES_PREVIEW_LOCK` | `"1"` *(baked in sealed `.vc-config.json`)* | Forces fail-closed `403 PREVIEW_MUTATION_BLOCKED` in `newsroom.func`, `communications.func`, `commerce.func`. |
| `HEALTHTIMES_ARTIFACT_PROFILE` | `"reader-only-preview"` *(baked in sealed `.vc-config.json`)* | Enforced by `verify-vercel-manifest.mjs`. |
| `Content-Security-Policy` (`vercel.json`) | `script-src 'self' 'sha256-a3EZ...' 'sha256-UEn5...' 'sha256-u1p+...' 'sha256-67fh...'` | **`4`** inline script SHA-256 hashes verified by `prepare-phase4-vercel.js`; zero `'unsafe-eval'`; `frame-src 'none'`. |
| `X-Robots-Tag` (`vercel.json`) | `noindex, nofollow` (host `*.vercel.app`) | Prevents search indexing of preview hosts. |

---

## 3. Verified Route & Security Suite Summary

- **Compiled Export Routes:** **`153`** static routes exported cleanly in `apps/mobile/dist/` -> `.vercel/output/static/`.
- **G3 Artifact Security Suites (`49/49 PASS`, `0 FAIL`):**
  - `tests/g3-compiled-artifact-security.test.mjs` (`7/7` PASS): Live HTTP invocations against compiled `newsroom.func`, `communications.func`, `commerce.func`, `public.func` with injected secret canaries (`0` external fetches, `0` canary leaks, `403 PREVIEW_MUTATION_BLOCKED`, `405` on `POST /api/public`).
  - `tests/g3-isolated-preview-security.test.mjs` (`10/10` PASS): Trigger states, canary immunity, Newsroom/Comms/Commerce action matrices, `api/preview-barrier.js` digest check, and `build-info.json` policy verification.
  - `tests/g3-manifest-verification-tamper.test.mjs` (`23/23` PASS + `9` subchecks): Rejects tampered HTML bytes, SHA mismatches, malformed `build-info.json`, missing files, extra `.js`/`.mjs`/`.cjs`/`.node`/`.wasm`/alternative entrypoints, unsealed handlers, and verifies live `.vercel/output`.
- **Edge & Redirect Contracts (`tests/g5-web-edge.test.mjs` `19/19 PASS` + `g5-edge-lab.mjs` `14/14` + `g5-preview-verify-selftest.mjs` `3/3` modes PASS):**
  - `/wp-content/uploads/*` -> `301 https://healthtimes-media.pages.dev/wordpress/*`
  - `/robots.txt`, `/sitemap.xml`, `/feed`, legacy path resolution, unknown 404, HTTP `402` -> `503 Retry-After` handling all verified.

---

## 4. Owner Deployment Authorization & Rollback Procedure

### Before Remote Deployment (Pending Owner Consent `AUTH-05`)
1. Owner reviews this manifest, `R2-CERTIFICATION-RECEIPT.md`, and local R2 browser verification results.
2. Owner explicitly authorizes whether to deploy the sealed **Reader-Only + Watermarked `/owner-preview` Artifact** (`vercel deploy --prebuilt` to `healthtimes-client-preview`, retaining Vercel Deployment Protection SSO `302`) and whether to add the 3 non-secret runtime variables (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `HEALTHTIMES_MEDIA_BASE_URL`) per `HT-MVP-G5-PREVIEW-VERIFICATION.md`.
3. Immediately after any authorized Preview deploy, verify remotely using an OIDC token (NEVER `vercel curl`!):
   ```bash
   vercel env run -- node scripts/web/g5-preview-verify.mjs --base https://<deployment>.vercel.app --browser --out g5-preview-verify
   ```

### Rollback Procedure
- **Local Git:** Reset cleanly via `git checkout fix/ht-mvp-owner-uat-p0-launch-rc1` (remote `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4` untouched) or remove isolated worktree `/Users/shadreckmusarurwa/Project AI/htp-zw-g3-r2`.
- **Vercel (if deployed later):** Instant rollback via Vercel Dashboard / `vercel rollback` to previous deployment ID (`dpl_FqmUWvswMwhF7neQ1rd8NtHpiByx` / `dpl_Fp3ke9Ku8YPGq4Ah1To2eGdy7D6f`) without touching Supabase, Cloudflare, or DNS.
