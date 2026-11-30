# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R2` — Content Freshness Audit, WordPress Continuity & Actionable Owner Packets (`HT-FB-001` & `HT-FB-002`)

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Controlling Issues:** `#147`, `#152`, `#154`  
**Audit Date:** 29 November 2026

---

## 1. End-to-End Content Continuity Audit (`WordPress → Staging → Public Reader`)

| Pipeline Node | Verified State (29 Nov 2026) | Latest Timestamp / Count | Authoritative Constraint / Gap |
| :--- | :--- | :--- | :--- |
| **Live Legacy WordPress (`healthtimes.co.zw/wp-json/wp/v2/posts`)** | `HTTP 200` (reachable) | Latest post **`id=33947`** (`chirumhanzu-95-percent-viral-suppression-children-hiv`), `date: 2026-11-28T18:53:26` | Public REST intentionally omits WordPress `postmeta` Premium flags (`scripts/editorial/public-manifest.mjs`); REST availability is **never** permission to publish full bodies without Publisher classification. |
| **Staging PostgreSQL (`bzuvntbkevvuhfhqhkua.public.stories`)** | `ACTIVE_HEALTHY`, read-only verified | **`5,799`** total rows (`5,794` published):<br>• `5,166` WP posts `access_policy='public'` (newest **`2026-02-12`**)<br>• `571` WP posts `access_policy='premium_marker_review'` (newest **`2026-09-18`**)<br>• `32` WP pages `public`, `17` WP pages `premium_marker_review`<br>• `8` synthetic native published stories through `2026-10-31` (`isSuspectedTestStory` filtered from public feed)<br>• `5` native drafts (`3` Submitted, `2` Draft) | **71-day freshness gap** between newest staged WP article (`2026-09-18`) and live WordPress (`2026-11-28`). Wait-list of `571` posts in `premium_marker_review` blocks newer staged posts from exposing `body_html` publicly (PR `#160` continuity runbook diagnosed **`457`** of the `571` flags as false-positive `classic-editor-remember` markers requiring Publisher review). |
| **Static `source-parity` Snapshot (`apps/mobile/src/source-parity/snapshot.ts`)** | Compiled into Reader Preview | `SOURCE_PARITY_VERIFIED_AT = 2026-09-21T00:00:00Z` | Explicitly shows **`ARCHIVED REPORTING`** notice (`Sep 18, 2026`) in the Reader so neither client nor Owner mistakes archival articles for November live news. |
| **Public Cloudflare Media Origin (`https://healthtimes-media.pages.dev`)** | `7/7 PASS` (magic-byte decoded) | **2,318** mirrored objects (`~675.6 MB`) per PR `#158`; `7/7` approved showcase assets return `HTTP 200`, valid JPEG/PNG headers, `88,575`–`2,168,067` bytes. | `3` pending lead filenames (`UNAPPROVED_MEDIA_LEADS`) remain quarantined (`0` leaks verified across 78 browser matrices); PR `#160` noted `81/100` sampled legacy images lack a documented rights basis (`D-07`). |

---

## 2. Actionable Dependency Packet `HT-FB-001` — Publisher Content Classification & Freshness Sync

Per [`FEEDBACK_STAGE_REGISTER.md`](../../governance/FEEDBACK_STAGE_REGISTER.md) and [`scripts/editorial/prepare-p0-public-metadata-manifest.mjs`](../../../scripts/editorial/prepare-p0-public-metadata-manifest.mjs), current November journalism can ONLY enter the Reader after exact-revision **Publisher / Owner** classification:

### Owner / Publisher Execution Steps
1. **Review & Sign Off on Historical `571` `premium_marker_review` Cohort (`D-03` from PR `#160`):**
   - Run PR `#160`'s read-only continuity audit (`scripts/continuity/content-continuity.mjs`, once PR `#160` is reconciled) or review the `571` rows flagged in staging (`457` flagged by `classic-editor-remember` marker).
   - Explicitly classify which posts are `public` vs `premium`.
2. **Generate Authoritative Exact-Revision Classification File (`HT_P0_EDITORIAL_CLASSIFICATION_FILE`) for Post-`2026-09-18` Posts:**
   - Produce a read-only probe list of current posts (metadata-only, zero bodies downloaded until classified):
     ```bash
     node scripts/editorial/run-public-source-readonly-probe.mjs
     ```
   - Create `classification.json` matching `scripts/editorial/public-manifest.mjs`:
     ```json
     {
       "schemaVersion": 1,
       "authority": {
         "role": "Publisher/Owner",
         "decidedBy": "<Owner/Publisher Name>",
         "decidedAt": "<ISO-8601 UTC timestamp>"
       },
       "records": [
         {
           "stableKey": "wordpress:post:33947",
           "accessPolicy": "public",
           "sourceModifiedAt": "2026-11-28T18:53:26.000Z",
           "evidence": {
             "kind": "publisher-owner-decision",
             "note": "Approved for public Reader display"
           }
         }
       ]
     }
     ```
3. **Build Verified Fresh Public Manifest Without Mutating Staging:**
   ```bash
   HT_P0_EDITORIAL_CLASSIFICATION_FILE=/path/to/classification.json \
     node scripts/editorial/prepare-p0-public-metadata-manifest.mjs
   ```
   - Outputs SHA-256 verified `apps/mobile/public/healthtimes-public-feed.json`; rejects any post edited after the recorded `sourceModifiedAt`; keeps any `premium` or unclassified article `bodyAuthority: "BLOCKED_PENDING_OWNER_CLASSIFICATION"`.
4. **Live Cutover & Freeze (`D-02` at G5):**
   - Decide WordPress editorial freeze window (max 48h recommended) and enable ongoing incremental sync at G5 (`scripts/editorial/sync-incremental-dryrun.mjs` / `sync-cycle.mjs`).

---

## 3. Actionable Dependency Packet `HT-FB-002` — Media Verification, Rights Basis & Pending Leads

1. **Approved Archive Media (`7/7 PASS`):** Re-verified on 29 Nov 2026 with JPEG SOI (`FF D8 FF`) / PNG (`89 50 4E 47`) binary validation and Chromium `naturalWidth > 0 && naturalHeight > 0`:
   - `wordpress/2026/09/zimbabwe-social-contracting-hiv-financing-dialogue.jpg`
   - `wordpress/2026/09/enerst-chikwati-ahf-zimbabwe-country-director.jpeg`
   - `wordpress/2026/01/enhanced_1200x665.jpg`
   - `wordpress/2026/09/dr-neddy-makonza-zimbabwe-fourth-female-orthopaedic-surgeon.png`
   - `wordpress/2026/09/Chief-Nyamaropa.jpeg`
   - `wordpress/2026/09/aids-2026-protest-hiv-indigenous-people-fiji-creative-commons-https-creativecommons-org-licenses-by-sa-4-0.jpg.png`
   - `wordpress/2026/09/zimbabwe-parliamentarians-not-in-my-constituency-teenage-pregnancy.jpg`
2. **Quarantined Unapproved Lead Filenames (`0` Leaked in R2 Build):**
   - `doctor-playing-with-child-cleft-lip-zimbabwe-medical-mission.jpg`
   - `Africa-led-SUPPRESS-LA-trial-to-prevent-mother-to-child-HIV-transmission.png`
   - `datcitizen-backpack-walk-women-girls-harare-zimbabwe.jpg.jpg`
   - **Action Required (`Owner / Publisher`):** Supply verified source/mirror bytes and copyright/attribution clearance before unblocking any of these 3 leads into the Cloudflare mirror (`scripts/media/mirror-public-media.mjs`).
3. **Production & Staging Env Prerequisite:** Ensure `HEALTHTIMES_MEDIA_BASE_URL=https://healthtimes-media.pages.dev` is configured on `healthtimes-staging` (currently absent from the 15 env vars) and any future G5 server runtime so `api/public.js` server-rendered `og:image` tags point to Cloudflare instead of drawing Supabase Free egress.
