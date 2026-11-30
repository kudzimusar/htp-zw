#!/usr/bin/env node
/**
 * HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Repeatable Sanitized Connectivity & Freshness Probe
 *
 * Reads staging public coordinates from apps/mobile/eas.json (never logs or stores keys/PII).
 * Verifies:
 *   1. Supabase PostgREST public RPCs & unauthenticated table/RPC fail-closed boundaries
 *   2. Supabase GoTrue Auth health/settings & unauthenticated /user rejection
 *   3. Supabase Storage bucket & migrated-media reachability
 *   4. Cloudflare Pages 7 approved archival media assets (HEAD + GET byte-size verification)
 *   5. Live healthtimes.co.zw public WP REST freshness comparison
 */

import fs from "node:fs";
import path from "node:path";

const REPO_ROOT = process.cwd();
const OUT_FILE = path.resolve(
  "docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/evidence/connectivity-probe.json"
);

const eas = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "apps/mobile/eas.json"), "utf8"));
const stagingEnv = eas.build?.staging?.env ?? {};
const SUPABASE_URL = String(stagingEnv.EXPO_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = String(stagingEnv.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "");

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing staging Supabase configuration in apps/mobile/eas.json");
  process.exit(1);
}

const CLOUDFLARE_ORIGIN = "https://healthtimes-media.pages.dev";
const APPROVED_MEDIA = [
  {
    id: "media-1",
    slug: "zimbabwe-strengthens-social-contracting-as-hiv-donor-funding-shrinks",
    path: "wordpress/2026/09/zimbabwe-social-contracting-hiv-financing-dialogue.jpg",
    expectedMimePrefix: "image/jpeg"
  },
  {
    id: "media-2",
    slug: "ahf-urges-zimbabwe-to-join-borrowers-forum-amid-debt-crisis",
    path: "wordpress/2026/09/enerst-chikwati-ahf-zimbabwe-country-director.jpeg",
    expectedMimePrefix: "image/jpeg"
  },
  {
    id: "media-3",
    slug: "africa-cdc-ebola-contact-tracing-community-deaths-drc",
    path: "wordpress/2026/01/enhanced_1200x665.jpg",
    expectedMimePrefix: "image/jpeg"
  },
  {
    id: "media-4",
    slug: "meet-dr-neddy-zimbabwes-fourth-female-orthopaedic-surgeon",
    path: "wordpress/2026/09/dr-neddy-makonza-zimbabwe-fourth-female-orthopaedic-surgeon.png",
    expectedMimePrefix: "image/png"
  },
  {
    id: "media-5",
    slug: "chief-nyamaropa-orders-woman-to-pay-cow-over-alleged-hiv-transmission",
    path: "wordpress/2026/09/Chief-Nyamaropa.jpeg",
    expectedMimePrefix: "image/jpeg"
  },
  {
    id: "media-6",
    slug: "fiji-hiv-emergency-epidemic-spreads-beyond-drug-users",
    path: "wordpress/2026/09/aids-2026-protest-hiv-indigenous-people-fiji-creative-commons-https-creativecommons-org-licenses-by-sa-4-0.jpg.png",
    expectedMimePrefix: "image/png"
  },
  {
    id: "media-7",
    slug: "not-in-my-constituency-zimbabwe-teenage-pregnancy-tags",
    path: "wordpress/2026/09/zimbabwe-parliamentarians-not-in-my-constituency-teenage-pregnancy.jpg",
    expectedMimePrefix: "image/jpeg"
  }
];

async function probeEndpoint({ name, layer, url, method = "GET", body, expectedStatuses, extraHeaders = {} }) {
  const started = Date.now();
  const headers = {
    apikey: SUPABASE_KEY,
    ...extraHeaders
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    const latencyMs = Date.now() - started;
    const is402 = res.status === 402;
    const ok = expectedStatuses.includes(res.status);
    let summary = "ok";
    if (is402) {
      summary = "http_402_provider_quota_restriction";
    } else if (!ok) {
      summary = `unexpected_http_${res.status}`;
    } else if (Array.isArray(parsed)) {
      summary = `array_len_${parsed.length}`;
    } else if (parsed && typeof parsed === "object" && parsed.code) {
      summary = `error_code_${parsed.code}`;
    } else if (parsed && typeof parsed === "object" && parsed.version) {
      summary = `version_${parsed.version}`;
    }
    return {
      name,
      layer,
      method,
      endpoint: new URL(url).pathname + (new URL(url).search ? "?<redacted-or-query>" : ""),
      httpStatus: res.status,
      expectedStatuses,
      latencyMs,
      category: is402 ? "HTTP_402_QUOTA_RESTRICTION" : ok ? "PASS" : "FAIL",
      summary
    };
  } catch (err) {
    return {
      name,
      layer,
      method,
      endpoint: new URL(url).pathname,
      httpStatus: null,
      expectedStatuses,
      latencyMs: Date.now() - started,
      category: "NETWORK_ERROR",
      summary: err instanceof Error ? err.message : String(err)
    };
  }
}

async function probeCloudflare() {
  const results = [];
  for (const item of APPROVED_MEDIA) {
    const url = `${CLOUDFLARE_ORIGIN}/${item.path}`;
    const started = Date.now();
    try {
      const headRes = await fetch(url, { method: "HEAD" });
      let status = headRes.status;
      let contentType = headRes.headers.get("content-type") || "";
      let contentLength = Number(headRes.headers.get("content-length") || 0);
      let getStatus = null;
      let methodUsed = "HEAD";
      if (headRes.status === 200 && contentLength === 0) {
        const getRes = await fetch(url, { method: "GET" });
        getStatus = getRes.status;
        status = getRes.status;
        contentType = getRes.headers.get("content-type") || contentType;
        const headerLen = Number(getRes.headers.get("content-length") || 0);
        const bytes = await getRes.arrayBuffer();
        contentLength = headerLen > 0 ? headerLen : bytes.byteLength;
        methodUsed = "HEAD+GET-size-fallback";
      }
      const pass = status === 200 && contentType.startsWith(item.expectedMimePrefix) && contentLength > 1000;
      results.push({
        id: item.id,
        slug: item.slug,
        headStatus: headRes.status,
        getStatus,
        methodUsed,
        contentType,
        contentLength,
        latencyMs: Date.now() - started,
        result: pass ? "PASS" : "FAIL"
      });
    } catch (err) {
      results.push({
        id: item.id,
        slug: item.slug,
        headStatus: null,
        getStatus: null,
        methodUsed: "HEAD",
        contentType: null,
        contentLength: 0,
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : String(err),
        result: "FAIL"
      });
    }
  }
  return results;
}

async function probeWordPressFreshness() {
  const url = "https://healthtimes.co.zw/wp-json/wp/v2/posts?per_page=5&status=publish&_fields=id,date,modified,slug";
  try {
    const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "HealthTimes-ReadOnly-Probe/1.0" } });
    if (!res.ok) {
      return { reachable: false, httpStatus: res.status, posts: [] };
    }
    const posts = await res.json();
    return {
      reachable: true,
      httpStatus: res.status,
      latestPublishedAt: posts[0]?.date ?? null,
      posts: Array.isArray(posts)
        ? posts.map((p) => ({ id: p.id, date: p.date, modified: p.modified, slug: p.slug }))
        : []
    };
  } catch (err) {
    return {
      reachable: false,
      httpStatus: null,
      error: err instanceof Error ? err.message : String(err),
      posts: []
    };
  }
}

async function main() {
  const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
  const supabaseChecks = await Promise.all([
    probeEndpoint({
      name: "postgrest-sections-public",
      layer: "PostgREST",
      url: `${SUPABASE_URL}/rest/v1/sections?select=id,slug,name&limit=2`,
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "postgrest-stories-unauth-fail-closed",
      layer: "PostgREST",
      url: `${SUPABASE_URL}/rest/v1/stories?select=id&limit=1`,
      expectedStatuses: [401, 403]
    }),
    probeEndpoint({
      name: "rpc-ag05-public-feed-rows",
      layer: "PostgREST-RPC",
      method: "POST",
      url: `${SUPABASE_URL}/rest/v1/rpc/ag05_public_feed_rows`,
      body: { p_limit: 2 },
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "rpc-ag05-public-feed-documents",
      layer: "PostgREST-RPC",
      method: "POST",
      url: `${SUPABASE_URL}/rest/v1/rpc/ag05_public_feed_documents`,
      body: { p_limit: 3 },
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "rpc-ag05-hospaz-direct-ad-preview",
      layer: "PostgREST-RPC",
      method: "POST",
      url: `${SUPABASE_URL}/rest/v1/rpc/ag05_hospaz_direct_ad_preview`,
      body: {},
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "rpc-ag05-resolve-public-path",
      layer: "PostgREST-RPC",
      method: "POST",
      url: `${SUPABASE_URL}/rest/v1/rpc/ag05_resolve_public_path`,
      body: { p_path: "/" },
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "rpc-newsroom-public-published-stories",
      layer: "PostgREST-RPC",
      method: "POST",
      url: `${SUPABASE_URL}/rest/v1/rpc/newsroom_public_published_stories`,
      body: { p_slug: null },
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "rpc-newsroom-current-context-unauth-fail-closed",
      layer: "PostgREST-RPC",
      method: "POST",
      url: `${SUPABASE_URL}/rest/v1/rpc/newsroom_current_context`,
      body: {},
      expectedStatuses: [401, 403]
    }),
    probeEndpoint({
      name: "auth-health",
      layer: "GoTrue-Auth",
      url: `${SUPABASE_URL}/auth/v1/health`,
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "auth-settings",
      layer: "GoTrue-Auth",
      url: `${SUPABASE_URL}/auth/v1/settings`,
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "auth-user-unauth-fail-closed",
      layer: "GoTrue-Auth",
      url: `${SUPABASE_URL}/auth/v1/user`,
      expectedStatuses: [401]
    }),
    probeEndpoint({
      name: "storage-buckets",
      layer: "Storage",
      url: `${SUPABASE_URL}/storage/v1/bucket`,
      expectedStatuses: [200]
    }),
    probeEndpoint({
      name: "storage-migrated-media-list",
      layer: "Storage",
      method: "POST",
      url: `${SUPABASE_URL}/storage/v1/object/list/migrated-media`,
      body: { prefix: "", limit: 1, offset: 0, sortBy: { column: "name", order: "asc" } },
      expectedStatuses: [200]
    })
  ]);

  const [cloudflareMedia, wpFreshness] = await Promise.all([
    probeCloudflare(),
    probeWordPressFreshness()
  ]);

  const any402 = supabaseChecks.some((c) => c.httpStatus === 402);
  const supabasePass = supabaseChecks.filter((c) => c.category === "PASS").length;
  const cfPass = cloudflareMedia.filter((m) => m.result === "PASS").length;

  const report = {
    probedAt: new Date().toISOString(),
    projectRef,
    historical402Cleared: !any402 && supabasePass === supabaseChecks.length,
    totals: {
      supabasePass,
      supabaseTotal: supabaseChecks.length,
      cloudflarePass: cfPass,
      cloudflareTotal: cloudflareMedia.length
    },
    supabaseChecks,
    cloudflareMedia,
    liveWordPressFreshness: wpFreshness
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({
    probedAt: report.probedAt,
    projectRef: report.projectRef,
    historical402Cleared: report.historical402Cleared,
    supabase: `${supabasePass}/${supabaseChecks.length}`,
    cloudflare: `${cfPass}/${cloudflareMedia.length}`,
    latestLiveWpPost: wpFreshness.posts[0] ?? null
  }, null, 2));

  if (!report.historical402Cleared || cfPass < cloudflareMedia.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Probe failed:", err);
  process.exit(1);
});
