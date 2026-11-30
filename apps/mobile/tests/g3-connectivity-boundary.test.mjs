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

const realConfigMod = loadTs("src/platform/config.ts");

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
  const counters = {
    fetchCalls: 0,
    fetchTargets: [],
    clientCalls: 0,
    rpcCalls: 0
  };
  const mockedFetch = async (targetUrl) => {
    const s = String(targetUrl);
    counters.fetchCalls += 1;
    counters.fetchTargets.push(s);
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
      counters.rpcCalls += 1;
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
        ...realConfigMod,
        hasStagingConfig: hasConfig,
        stagingConfig: {
          url,
          publishableKey,
          expectedProjectRef
        }
      },
      "./supabase": {
        getStagingSupabaseClient: () => {
          counters.clientCalls += 1;
          return fakeClient;
        }
      }
    }
  });

  return {
    mod,
    counters,
    async run(deps) {
      try {
        return await mod.checkStagingConnectivity(deps);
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
        ...realConfigMod,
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

test("G3-RV-01: HTTP 200 with 0 rows on direct anonymous stories SELECT fails as direct_table_boundary_unproven", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: [],
      error: null,
      status: 200
    },
    rpcResult: {
      data: [{ id: "public-story-1" }],
      error: null
    }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  assert.equal(runner.counters.rpcCalls, 0);
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "fail");
  assert.equal(dbCheck?.code, "direct_table_boundary_unproven");
  assert.match(dbCheck?.detail ?? "", /authorization denial is unproven/i);
});

test("G3-RV-01: direct anonymous stories 200 null-data with no error also fails as direct_table_boundary_unproven", async () => {
  const runner = loadConnectivityWithMocks({
    directResult: {
      data: null,
      error: null,
      status: 200
    },
    rpcResult: {
      data: [{ id: "public-story-1" }],
      error: null
    }
  });
  const report = await runner.run();
  assert.equal(report.status, "degraded");
  assert.equal(runner.counters.rpcCalls, 0);
  const dbCheck = report.checks.find((c) => c.key === "database");
  assert.equal(dbCheck?.status, "fail");
  assert.equal(dbCheck?.code, "direct_table_boundary_unproven");
});

test("G3-RV-02: checkStagingConnectivity pins exact staging origin and aborts before fetch or client creation", async () => {
  const untrustedCases = [
    {
      label: "deceptive attacker host prefix",
      url: "https://bzuvntbkevvuhfhqhkua.attacker.invalid",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "deceptive nested domain",
      url: "https://bzuvntbkevvuhfhqhkua.supabase.co.attacker.invalid",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "extra subdomain prefix",
      url: "https://evil.bzuvntbkevvuhfhqhkua.supabase.co",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "userinfo smuggling",
      url: "https://user:pass@bzuvntbkevvuhfhqhkua.supabase.co",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "empty userinfo at-sign smuggling",
      url: "https://@bzuvntbkevvuhfhqhkua.supabase.co",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "non-default port",
      url: "https://bzuvntbkevvuhfhqhkua.supabase.co:8443",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "explicit default port",
      url: "https://bzuvntbkevvuhfhqhkua.supabase.co:443",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "non-root path",
      url: "https://bzuvntbkevvuhfhqhkua.supabase.co/rest/v1",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "query string",
      url: "https://bzuvntbkevvuhfhqhkua.supabase.co?foo=bar",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "fragment",
      url: "https://bzuvntbkevvuhfhqhkua.supabase.co#frag",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "plain HTTP",
      url: "http://bzuvntbkevvuhfhqhkua.supabase.co",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: null
    },
    {
      label: "retired staging project",
      url: "https://gcdohgbmqhqwydgaxrcr.supabase.co",
      expectedProjectRef: "bzuvntbkevvuhfhqhkua",
      expectedParsedRef: "gcdohgbmqhqwydgaxrcr"
    },
    {
      label: "non-certified expectedProjectRef override",
      url: "https://otherproj.supabase.co",
      expectedProjectRef: "otherproj",
      expectedParsedRef: "otherproj"
    }
  ];

  for (const tc of untrustedCases) {
    const runner = loadConnectivityWithMocks({
      hasConfig: true,
      url: tc.url,
      publishableKey: stagingKey,
      expectedProjectRef: tc.expectedProjectRef,
      directResult: {
        data: null,
        error: { code: "42501", message: "permission denied" },
        status: 401
      },
      rpcResult: { data: [], error: null }
    });
    const report = await runner.run();
    assert.equal(report.status, "misconfigured", `${tc.label}: expected misconfigured`);
    assert.equal(report.projectRef, tc.expectedParsedRef, `${tc.label}: unexpected projectRef`);
    assert.equal(runner.counters.fetchCalls, 0, `${tc.label}: must make zero fetch calls`);
    assert.equal(runner.counters.clientCalls, 0, `${tc.label}: must make zero getClient calls`);
    const cfgCheck = report.checks.find((c) => c.key === "configuration");
    assert.equal(cfgCheck?.status, "fail");
    assert.equal(cfgCheck?.code, "misconfigured");
  }

  const trailingSlashRunner = loadConnectivityWithMocks({
    hasConfig: true,
    url: "https://BZUVNTBKEVVUHFHQHKUA.SUPABASE.CO/",
    publishableKey: stagingKey,
    expectedProjectRef: "bzuvntbkevvuhfhqhkua",
    directResult: {
      data: null,
      error: { code: "42501", message: "permission denied for table stories" },
      status: 401
    },
    rpcResult: { data: [{ id: "story-1" }], error: null }
  });
  const okReport = await trailingSlashRunner.run();
  assert.equal(okReport.status, "healthy");
  assert.equal(okReport.projectRef, "bzuvntbkevvuhfhqhkua");
  assert.deepEqual(trailingSlashRunner.counters.fetchTargets, [
    "https://bzuvntbkevvuhfhqhkua.supabase.co/auth/v1/settings"
  ]);
  assert.equal(trailingSlashRunner.counters.clientCalls, 1);
});

test("G3-RV-02: config.ts and supabase.ts reject untrusted origins before createClient is invoked", () => {
  const prevUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  try {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://bzuvntbkevvuhfhqhkua.attacker.invalid";
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";

    const poisonedConfigMod = loadTs("src/platform/config.ts");
    assert.equal(poisonedConfigMod.hasStagingConfig, false);
    assert.equal(
      poisonedConfigMod.validateTrustedStagingSupabaseUrl(
        "https://bzuvntbkevvuhfhqhkua.attacker.invalid"
      ).ok,
      false
    );
    assert.equal(
      poisonedConfigMod.validateTrustedStagingSupabaseUrl(
        "https://gcdohgbmqhqwydgaxrcr.supabase.co"
      ).ok,
      false
    );

    let createClientCalls = 0;
    const supabaseFromPoisoned = loadTs("src/platform/supabase.ts", {
      mocks: {
        "@supabase/supabase-js": {
          createClient: (...args) => {
            createClientCalls += 1;
            return { args };
          }
        },
        "react-native": { Platform: { OS: "web" } },
        "../security/auth-storage": {
          healthTimesAuthStorage: {
            getItem: async () => null,
            setItem: async () => {},
            removeItem: async () => {}
          }
        },
        "./config": poisonedConfigMod
      }
    });

    assert.throws(() => supabaseFromPoisoned.getStagingSupabaseClient(), /missing or invalid/i);
    assert.throws(
      () =>
        supabaseFromPoisoned.createValidatedStagingSupabaseClient(
          {
            url: "https://bzuvntbkevvuhfhqhkua.attacker.invalid",
            publishableKey: "sb_publishable_test_key",
            expectedProjectRef: "bzuvntbkevvuhfhqhkua"
          },
          () => {
            createClientCalls += 1;
            return {};
          }
        ),
      /Untrusted Supabase origin/i
    );
    assert.equal(createClientCalls, 0);

    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://bzuvntbkevvuhfhqhkua.supabase.co/";
    const validConfigMod = loadTs("src/platform/config.ts");
    assert.equal(validConfigMod.hasStagingConfig, true);
    assert.equal(
      validConfigMod.stagingConfig.url,
      "https://bzuvntbkevvuhfhqhkua.supabase.co"
    );

    let createdWithUrl = null;
    const supabaseFromValid = loadTs("src/platform/supabase.ts", {
      mocks: {
        "@supabase/supabase-js": {
          createClient: (url) => {
            createdWithUrl = url;
            return { ok: true };
          }
        },
        "react-native": { Platform: { OS: "web" } },
        "../security/auth-storage": {
          healthTimesAuthStorage: {
            getItem: async () => null,
            setItem: async () => {},
            removeItem: async () => {}
          }
        },
        "./config": validConfigMod
      }
    });
    const clientInstance = supabaseFromValid.getStagingSupabaseClient();
    assert.deepEqual(clientInstance, { ok: true });
    assert.equal(createdWithUrl, "https://bzuvntbkevvuhfhqhkua.supabase.co");
  } finally {
    if (prevUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  }
});
