import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { createClient } from "@supabase/supabase-js";
import { loadTs, mobileRoot } from "./ts-module-loader.mjs";

const require = createRequire(import.meta.url);
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const previewBarrier = require(join(repoRoot, "api/preview-barrier.js"));

const eas = JSON.parse(readFileSync(join(mobileRoot, "eas.json"), "utf8"));
const stagingEnv = eas.build?.staging?.env ?? {};
const stagingUrl = stagingEnv.EXPO_PUBLIC_SUPABASE_URL;
const stagingKey = stagingEnv.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

function loadConnectivityWithMocks({
  hasConfig = true,
  url = stagingUrl,
  publishableKey = stagingKey,
  expectedProjectRef = "bzuvntbkevvuhfhqhkua",
  directResult,
  rpcResult,
  authStatus = 200,
  authBody = { external: {} },
  authThrow = null,
  storageResult = { data: [], error: null },
  sessionResult = { data: { session: null }, error: null }
}) {
  const originalFetch = globalThis.fetch;
  const mockedFetch = async (targetUrl) => {
    const s = String(targetUrl);
    if (s.includes("/auth/v1/settings")) {
      if (authThrow) throw authThrow;
      return new Response(JSON.stringify(authBody), {
        status: authStatus,
        headers: { "Content-Type": "application/json" }
      });
    }
    return originalFetch(targetUrl);
  };
  globalThis.fetch = mockedFetch;

  const fakeClient = {
    from() {
      return {
        select() {
          return {
            async limit() {
              if (directResult instanceof Error) throw directResult;
              return directResult;
            }
          };
        }
      };
    },
    async rpc() {
      if (rpcResult instanceof Error) throw rpcResult;
      return rpcResult;
    },
    storage: {
      from() {
        return {
          async list() {
            return storageResult;
          }
        };
      }
    },
    auth: {
      async getSession() {
        return sessionResult;
      }
    }
  };

  const mod = loadTs("src/platform/connectivity.ts", {
    mocks: {
      "./config": {
        hasStagingConfig: hasConfig,
        stagingConfig: {
          url,
          publishableKey,
          expectedProjectRef
        }
      },
      "./supabase": {
        getStagingSupabaseClient: () => fakeClient
      }
    }
  });

  return {
    mod,
    async run() {
      try {
        return await mod.checkStagingConnectivity();
      } finally {
        globalThis.fetch = originalFetch;
      }
    }
  };
}

test("checkStagingConnectivity passes when direct stories table fails closed (42501) and public projection succeeds", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: null,
      error: { code: "42501", message: "permission denied for table stories" },
      status: 401
    },
    rpcResult: {
      data: [{ id: "story-1" }, { id: "story-2" }],
      error: null
    }
  });
  const report = await runner.run();
  assert.equal(report.status, "healthy");
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "pass");
  assert.match(dbCheck?.detail ?? "", /fails closed/i);
  assert.match(dbCheck?.detail ?? "", /2 rows/);
});

test("checkStagingConnectivity fails closed on HTTP 402 quota restriction", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: null,
      error: { code: "402", message: "exceed_cached_egress_quota" },
      status: 402
    },
    rpcResult: { data: null, error: null }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "fail");
  assert.match(dbCheck?.detail ?? "", /exceed_cached_egress_quota/);
});

test("checkStagingConnectivity fails if direct anonymous stories query leaks rows", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: [{ id: "leaked-row" }],
      error: null,
      status: 200
    },
    rpcResult: { data: [], error: null }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "fail");
  assert.match(dbCheck?.detail ?? "", /exposed 1 rows/);
});

test("checkStagingConnectivity fails when public projection RPC fails even if direct stories fails closed", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: null,
      error: { code: "42501", message: "permission denied for table stories" },
      status: 401
    },
    rpcResult: {
      data: null,
      error: { message: "RPC HTTP 402" }
    }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "fail");
  assert.match(dbCheck?.detail ?? "", /Public story projection failed/);
});

test("live read-only checkStagingConnectivity reports healthy against real staging project", async () => {
  const realClient = createClient(stagingUrl, stagingKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const mod = loadTs("src/platform/connectivity.ts", {
    mocks: {
      "./config": {
        hasStagingConfig: true,
        stagingConfig: {
          url: stagingUrl,
          publishableKey: stagingKey,
          expectedProjectRef: "bzuvntbkevvuhfhqhkua"
        }
      },
      "./supabase": {
        getStagingSupabaseClient: () => realClient
      }
    }
  });
  const report = await mod.checkStagingConnectivity();
  assert.equal(report.projectRef, "bzuvntbkevvuhfhqhkua");
  assert.equal(report.status, "healthy", JSON.stringify(report.checks));
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "pass");
});

test("api/preview-barrier.js keeps operational mutations fail-closed while serving safe preview diagnostics", async () => {
  const invoke = async (method, url) => {
    let body = "";
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      end(chunk) {
        body = String(chunk || "");
      }
    };
    await previewBarrier({ method, url, headers: { host: "healthtimes-client-preview.vercel.app" } }, res);
    return { status: res.statusCode, headers, json: JSON.parse(body) };
  };

  const health = await invoke("GET", "/api/communications?action=providerhealth");
  assert.equal(health.status, 200);
  assert.equal(health.json.previewIsolated, true);

  const commerceGet = await invoke("GET", "/api/commerce");
  assert.equal(commerceGet.status, 200);
  assert.equal(commerceGet.json.mode, "preview-isolated");

  const newsroomPost = await invoke("POST", "/api/newsroom");
  assert.equal(newsroomPost.status, 403);
  assert.equal(newsroomPost.json.error, "PREVIEW_MUTATION_BLOCKED");
  assert.equal(newsroomPost.json.isolated, true);
});

test("checkStagingConnectivity distinguishes misconfigured project ref or missing config", async () => {
  const wrongProject = loadConnectivityWithMocks({
    hasConfig: true,
    url: "https://gcdohgbmqhqwydgaxrcr.supabase.co",
    directResult: { data: null, error: null, status: 200 },
    rpcResult: { data: [], error: null }
  });
  const report = await wrongProject.run();
  assert.equal(report.status, "misconfigured");
  assert.equal(report.projectRef, "gcdohgbmqhqwydgaxrcr");
  const cfgCheck = report.checks.find((c) => c.key === "configuration");
  assert.equal(cfgCheck?.status, "fail");
  assert.equal(cfgCheck?.code, "misconfigured");
});

test("checkStagingConnectivity distinguishes invalid credentials (HTTP 401 Invalid API key)", async () => {
  const runner = loadConnectivityWithMocks({
    authStatus: 401,
    authBody: { message: "Invalid API key" },
    directResult: {
      data: null,
      error: { message: "Invalid API key" },
      status: 401
    },
    rpcResult: { data: null, error: { message: "Invalid API key" } }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  assert.equal(report.checks.find((c) => c.key === "auth")?.code, "invalid_credentials");
  assert.equal(report.checks.find((c) => c.key === "database")?.code, "invalid_credentials");
});

test("checkStagingConnectivity distinguishes network unavailability without treating it as RLS denial", async () => {
  const runner = loadConnectivityWithMocks({
    authThrow: new TypeError("fetch failed"),
    directResult: new TypeError("fetch failed: ECONNREFUSED"),
    rpcResult: { data: [], error: null }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  assert.equal(report.checks.find((c) => c.key === "auth")?.code, "network_unavailable");
  assert.equal(report.checks.find((c) => c.key === "database")?.code, "network_unavailable");
});

test("checkStagingConnectivity distinguishes RLS or capability errors on public RPC vs expected direct stories denial", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: null,
      error: { code: "42501", message: "permission denied for table stories" },
      status: 401
    },
    rpcResult: {
      data: null,
      error: { code: "42501", message: "permission denied for function newsroom_public_published_stories" },
      status: 403
    }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "fail");
  assert.equal(dbCheck?.code, "rls_or_capability_error");
});

test("checkStagingConnectivity never equates 200 public RPC with privileged Newsroom access", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: null,
      error: { code: "42501", message: "permission denied for table stories" },
      status: 401
    },
    rpcResult: {
      data: [{ id: "story-1" }],
      error: null
    },
    sessionResult: {
      data: { session: { user: { id: "user-1" }, expires_at: 9999999999 } },
      error: null
    }
  });
  const report = await runner.run();
  assert.equal(report.status, "healthy");
  const dbCheck = report.checks.find((c) => c.key === "database");
  const sessionCheck = report.checks.find((c) => c.key === "session");
  assert.equal(dbCheck?.code, "data_api_and_public_rpc_reachable");
  assert.match(dbCheck?.detail ?? "", /does not prove privileged Newsroom/i);
  assert.equal(sessionCheck?.code, "authenticated_role_required");
  assert.match(sessionCheck?.detail ?? "", /server-verified active staff role/i);
  assert.match(report.authorityNote ?? "", /active authenticated staff profile/i);
});
