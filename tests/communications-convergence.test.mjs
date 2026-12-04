import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ts = require(path.join(root, "apps/mobile/node_modules/typescript"));
const handle = require("../api/communications.js");

function loadTsModule(relativePath, stubs = {}) {
  const fullPath = path.join(root, relativePath);
  const cache = new Map();
  function resolveAndLoad(filePath) {
    if (cache.has(filePath)) return cache.get(filePath);
    const source = fs.readFileSync(filePath, "utf8");
    const output = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true
      }
    }).outputText;
    const mod = { exports: {} };
    cache.set(filePath, mod.exports);
    const localRequire = (specifier) => {
      if (stubs[specifier]) return stubs[specifier];
      if (specifier.startsWith(".")) {
        const base = path.resolve(path.dirname(filePath), specifier);
        const candidates = [base + ".ts", base + ".tsx", base + "/index.ts", base];
        const hit = candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
        if (hit) {
          return resolveAndLoad(hit);
        }
      }
      throw new Error(`Unstubbed dependency ${specifier} from ${filePath}`);
    };
    new Function("module", "exports", "require", "process", output)(
      mod,
      mod.exports,
      localRequire,
      process
    );
    cache.set(filePath, mod.exports);
    return mod.exports;
  }
  return resolveAndLoad(fullPath);
}

async function invokeApi({ method = "POST", url, body = null, headers = {} }) {
  const chunks = body == null ? [] : [Buffer.from(typeof body === "string" ? body : JSON.stringify(body))];
  const req = Readable.from(chunks);
  req.method = method;
  req.url = url;
  req.headers = {
    host: "healthtimes-staging.vercel.app",
    "x-forwarded-for": "198.51.100." + Math.floor(Math.random() * 200),
    ...Object.fromEntries(
      Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v])
    )
  };
  req.socket = { remoteAddress: "198.51.100.10" };
  const res = {
    statusCode: 200,
    headers: {},
    body: "",
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return this.headers[k.toLowerCase()];
    },
    end(chunk) {
      this.body = chunk == null ? "" : String(chunk);
    }
  };
  await handle(req, res);
  return {
    status: res.statusCode,
    json: res.body ? JSON.parse(res.body) : null
  };
}

function withCommunicationsEnv(envOverrides, fetchHandler, fn) {
  return async () => {
    const keys = [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "BREVO_API_KEY",
      "COM01_BREVO_SENDER_EMAIL",
      "COM01_BREVO_SENDER_NAME",
      "COM01_BREVO_WEBHOOK_TOKEN",
      "COM01_BREVO_LIST_NEWSLETTER",
      "COM01_BREVO_LIST_BREAKING_NEWS",
      "COM01_BREVO_LIST_MARKETING",
      "RESEND_API_KEY",
      "COM01_RESEND_FROM",
      "COM01_RESEND_WEBHOOK_SECRET",
      "COM01_REPLY_DOMAIN",
      "COM01_INBOUND_WEBHOOK_SECRET",
      "EXPO_PUBLIC_HEALTHTIMES_PUBLIC_CLIENT_REVIEW",
      "HEALTHTIMES_CLIENT_PREVIEW",
      "HEALTHTIMES_PREVIEW_LOCK",
      "VERCEL_PROJECT_NAME"
    ];
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) delete process.env[k];
    Object.assign(process.env, {
      SUPABASE_URL: "https://stub-project.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_stub",
      SUPABASE_SERVICE_ROLE_KEY: "stub-service-key",
      ...envOverrides
    });

    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchHandler;
    try {
      await fn();
    } finally {
      globalThis.fetch = originalFetch;
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };
}

const VALID_CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";
const VALID_THREAD_ID = "22222222-2222-4222-8222-222222222222";
const VALID_STAFF_ID = "33333333-3333-4333-8333-333333333333";

test("providerHealth exposes Brevo campaign send and Resend readiness over Bearer auth", async () => {
  await withCommunicationsEnv(
    {
      BREVO_API_KEY: "brevo-key",
      COM01_BREVO_SENDER_EMAIL: "briefings@healthtimes.co.zw",
      RESEND_API_KEY: "resend-key",
      COM01_RESEND_FROM: "newsroom@healthtimes.co.zw",
      COM01_RESEND_WEBHOOK_SECRET: "whsec_dGVzdHNlY3JldA==",
      COM01_REPLY_DOMAIN: "reply.healthtimes.co.zw",
      COM01_INBOUND_WEBHOOK_SECRET: "inbound-secret"
    },
    async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return Response.json({ id: "user-1" });
      if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) {
        return Response.json({ staff_profile_id: VALID_STAFF_ID });
      }
      return new Response("unexpected " + url, { status: 599 });
    },
    async () => {
      const res = await invokeApi({
        method: "GET",
        url: "/api/communications?action=providerHealth",
        headers: { Authorization: "Bearer staff-jwt-token" }
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.ok, true);
      assert.equal(res.json.providers.brevo.configured, true);
      assert.equal(res.json.providers.brevo.senderConfigured, true);
      assert.equal(res.json.providers.brevo.campaignSendConfigured, true);
      assert.equal(res.json.providers.resend.configured, true);
      assert.equal(res.json.providers.cloudflareInbound.configured, true);
    }
  )();
});

test("sendCampaign enforces origin, fails closed on missing Brevo config, and dispatches full Brevo campaign lifecycle", async () => {
  const rpcCalls = [];
  const brevoCalls = [];

  await withCommunicationsEnv(
    {
      BREVO_API_KEY: "",
      COM01_BREVO_SENDER_EMAIL: ""
    },
    async (input, init = {}) => {
      const url = String(input);
      const body = init.body ? JSON.parse(init.body) : null;
      if (url.endsWith("/auth/v1/user")) return Response.json({ id: "user-1" });
      if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) {
        return Response.json({ staff_profile_id: VALID_STAFF_ID });
      }
      if (url.endsWith("/rest/v1/rpc/communications_prepare_campaign_send")) {
        rpcCalls.push({ rpc: "prepare", body });
        return Response.json({
          campaign_id: VALID_CAMPAIGN_ID,
          name: "Weekly Digest",
          purpose: "NEWSLETTER",
          subject: "HealthTimes Weekly",
          html_content: "<p>Digest</p>",
          text_content: "Digest",
          brevo_list_id: "7",
          eligible_count: 42,
          no_consent_count: 1,
          suppressed_count: 0
        });
      }
      if (url.endsWith("/rest/v1/rpc/communications_record_campaign_result")) {
        rpcCalls.push({ rpc: "record", body });
        return Response.json({ status: body.p_status });
      }
      return new Response("unexpected " + url, { status: 599 });
    },
    async () => {
      const noAuth = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        body: { campaignId: VALID_CAMPAIGN_ID }
      });
      assert.equal(noAuth.status, 401);

      const crossOrigin = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://evil.example",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID }
      });
      assert.equal(crossOrigin.status, 403);

      const badUuid = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: "not-a-uuid" }
      });
      assert.equal(badUuid.status, 400);

      const missingBrevo = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID }
      });
      assert.equal(missingBrevo.status, 503);
      assert.equal(
        rpcCalls.some((c) => c.rpc === "record" && c.body.p_status === "failed"),
        true
      );
    }
  )();

  rpcCalls.length = 0;

  await withCommunicationsEnv(
    {
      BREVO_API_KEY: "brevo-live-stub",
      COM01_BREVO_SENDER_EMAIL: "briefings@healthtimes.co.zw",
      COM01_BREVO_SENDER_NAME: "HealthTimes Newsroom"
    },
    async (input, init = {}) => {
      const url = String(input);
      const body = init.body ? JSON.parse(init.body) : null;
      if (url.endsWith("/auth/v1/user")) return Response.json({ id: "user-1" });
      if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) {
        return Response.json({ staff_profile_id: VALID_STAFF_ID });
      }
      if (url.endsWith("/rest/v1/rpc/communications_prepare_campaign_send")) {
        rpcCalls.push({ rpc: "prepare", body });
        return Response.json({
          campaign_id: VALID_CAMPAIGN_ID,
          name: "Weekly Digest",
          purpose: "NEWSLETTER",
          subject: "HealthTimes Weekly",
          html_content: "<p>Digest</p>",
          text_content: "Digest",
          brevo_list_id: "7",
          eligible_count: 42,
          no_consent_count: 1,
          suppressed_count: 0
        });
      }
      if (url === "https://api.brevo.com/v3/emailCampaigns") {
        brevoCalls.push({ step: "create", body, headers: init.headers });
        return Response.json({ id: 9012 }, { status: 201 });
      }
      if (url === "https://api.brevo.com/v3/emailCampaigns/9012/sendNow") {
        brevoCalls.push({ step: "sendNow", headers: init.headers });
        return new Response(null, { status: 204 });
      }
      if (url.endsWith("/rest/v1/rpc/communications_record_campaign_result")) {
        rpcCalls.push({ rpc: "record", body });
        return Response.json({ status: body.p_status });
      }
      return new Response("unexpected " + url, { status: 599 });
    },
    async () => {
      const res = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID }
      });
      assert.equal(res.status, 200, JSON.stringify(res.json));
      assert.equal(res.json.ok, true);
      assert.equal(res.json.providerCampaignId, "9012");
      assert.equal(res.json.status, "sent");
      assert.equal(res.json.eligibleCount, 42);
      assert.equal(brevoCalls.length, 2);
      assert.deepEqual(brevoCalls[0].body.recipients, { listIds: [7] });
      assert.deepEqual(
        rpcCalls.filter((c) => c.rpc === "record").map((c) => c.body.p_status),
        ["sending", "sent"]
      );
    }
  )();
});

test("reply supports same-origin newsroom Bearer opt-in alongside Svix & Brevo webhook signature verification", async () => {
  const events = [];
  const rawSecret = Buffer.from("svix-secret-bytes").toString("base64");
  const whsec = `whsec_${rawSecret}`;

  await withCommunicationsEnv(
    {
      RESEND_API_KEY: "resend-key",
      COM01_RESEND_FROM: "newsroom@healthtimes.co.zw",
      COM01_REPLY_DOMAIN: "reply.healthtimes.co.zw",
      COM01_RESEND_WEBHOOK_SECRET: whsec,
      COM01_BREVO_WEBHOOK_TOKEN: "brevo-hook-token"
    },
    async (input, init = {}) => {
      const url = String(input);
      const body = init.body ? JSON.parse(init.body) : null;
      if (url.endsWith("/auth/v1/user")) return Response.json({ id: "user-1" });
      if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) {
        return Response.json({ staff_profile_id: VALID_STAFF_ID });
      }
      if (url.endsWith("/rest/v1/rpc/communications_prepare_reply")) {
        return Response.json({
          message_id: "44444444-4444-4444-8444-444444444444",
          thread_id: VALID_THREAD_ID,
          to_email: "reader@example.org",
          subject: "Re: Clinic Tip",
          reply_token: "55555555-5555-4555-8555-555555555555"
        });
      }
      if (url === "https://api.resend.com/emails") {
        events.push({ kind: "resend", body });
        return Response.json({ id: "re_msg_123" }, { status: 200 });
      }
      if (url.endsWith("/rest/v1/rpc/communications_record_send_result")) {
        events.push({ kind: "record_send", body });
        return Response.json({ ok: true });
      }
      if (url.endsWith("/rest/v1/rpc/communications_ingest_provider_event")) {
        events.push({ kind: "webhook", body });
        return Response.json({ ingested: true });
      }
      return new Response("unexpected " + url, { status: 599 });
    },
    async () => {
      const replyRes = await invokeApi({
        url: "/api/communications?action=reply",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: {
          threadId: VALID_THREAD_ID,
          bodyText: "Thank you for contacting HealthTimes."
        }
      });
      assert.equal(replyRes.status, 200, JSON.stringify(replyRes.json));
      assert.equal(replyRes.json.send.providerMessageId, "re_msg_123");

      const svixId = "msg_001";
      const svixTimestamp = String(Math.floor(Date.now() / 1000));
      const rawResendBody = JSON.stringify({
        type: "email.delivered",
        data: { email_id: "re_msg_123", to: ["reader@example.org"] }
      });
      const svixSig = crypto
        .createHmac("sha256", Buffer.from(rawSecret, "base64"))
        .update(`${svixId}.${svixTimestamp}.${rawResendBody}`)
        .digest("base64");

      const resendHookRes = await invokeApi({
        url: "/api/communications?action=resendWebhook",
        headers: {
          "svix-id": svixId,
          "svix-timestamp": svixTimestamp,
          "svix-signature": `v1,${svixSig}`
        },
        body: rawResendBody
      });
      assert.equal(resendHookRes.status, 200);

      const badBrevoHook = await invokeApi({
        url: "/api/communications?action=brevoWebhook",
        headers: { "x-healthtimes-brevo-token": "wrong-token" },
        body: { event: "delivered", email: "reader@example.org" }
      });
      assert.equal(badBrevoHook.status, 401);

      const goodBrevoHook = await invokeApi({
        url: "/api/communications?action=brevoWebhook",
        headers: { "x-healthtimes-brevo-token": "brevo-hook-token" },
        body: { id: "ev-1", event: "unsubscribed", email: "reader@example.org" }
      });
      assert.equal(goodBrevoHook.status, 200);
      assert.equal(
        events.filter((e) => e.kind === "webhook").length,
        2
      );
    }
  )();
});

test("capabilities, newsroomCorrespondence, and dispatchCampaign client services enforce contracts and fail closed", async () => {
  const caps = loadTsModule("apps/mobile/src/security/capabilities.ts");
  assert.ok(caps.CORRESPONDENCE_DESK_CAPABILITIES.includes("communications.view"));
  assert.ok(caps.CORRESPONDENCE_DESK_CAPABILITIES.includes("communications.reply"));
  assert.equal(caps.hasCorrespondenceDeskAccess(null), false);
  assert.equal(
    caps.hasCorrespondenceDeskAccess({
      status: "authorized",
      source: "server",
      capabilities: ["communications.view"]
    }),
    true
  );

  const campaignsMod = loadTsModule("apps/mobile/src/services/newsroom-campaigns.ts", {
    "../platform/supabase": {
      getStagingSupabaseClient: () => {
        throw new Error("Unexpected client call");
      }
    }
  });

  const noSessionCampaignSvc = campaignsMod.createNewsroomCampaignService(
    {
      auth: { getSession: async () => ({ data: { session: null } }) },
      from: () => {
        throw new Error("no");
      },
      rpc: async () => ({ data: null, error: null })
    },
    async () => {
      throw new Error("fetch should not be called without session");
    }
  );
  await assert.rejects(
    () => noSessionCampaignSvc.dispatchCampaign(VALID_CAMPAIGN_ID),
    /Authenticated server-authorized staff session is required/
  );

  const authedCampaignSvc = campaignsMod.createNewsroomCampaignService(
    {
      auth: {
        getSession: async () => ({
          data: { session: { access_token: "staff-jwt" } }
        })
      },
      from: () => {
        throw new Error("not used");
      },
      rpc: async () => ({ data: null, error: null })
    },
    async (_url, init) => {
      assert.equal(init.headers["x-htp-client"], "newsroom-bearer-v1");
      assert.equal(init.headers.Authorization, "Bearer staff-jwt");
      return Response.json({
        ok: true,
        campaignId: VALID_CAMPAIGN_ID,
        provider: "brevo",
        providerCampaignId: "8888",
        status: "sent",
        eligibleCount: 15,
        noConsentCount: 0,
        suppressedCount: 0
      });
    }
  );

  const dispatchRes = await authedCampaignSvc.dispatchCampaign(VALID_CAMPAIGN_ID);
  assert.equal(dispatchRes.providerCampaignId, "8888");
  assert.equal(dispatchRes.eligibleCount, 15);

  const corrMod = loadTsModule("apps/mobile/src/services/newsroom-correspondence.ts", {
    "../platform/supabase": {
      getStagingSupabaseClient: () => {
        throw new Error("Unexpected client call");
      }
    }
  });

  const corrSvc = corrMod.createNewsroomCorrespondenceService(
    () => ({
      auth: {
        getSession: async () => ({
          data: { session: { access_token: "staff-jwt" } }
        })
      },
      from: (table) => {
        const rowsByTable = {
          communication_channels: [
            {
              id: VALID_CAMPAIGN_ID,
              key: "tips",
              display_name: "Tips Desk",
              queue_scope: "tips",
              channel_type: "email",
              provider: "resend",
              environment: "staging",
              status: "active"
            }
          ],
          communication_threads: [
            {
              id: VALID_THREAD_ID,
              channel_id: VALID_CAMPAIGN_ID,
              queue_key: "tips",
              contact_id: "66666666-6666-4666-8666-666666666666",
              subject: "Clinic Story Tip",
              status: "open",
              priority: "high",
              contact_profiles: {
                email: "tipster@example.org",
                display_name: "Clinic Tipster"
              }
            }
          ],
          communication_messages: [],
          communication_templates: []
        };
        const builder = {
          select: () => builder,
          eq: () => builder,
          order: () => builder,
          limit: () => builder,
          then: (resolve) => resolve({ data: rowsByTable[table] || [], error: null })
        };
        return builder;
      },
      rpc: async (name) => ({ data: `${name}:ok`, error: null })
    }),
    async (url) => {
      if (String(url).includes("providerHealth")) {
        return Response.json({
          ok: true,
          providers: {
            resend: {
              configured: true,
              senderConfigured: true,
              webhookVerificationConfigured: true,
              replyDomainConfigured: true
            },
            brevo: {
              configured: true,
              senderConfigured: true,
              campaignSendConfigured: true,
              webhookVerificationConfigured: true,
              newsletterListConfigured: true,
              breakingNewsListConfigured: false,
              marketingListConfigured: false
            },
            cloudflareInbound: { configured: true }
          }
        });
      }
      return Response.json({
        ok: true,
        messageId: "77777777-7777-4777-8777-777777777777",
        send: { provider: "resend", providerMessageId: "re_99" }
      });
    }
  );

  const channels = await corrSvc.listChannels();
  assert.equal(channels.length, 1);
  const threads = await corrSvc.listThreads({ queueKey: "tips" });
  assert.equal(threads[0].contactName, "Clinic Tipster");
  const health = await corrSvc.getProviderHealth();
  assert.equal(health.brevo.campaignSendConfigured, true);
  const reply = await corrSvc.sendReply({
    threadId: VALID_THREAD_ID,
    bodyText: "Received with thanks."
  });
  assert.equal(reply.providerMessageId, "re_99");
});
