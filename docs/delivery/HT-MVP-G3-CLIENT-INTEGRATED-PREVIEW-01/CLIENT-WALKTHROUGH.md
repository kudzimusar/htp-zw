# `HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01-R2` — Guided Client Demonstration & Truth-Labeled Route Map

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01` (`NOT_BASELINED`)  
**Delivery Boundary:** Local Compiled Preview Artifact (`READY_FOR_OWNER_DEPLOYMENT_AUTHORIZATION` — NOT deployed; **HOLD_RELEASE**)  
**Mandatory Client-Truth Rule:** Every displayed surface carries an explicit truth classification so the client never mistakes a sample visual preview for verified live database persistence.

### Standard Truth Badges Used in This Guide
- **`VERIFIED LIVE`**: Executed against live endpoint/CDNs/controls on current candidate source and observed working end-to-end.
- **`VERIFIED READ-ONLY`**: Verified live read-only retrieval against Supabase staging `bzuvntbkevvuhfhqhkua` or public CDN without writes.
- **`SAMPLE VISUAL PREVIEW`**: Deterministic sample UI in `/owner-preview/studio/*` watermarked `OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED` with zero backend writes.
- **`BLOCKED AUTHENTIC WORKFLOW`**: Real staging code/DB RPCs exist, but live multi-role workflow execution is blocked on Owner authorizations (`AUTH-01`–`AUTH-03`: 2 pending SQL migrations, 0 active Reporter/Editor-in-Chief profiles, write consent).
- **`NOT TESTED`**: Not executed in this session (e.g., native iOS/Android binaries, live Vercel preview remote deployment, live Paynow money flow).

---

## 1. Client Demonstration Route Map & Truth Table

| Operating Surface / Workflow | Route Prefix / Endpoint | Truth Label | Visible Indicator / Safety Gate | R2 Verification Result |
| :--- | :--- | :--- | :--- | :--- |
| **Public HealthTimes Reader (UI + Archive Snapshot)** | `/`, `/explore`, `/search`, `/authors`, `/author/*`, `/article/*`, `/live`, `/watch`, `/premium`, `/saved`, `/my`, `/about` | **`VERIFIED READ-ONLY`** (`source-parity`) + **`VERIFIED LIVE`** (Cloudflare CDN) | Explicit `ARCHIVED REPORTING` notice (`Sep 18, 2026`); Premium articles withhold `bodyHtml` (`null`); 7/7 Cloudflare assets magic-byte decoded & loaded. | Checked on compiled `.vercel/output` (`127.0.0.1:8097`): `78/78` LR03 PASS + `7/7` CF PASS + Search scopes verified. |
| **Public Staging Read RPCs (`/system-status` + CP5)** | `checkStagingConnectivity()`, `newsroom_public_published_stories`, `ag05_*` | **`VERIFIED READ-ONLY`** | Anonymous direct `FROM stories` fails closed (`42501`/`401`); public RPC HTTP `200` does NOT imply privileged Newsroom access (`authenticated_role_required`). | `13/13` live Data API probe PASS (`0` HTTP 402s) + `11/11` `connectivity.ts` unit/live tests PASS. |
| **Fail-Closed Authentic Newsroom Gates** | `/studio`, `/studio/stories`, `/studio/staff-roles`, `/studio/finance`, `/api/newsroom` | **`VERIFIED LIVE`** (Fail-Closed Boundary) | Renders `Protected Newsroom Studio` / `SERVER AUTHORITY REQUIRED`; `/api/newsroom` compiled barrier returns `403 PREVIEW_MUTATION_BLOCKED`; ignores `?persona=` query params; clean `390px`, `768px`, `1280px` header. | PASS at `390px`, `768px`, `1280px` (`0px` overflow, `0` header overlaps/clipping, `h1=1`, `0` errors even with `?persona=owner`) + `49/49` G3 security PASS. |
| **Multi-Role Live Editorial Transaction** | `/studio/create-edit` -> `/studio/review-queue` -> Publisher -> Reader | **`BLOCKED AUTHENTIC WORKFLOW`** | Requires Owner `AUTH-01` (2 migrations), `AUTH-02` (Reporter + Editor-in-Chief accounts), `AUTH-03` (supervised staging publish UAT). | Unit/contract tests PASS; disposable Postgres 16 DB (`88/88`) & UAT (`7/7`) PASS; live staging E2E `BLOCKED` (transparently disclosed). |
| **Owner Visual Preview (7 Operating Domains)** | `/owner-preview/studio`, `/owner-preview/studio/[module]?persona=<id>` | **`SAMPLE VISUAL PREVIEW`** (`SAMPLE_ONLY`) | Persistent yellow/dark watermark `OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED`; 7 personas (`Reporter -> Finance` renders `WORKSPACE RESTRICTED`). | **R3 (`afcd65d4`): `78/78 PASS (0 FAIL)` + `3/3` interactive PASS** across `390/768/1280px` (`0` React `#418` hydration errors on direct `?persona=` entry, switching, reload, and Back/Forward; `h1=1`; `0` errors). *(Supersedes R2 `12` `?persona=` `#418` telemetry.)* |
| **Protected Remote Vercel Preview & Staging Deploy** | `healthtimes-client-preview.vercel.app`, `healthtimes-staging.vercel.app` | **`NOT TESTED`** (new R3 build) / **`BLOCKED AUTHENTIC WORKFLOW`** | Remote deployment held pending Owner `AUTH-05` & push review `AUTH-06`; local R3 artifact built & cryptographically verified (`READY_FOR_OWNER_REVIEW_PUBLICATION`). | Old Nov 3–12 deployments remain untouched behind Vercel SSO (`302`). |
| **Live Commerce / Paynow / Outbound Email & Push / Native Stores** | `/api/commerce`, `/api/communications`, Android/iOS stores | **`NOT TESTED`** (Commerce/Sends Disabled by Policy) | Paynow LIVE `false`, newsletter/WhatsApp/push sends disabled, G6 native build held. | `100%` of commerce-disabled & preview-barrier tests PASS (`0` outbound calls). |

---

## 2. Guided Client Walkthrough Script (Scenes A–G)

### Scene A — HealthTimes Public Reader [**`VERIFIED READ-ONLY`** + **`VERIFIED LIVE` Media**]
1. **Home (`/`) & Archive Provenance:** Show section hierarchy (`Live Now`, `Top Stories`, `For You`, `Primary Edition`, `Research & Findings`, `Health Business`, `Premium Intelligence`, `Watch`, `Global Health`). Point out the **`ARCHIVED REPORTING`** notice (`Sep 18, 2026`), clarifying honestly that live post-Sep 18 syncing (`id=33947` on `2026-11-28`) awaits Publisher classification (`HT-FB-001`).
2. **Explore (`/explore`) & Search (`/search`):**
   - Query `"Zimbabwe"` in **All / Articles** → returns matching articles (`r2-search-audit.json`: PASS).
   - Switch to **Authors** tab: searching `"Global Health"` intentionally yields 0 authors (addressing `HT-FB-005` — Articles vs Authors scope), whereas searching `"Gwarisa"` returns **`Michael Gwarisa`** cleanly.
3. **Authors (`/authors`, `/author/michael-gwarisa`):** Show verified WordPress author profiles (`R7-B2` conflict guard prevents unverified byline synthesis).
4. **Public Article + Cloudflare CDN (`/article/source-ahf-urges-zimbabwe-to-join-borrowers-forum-amid-debt-crisis`):** Show Cloudflare hero image loaded cleanly with `naturalWidth > 0`, caption, and Share control.
5. **Premium Boundary (`/article/source-zimbabwe-strengthens-social-contracting-as-hiv-donor-funding-shrinks`):** Show metered teaser + **`Continue reading with HealthTimes Premium`**, confirming full body text (`bodyHtml: null`) stays protected server-side.

### Scene B — Fail-Closed Authentic Newsroom & Diagnostic Surface [**`VERIFIED LIVE` Fail-Closed Boundary**]
1. Open `/system-status` → confirm `checkStagingConnectivity()` distinguishes configuration, GoTrue Auth, PostgREST fail-closed `stories` table vs read-only public RPC (`does not prove privileged Newsroom access`), Cloudflare/Storage, and server role boundary (`authenticated_role_required`).
2. Open `/studio` and `/studio/stories` on desktop (`1280px`), tablet (`768px`), and phone (`390px`) → confirm **`Protected Newsroom Studio`** / **`SERVER AUTHORITY REQUIRED — This Studio module is locked`** with clean responsive header spacing (`0` overlaps, `0` clipped icons at `390px`, `768px`, and `1280px`).
3. State transparently [**`BLOCKED AUTHENTIC WORKFLOW`**]: Real Supabase staging (`bzuvntbkevvuhfhqhkua`, 5,799 stories, 127 RLS tables, 164 Newsroom RPCs) is online and healthy (`HTTP 402` cleared), while live multi-role workflow execution awaits Owner `AUTH-01`–`AUTH-03`.

### Scene C — Publisher Executive Workspace [**`SAMPLE VISUAL PREVIEW`**]
- **Route:** `/owner-preview/studio` (Persona: `Publisher / Owner`)
- Point to the persistent watermark `OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED`, Attention Strip, Workload/Pipeline views, Homepage Curation (`/owner-preview/studio/homepage`), and Staff & Roles (`/owner-preview/studio/staff-roles`).

### Scene D — Reporter Workspace & Least-Privilege Isolation [**`SAMPLE VISUAL PREVIEW`**]
- Switch Persona to **Reporter / Journalist** (`/owner-preview/studio?persona=reporter` -> `/owner-preview/studio/create-edit?persona=reporter`): Domains 3–7 show `RESTRICTED 🔒`. Opening `/owner-preview/studio/finance?persona=reporter` displays **`WORKSPACE RESTRICTED`**.
- **R3 Hydration Verification:** Direct deep links with `?persona=`, persona pill switching (`Owner -> Editor -> Reporter`), browser refresh, Back/Forward history navigation, and `/studio/finance?persona=owner` query immunity all pass across `390px`, `768px`, and `1280px` with **`0` React `#418` errors** (`r3-browser-demo-results.json`).

### Scene E — Editor-in-Chief Review & Planning [**`SAMPLE VISUAL PREVIEW`**]
- Open `/owner-preview/studio/review-queue?persona=editor`, **Planning Board** (`/owner-preview/studio/planning`), and **Editorial Calendar** (`/owner-preview/studio/calendar`).

### Scene F — Audience, Commercial & Finance Workspaces [**`SAMPLE VISUAL PREVIEW`**; Sends & Paynow **`NOT TESTED`** / Disabled]
- **Audience & Newsletters:** `/owner-preview/studio/newsletters` (human approval gate; outbound sends disabled).
- **Commercial & Premium:** `/owner-preview/studio/advertising` & `/owner-preview/studio/premium` (Paynow LIVE off).
- **Finance & Accounting:** `/owner-preview/studio/finance` (four-eyes controls, AR aging, ledger layout).

### Scene G — Client Feedback Capture Register
*(Same structured feedback table ready for Owner & Client review session: captures feedback per area without bypasses or unapproved scope pivots.)*

| Area | Client Observation Prompt | Truth Status | Captured Feedback | Target Gate / Owner |
| :--- | :--- | :--- | :--- | :--- |
| **1. Reader UX & Mobile Responsive Header** | Home hierarchy, `279px`–`1920px` layouts, `390px`/`768px` Studio bar | `VERIFIED READ-ONLY` / `VERIFIED LIVE` | _Pending client walkthrough_ | G3 UX Sign-Off |
| **2. Search (`All`/`Articles` vs `Authors`) & Profiles** | Topic/article results (`"Zimbabwe"`), author filter (`"Gwarisa"` vs `"Global Health"`) | `VERIFIED READ-ONLY` (`r2-search-audit.json`) | _Pending client walkthrough_ | G3 (`HT-FB-005` closed) |
| **3. Live Multi-Role Editorial Transaction** | Reporter -> Editor -> Publisher -> Reader on live staging DB | `BLOCKED AUTHENTIC WORKFLOW` | _Pending client walkthrough_ | G2 (`AUTH-01`–`AUTH-03`) |
| **4. Current News Freshness & Media Rights** | Sep 18 archive vs Nov 28 WP `#33947`; 3 quarantined image leads | `VERIFIED READ-ONLY` + `BLOCKED` classification | _Pending client walkthrough_ | Owner/Publisher (`HT-FB-001`/`002`) |
| **5. Visual Business & Finance Workspaces** | 7-domain OS workflows, approvals, sample boundaries | `SAMPLE VISUAL PREVIEW` (`SAMPLE_ONLY`) | _Pending client walkthrough_ | G4 Finance & Commercial |
| **6. Protected Vercel Demo & Store Release** | Deploying sealed artifact behind SSO; G6 store schedule | `READY_FOR_OWNER_DEPLOYMENT_AUTHORIZATION` / `NOT TESTED` | _Pending client walkthrough_ | Owner (`AUTH-05`, G6 D-04/05) |
