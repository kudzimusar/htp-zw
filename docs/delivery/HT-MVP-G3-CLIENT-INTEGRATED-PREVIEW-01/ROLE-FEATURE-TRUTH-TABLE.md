# HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Role & Feature Truth Table

**Programme:** `HT-MVP-PUBLIC-LAUNCH-01`  
**Candidate Branch:** `local/ht-mvp-g3-client-integrated-preview-01` (from PR #159 HEAD `955e62ee5eeb8b672cfd9fc6bf0b2077b25e3ea4`)  
**Staging Project:** `bzuvntbkevvuhfhqhkua` (`ACTIVE_HEALTHY`, Postgres `17.11.0.003`)  
**Sanitization:** Aggregate database counts and schema metadata only. Zero PII, emails, credentials, or session tokens.

---

## 1. Live Staging Staff & Role Baseline (Verified 29 Nov 2026)

| Role (`public.newsroom_roles`) | Server Capabilities (`newsroom_role_capabilities`) | Active Staff (`status='active'`) | Revoked Staff (`status='revoked'`) | GoTrue `auth.sessions` (Non-Expired) | Readiness for Live Workflow UAT |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `Publisher / Owner` | 76 | 2 | 309 | 2 | `PASS` (active identities exist; supervised UAT publish held pending Owner approval) |
| `Editor-in-Chief` | 44 | **0** | 307 | 0 | `BLOCKED` (no active Editor-in-Chief staff profile provisioned) |
| `Managing Editor` | 29 | 0 | 0 | 0 | `BLOCKED` (role defined, 0 active staff) |
| `Commercial Manager` | 24 | 1 | 307 | 0 | `BLOCKED` (profile active, 0 non-expired GoTrue session; UI UAT requires sign-in) |
| `Finance Manager` | 20 | 1 | 0 | 0 | `BLOCKED` (profile active, 0 non-expired GoTrue session; UI UAT requires sign-in) |
| `Section Editor` | 20 | 0 | 0 | 0 | `NOT_TESTED` |
| `News Editor` | 19 | 0 | 0 | 0 | `NOT_TESTED` |
| `Newsletter Editor` | 14 | 0 | 0 | 0 | `NOT_TESTED` |
| `Subscriber Manager` | 10 | 0 | 0 | 0 | `NOT_TESTED` |
| `Accounts Officer` | 9 | 0 | 0 | 0 | `NOT_TESTED` |
| `Reporter / Journalist` | 8 | **0** | 308 | 0 | `BLOCKED` (no active Reporter/Journalist staff profile provisioned) |
| `Social Editor` | 8 | 0 | 0 | 0 | `NOT_TESTED` |
| `Health / Science Editor` | 5 | 0 | 123 | 0 | `NOT_TESTED` |
| `Contributor` | 4 | 0 | 0 | 0 | `NOT_TESTED` |
| `Audience Moderator` | 3 | 0 | 0 | 0 | `NOT_TESTED` |
| `Copy Editor` | 3 | 0 | 0 | 0 | `NOT_TESTED` |
| `Fact Checker` | 3 | 0 | 0 | 0 | `NOT_TESTED` |
| `Multimedia Editor` | 3 | 0 | 0 | 0 | `NOT_TESTED` |
| `Analyst` | 1 | 0 | 0 | 0 | `NOT_TESTED` |
| **Totals** | **19 roles** | **4 active** | **1,354 revoked** | **2 active GoTrue** | **1,358 total `staff_profiles` rows; 15 `revoked_at IS NULL` rows in `newsroom_sessions` (all Owner)** |

---

## 2. Three Operating Modes — Truth & Boundary Comparison

| Dimension | Mode 1: Owner Visual Preview | Mode 2: Authentic Staging Newsroom | Mode 3: Client Protected Preview |
| :--- | :--- | :--- | :--- |
| **Route / Host** | `/owner-preview/studio/*` (local `localhost:8091` or non-production build with `EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW=1`) | `/studio/*` (backed by staging `bzuvntbkevvuhfhqhkua` + `api/newsroom.js`) | `healthtimes-client-preview` Vercel project (SSO-protected Preview) |
| **Data Authority** | Deterministic sample presentation fixtures (`newsroomPreviewData.ts`) | Live Supabase Postgres RPCs (`newsroom_current_context`, `newsroom_list_stories`, etc.) | Reader-only `source-parity` (`healthtimes-client-preview` has 0 env vars; `api/preview-barrier.js`) |
| **Watermark / Label** | `OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED` | `STAGING RUNTIME · AG-06 BOUNDED` / `AG-06 VERIFIED` | `X-Robots-Tag: noindex, nofollow`, Vercel SSO wall (`302` to `vercel.com/sso-api`) |
| **Role Enforcement** | Client-side persona switcher across 7 personas (`isOwnerPreviewDomainAllowed`) | Server-side Postgres RLS (127/127 tables) + `SECURITY DEFINER` RPC capability checks | Operational `/api/newsroom`, `/api/commerce`, `/api/communications` replaced with HTTP `403 PREVIEW_MUTATION_BLOCKED` |
| **Database Writes** | Disabled (local React state only) | Authorized per server role capability + CSRF + session checks | Excluded at build artifact level (`preview-barrier.js`) |
| **Current Status** | `SAMPLE_ONLY` (Verified 100% pass across 7 domains & negative role test) | `BLOCKED` for live E2E editorial transaction (0 active Reporter/Editor; 2 pending migrations; Owner auth required); Negative fail-closed `PASS` | `BLOCKED_REQUIRED_OWNER_OR_PROVIDER_AUTHORITY` (older Nov 9/12 deployment; requires Owner deploy authorization) |

---

## 3. Seven-Domain Newsroom Feature Truth Table

| Domain | Studio Route(s) | Server Capabilities (`capabilities.ts`) | Code & Unit Test Status | Live Staging Data Count (`bzuvntbkevvuhfhqhkua`) | Visual Preview (`/owner-preview/studio/*`) | Authentic Staging Runtime (`/studio/*`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. My Work** | `/studio/assignments`, `/studio/create-edit`, `/studio/inbox`, `/studio/my-expenses` | `StudioAuthorityGate` (active staff session); `story.create` inside workspace | `PASS` (`test:ht-nr02` 18/18, `test:ca01-communications` 10/10) | `story_assignments`: 0, `stories` drafts: 5, `newsroom_messages`/notifications live | `SAMPLE_ONLY` (Owner & Reporter persona verified) | `BLOCKED` (0 active Reporter; requires authenticated staff session) |
| **2. Editorial** | `/studio/review-queue`, `/studio/stories`, `/studio/planning`, `/studio/calendar`, `/studio/live-desk`, `/studio/video-desk`, `/studio/media`, `/studio/desks`, `/studio/breaking`, `/studio/authors`, `/studio/ai-desk` | `story.fact_check`, `story.create`, `assignment.manage`, `story.publish`, `media.manage`, `communication.desk.manage`, `communication.breaking.manage` | `PASS` (all functional tests pass across `ht-nr02b`, `ht-nr03`, `ht-nr03b`, `ht-nr05a/b/c/d`, `ht-nr07`) | `stories`: 5,799 (5,794 publish, 5 draft), `story_reviews`: 33, `story_revisions`: 47, `media_assets`: 3,278, `authors`: 3, `sections`: 83, `videos`: 1, `live_coverage`: 1, `desks`: 0 | `SAMPLE_ONLY` (Story Workspace & Editor Review Queue verified) | `BLOCKED` (pending 2 migrations + Reporter/Editor staff + supervised write authorization) |
| **3. Audience & Marketing** | `/studio/social`, `/studio/newsletters`, `/studio/push-alerts`, `/studio/whatsapp`, `/studio/audience`, `/studio/search-growth` | `social.*`, `marketing.*`, `distribution.manage`, `analytics.view` | `PASS` (`test:ht-nr06a/b/c/d` 79/79, `test:ht-nr07` 8/8) | `audience_campaigns`: 0, `newsroom_push_alerts`: 2, `newsroom_whatsapp_broadcasts`: 39 | `SAMPLE_ONLY` (Newsletter Desk verified; external sends disabled) | `BLOCKED` (requires active authenticated staff session; external sends held) |
| **4. Commercial** | `/studio/advertising`, `/studio/orders`, `/studio/subscribers`, `/studio/premium` | `ads.view/create/approve`, `commercial.order.create/approve`, `subscriber.view/manage`, `premium.assign/manage` | `PASS` (`test:premium-hospaz` 12/12, `test:nm05-premium-live` 2/2) | `advertisers`: 1, `ad_campaigns`: 1, `commercial_orders`: 16, `subscribers`: 0, `premium_entitlements`: 0 | `SAMPLE_ONLY` (Advertising & Premium verified; Reporter denied) | `BLOCKED` (1 active Commercial Manager has 0 active GoTrue session; Paynow live disabled) |
| **5. Finance & Accounting** | `/studio/finance`, `/studio/finance-invoices`, `/studio/finance-aging`, `/studio/finance-payments`, `/studio/finance-expenses`, `/studio/finance-statements`, `/studio/finance-customers` | `finance.view`, `finance.invoice.*`, `finance.payment.record`, `finance.receivable.view`, `finance.expense.*`, `finance.statement.view` | `PASS` (server separation-of-duties RPCs & immutable payment ledger in DB) | `finance_invoices`: 12, `finance_payments`: 2, `finance_expenses`: 12 | `SAMPLE_ONLY` (Finance overview verified; Reporter denied `WORKSPACE RESTRICTED`) | `BLOCKED` (1 active Finance Manager has 0 active GoTrue session) |
| **6. Publisher / Executive** | `/studio`, `/studio/homepage`, `/studio/analytics`, `/studio/staff-roles`, `/studio/moderation` | `analytics.view`, `story.publish`, `distribution.manage`, `staff.view`, `comment.moderate` | `PASS` (`test:ht-nr04a` 18/18, `test:ht-nr04b` 17/17, `test:ht-nr07` 8/8) | 2 active `Publisher / Owner` profiles, 2 non-expired GoTrue sessions | `SAMPLE_ONLY` (Executive Today & Homepage Curation verified) | `BLOCKED` (Owner sign-in & UAT write authorization held) |
| **7. Administration** | `/studio/staff-roles`, `/studio/settings`, `/studio/staff-roles?tab=audit` | `staff.manage/invite/change_role/revoke`, `settings.manage`, `security.manage/view_sessions/revoke_session/view_audit` | `PASS` (`test:ht-nr08` 14/14, `test:identity-security` 11/11) | `audit_logs`: 7,989, `newsroom_staff_invitations`: 2, `newsroom_sessions`: 2,763 (15 not revoked) | `SAMPLE_ONLY` (Staff & Roles RBAC verified) | `BLOCKED` (migration `20261107130000` unapplied on staging; Owner session required) |

---

## 4. Owner Visual Preview 7-Persona Boundary Verification (`newsroomPreviewData.ts`)

| Preview Persona (`id`) | Role Title | Allowed Domains in Preview | Restricted Domains in Preview | Verified Negative Boundary |
| :--- | :--- | :--- | :--- | :--- |
| `owner` | Publisher / Owner | All 7 (`my-work`, `editorial`, `audience-marketing`, `commercial`, `finance`, `executive`, `admin`) | None | N/A |
| `reporter` | Reporter / Journalist | `my-work`, `editorial` | `audience-marketing`, `commercial`, `finance`, `executive`, `admin` | `PASS` — `/owner-preview/studio/finance?persona=reporter` renders `WORKSPACE RESTRICTED` |
| `editor` | Editor-in-Chief | `my-work`, `editorial`, `audience-marketing`, `executive` | `commercial`, `finance`, `admin` | Enforced by `isOwnerPreviewDomainAllowed` |
| `fmgr` | Finance Manager | `my-work`, `finance`, `commercial` | `editorial`, `audience-marketing`, `executive`, `admin` | Enforced by `isOwnerPreviewDomainAllowed` |
| `cmgr` | Commercial Manager | `my-work`, `commercial`, `audience-marketing` | `editorial`, `finance`, `executive`, `admin` | Enforced by `isOwnerPreviewDomainAllowed` |
| `audience` | Audience & Growth Lead | `my-work`, `audience-marketing` | `editorial`, `commercial`, `finance`, `executive`, `admin` | Enforced by `isOwnerPreviewDomainAllowed` |
| `admin` | Systems Administrator | `my-work`, `admin`, `executive` | `editorial`, `audience-marketing`, `commercial`, `finance` | Enforced by `isOwnerPreviewDomainAllowed` |
