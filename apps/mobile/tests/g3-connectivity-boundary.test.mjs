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
  directResult,
  rpcResult,
  authStatus = 200,
  storageResult = { data: [], error: null },
  sessionResult = { data: { session: null }, error: null }
}) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const s = String(url);
    if (s.includes("/auth/v1/settings")) {
      return new Response(JSON.stringify({ external: {} }), {
        status: authStatus,
        headers: { "Content-Type": "application/json" }
      });
    }
    return originalFetch(url);
  };

  const fakeClient = {
    from() {
      return {
        select() {
          return {
            async limit() {
              return directResult;
            }
          };
        }
      };
    },
    async rpc() {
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
        hasStagingConfig: true,
        stagingConfig: {
          url: stagingUrl,
          publishableKey: stagingKey,
          expectedProjectRef: "bzuvntbkevvuhfhqhkua"
        }
      },
      "./supabase": {
        getStagingSupabaseClient: () => fakeClient
      }
    }
  });

  return {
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
