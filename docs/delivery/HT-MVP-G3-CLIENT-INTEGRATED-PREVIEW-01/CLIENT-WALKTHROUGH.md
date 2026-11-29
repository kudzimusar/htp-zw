# HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Guided Client Demonstration & Route Map

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01`  
**Delivery Boundary:** Protected Client Preview & Local Integrated Review (`HOLD_RELEASE` — no production cutover)  
**Zero-Mutation Rule:** External email/push/WhatsApp dispatches, Paynow payments, financial postings, and live publishing remain disabled during client demonstration.

---

## 1. Client Demonstration Route Map

The demonstration separates **verified live public surfaces**, **sample-data Newsroom OS visual previews**, and **fail-closed authenticated staging boundaries** so the client never mistakes sample data for live database persistence.

| Operating Mode | Route Prefix / Host | Data Source | Visible Indicator / Boundary | Client Demo Status |
| :--- | :--- | :--- | :--- | :--- |
| **Public Reader (`source-parity`)** | `/`, `/explore`, `/search`, `/authors`, `/article/*`, `/live`, `/watch`, `/premium`, `/saved`, `/my` | Deterministic archival snapshot + Cloudflare Pages (`https://healthtimes-media.pages.dev`) + fail-closed Premium teaser RPCs | `ARCHIVED REPORTING` notice (`Sep 18, 2026`); Premium articles withhold `bodyHtml` (`null`) | `PASS` on `localhost:8091` (78/78 6-width matrix + 7/7 Cloudflare) |
| **Mode 1: Owner Visual Preview** | `/owner-preview/studio`, `/owner-preview/studio/[module]?persona=<id>` | In-memory sample fixtures (`newsroomPreviewData.ts`), writes disabled | Persistent yellow/dark banner: `OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED` | `SAMPLE_ONLY` (Verified across 7 domains & role boundaries) |
| **Mode 2: Authentic Staging Newsroom** | `/studio`, `/studio/[module]`, `/studio/activate`, `/studio/me` | Live Supabase Staging (`bzuvntbkevvuhfhqhkua`) via `api/newsroom.js` / RPCs | Fail-closed `Protected Newsroom Studio` / `SERVER AUTHORITY REQUIRED` when unauthenticated | `PASS` fail-closed negative path; live E2E workflow `BLOCKED` (Owner auth & staff roles needed) |
| **Mode 3: Protected Client Preview** | `https://healthtimes-client-preview-*.vercel.app` | Isolated Vercel Preview (`api/preview-barrier.js`, 0 env vars) | Vercel SSO Login (`302` to `vercel.com/sso-api`) + `X-Robots-Tag: noindex` | `BLOCKED_REQUIRED_OWNER_OR_PROVIDER_AUTHORITY` (older Nov 9/12 deployment; awaits Owner deploy authorization) |

---

## 2. Guided Product Walkthrough Script (Scenes A–G)

### Scene A — HealthTimes Public Reader (Live Operational Surface)
**Talking point:** *"This is the working HealthTimes Reader with Cloudflare-hosted editorial photography, category discovery, verified author attribution, responsive layouts from 279px to 1920px, and strict Premium content protection."*
1. **Home (`/`):** Show section hierarchy (`Live Now`, `Top Stories`, `For You`, `Primary Edition`, `Research & Findings`, `Health Business`, `Premium Intelligence`, `Watch`, `Global Health`) and honest `ARCHIVED REPORTING` provenance banner noting newest archived content is September 18, 2026.
2. **Explore & Categories (`/explore`):** Show topic/desk taxonomy browsing and geography filtering without inventing missing metadata.
3. **Search & Author Discovery (`/search`, `/authors`, `/author/michael-gwarisa`):** Demonstrate keyword search across stories/authors and verified WordPress author profile pages (with `R7-B2` conflict guard preserving unresolved bylines without profile leakage).
4. **Public Article & Cloudflare Media (`/article/source-ahf-urges-zimbabwe-to-join-borrowers-forum-amid-debt-crisis`):** Verify hero photography renders cleanly from `healthtimes-media.pages.dev` and Share control works.
5. **Premium Boundary (`/article/source-zimbabwe-strengthens-social-contracting-as-hiv-donor-funding-shrinks`):** Show the Premium meter/paywall card (`Continue reading with HealthTimes Premium`) and confirm full body text stays withheld fail-closed server-side (`bodyHtml: null`).

### Scene B — Publisher Executive Workspace (`SAMPLE_ONLY` Visual Preview)
**Route:** `/owner-preview/studio` (Persona: `Publisher / Owner` — Kudzanai Musarurwa)  
**Talking point:** *"Switching into the Newsroom Operating System visual preview—explicitly watermarked as sample data with database writes disabled—the Publisher sees all 7 operating domains."*
1. Point out the persistent watermark `OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED`.
2. Review **Attention Strip** (overdue deadlines, review queue, urgent assignments, scheduled releases), **Editorial Workload**, **Staff Responsibilities**, and **Publication Pipeline**.
3. Open **Homepage Curation** (`/owner-preview/studio/homepage`) to show Hero (max 1), Top Stories (ranks 1–6), and curated edition controls.
4. Open **Staff & Roles** (`/owner-preview/studio/staff-roles`) to show governance, RBAC capability visibility, and audit log layout.

### Scene C — Reporter Workspace (`SAMPLE_ONLY` Visual Preview)
**Route:** `/owner-preview/studio?persona=reporter` → `/owner-preview/studio/create-edit?persona=reporter`  
**Talking point:** *"Using the Persona Switcher as Reporter Rutendo Shumba, non-editorial domains lock automatically, demonstrating least-privilege separation."*
1. Select **Reporter / Journalist** in the Persona Switcher; show Domains 3–7 display lock indicators (`RESTRICTED 🔒`).
2. Inspect **My Assignments** and open **Story Workspace** (`/owner-preview/studio/create-edit?persona=reporter`) showing drafting, sources, media attachment, SEO metadata, autosave status, and submission controls.
3. Demonstrate the negative boundary by opening `/owner-preview/studio/finance?persona=reporter` → UI displays **`WORKSPACE RESTRICTED`**.

### Scene D — Editor-in-Chief Workspace (`SAMPLE_ONLY` Visual Preview)
**Route:** `/owner-preview/studio/review-queue?persona=editor`  
**Talking point:** *"As Editor-in-Chief Dr. Tawanda Chideme, the newsroom surfaces triage filters, revision checks, assignment status, and publication readiness gates."*
1. Open **Review Queue** (`/owner-preview/studio/review-queue?persona=editor`) and filter by urgency/desk/state.
2. Show **Planning Board** (`/owner-preview/studio/planning`) and **Editorial Calendar** (`/owner-preview/studio/calendar`) illustrating deadline visibility and approval transitions.

### Scene E — Authentic Staging Publication Connection (Honest Boundary Demonstration)
**Route:** `/studio` (and `/studio/stories`, `/studio/staff-roles`)  
**Talking point:** *"Here is the real authenticated Newsroom path connected to our live staging database. Notice it fails closed until a verified staff member signs in—we never bypass server RBAC or ship admin keys in the browser."*
1. Open `/studio` without a staff session → show **`Protected Newsroom Studio — Staff authorization required`**.
2. Open `/studio/stories` → show **`SERVER AUTHORITY REQUIRED — This Studio module is locked`**.
3. State transparently to the client:
   - The staging database (`bzuvntbkevvuhfhqhkua`, 5,799 stories, 127 RLS tables, 164 Newsroom RPCs) is **online and healthy** (historical HTTP 402 quota lock cleared on 29 Nov 2026).
   - **Live E2E publishing from Reporter → Editor → Publisher → Reader is currently `BLOCKED`** pending Owner authorization to: (a) apply 2 pending staging security/title migrations, (b) invite/activate 1 Reporter and 1 Editor-in-Chief account, and (c) authorize a supervised UAT publishing transaction + current-content classification manifest (`HT-FB-001`).

### Scene F — Business Workspaces (`SAMPLE_ONLY` Visual Preview; External Sends & Payments Disabled)
**Talking point:** *"Audience, Commercial, Finance, and Administration run inside the same role-bounded Newsroom OS. All external email/WhatsApp/push sends and live Paynow billing remain disabled."*
1. **Audience & Newsletters:** `/owner-preview/studio/newsletters` (campaign drafting, human approval gate, consented segments).
2. **Commercial & Premium:** `/owner-preview/studio/advertising` & `/owner-preview/studio/premium` (campaigns, creatives, placements, subscriber tiers).
3. **Finance & Accounting:** `/owner-preview/studio/finance` (invoices, AR aging, immutable payments ledger, expenses, statements — creator/approver four-eyes controls).
4. **Administration:** `/owner-preview/studio/staff-roles` (19 roles, RBAC directory, session revocation, audit history).

---

## 3. Scene G — Client Feedback Register Template (Ready for Session Capture)

| Area | Client Observation Prompt | Live vs Sample Classification | Captured Feedback | Follow-Up Owner / Gate |
| :--- | :--- | :--- | :--- | :--- |
| **1. Reader Usability & Design** | Home hierarchy, mobile 360–390px readability, search, author profiles | Live (`source-parity` + Cloudflare) | _Pending client walkthrough_ | G3 UX Sign-Off |
| **2. Editorial Workflow (Reporter → Editor → Publisher)** | Drafting, review queue triage, revision history, publish handoff | `SAMPLE_ONLY` visually; live staging `BLOCKED` | _Pending client walkthrough_ | G2 Staff Provisioning + UAT |
| **3. Current Content & Archive Freshness** | Gap between Sep 18 archive and current Nov 28 WordPress posts (`#33947`) | Honest `ARCHIVED REPORTING` banner | _Pending client walkthrough_ | Owner `HT-FB-001` Classification |
| **4. Media & Performance** | Cloudflare image load speed, offline safety, Paywall boundary | Live (7/7 Cloudflare 200; Premium fail-closed) | _Pending client walkthrough_ | Owner `HT-FB-002` (3 media leads) |
| **5. Business & Finance Modules** | Newsletters, Ad Campaigns, Invoices, Expenses, AR Aging, RBAC | `SAMPLE_ONLY` visually; live sends/Paynow disabled | _Pending client walkthrough_ | G4 Commercial & Finance Sign-Off |
| **6. Access, Security & Preview Isolation** | Vercel SSO protection, zero leakage on `/studio`, fail-closed barriers | Live fail-closed verified | _Pending client walkthrough_ | Owner Protected Deploy Auth |
