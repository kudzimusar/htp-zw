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
        if (hit) return resolveAndLoad(hit);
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
      "COM01_BREVO_SNAPSHOT_FOLDER_ID",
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
const BASE_BREVO_ENV = {
  BREVO_API_KEY: "brevo-live-stub",
  COM01_BREVO_SENDER_EMAIL: "briefings@healthtimes.co.zw",
  COM01_BREVO_SENDER_NAME: "HealthTimes Newsroom",
  COM01_BREVO_SNAPSHOT_FOLDER_ID: "12"
};

function createStatefulMockBackend({
  brevoListMemberships = { "7": ["consented@example.org", "noconsent@example.org", "suppressed@example.org"] },
  eligibleEmails = ["consented@example.org"],
  excludedEmails = ["noconsent@example.org", "suppressed@example.org"],
  noConsentCount = 1,
  suppressedCount = 1,
  tamperSnapshotListWithEmail = null,
  triggerEligibilityDrift = false,
  shouldTriggerDrift = null,
  failCreateMode = null,
  failCreateStageCount = 0,
  failSendNowCount = 0,
  sendNowFaultMode = null,
  brevoAcceptsBeforeFault = false,
  failFinalStageCount = 0,
  pauseAfterProviderCreated = null,
  onBeforeSendNow = null
} = {}) {
  let campaignState = {
    campaign_id: VALID_CAMPAIGN_ID,
    name: "Weekly Health Digest",
    purpose: "NEWSLETTER",
    subject: "HealthTimes Weekly",
    html_content: "<p>Verified Digest</p>",
    text_content: "Verified Digest",
    brevo_list_id: "7",
    status: "approved",
    provider_campaign_id: null,
    idempotency_key: null,
    fencing_token: 0,
    attempt_id: null,
    lease_active: false,
    lease_expires_at: 0,
    send_intent_recorded: false,
    allow_send_now: true,
    snapshot_hash: crypto.createHash("sha256").update(eligibleEmails.slice().sort().join(",")).digest("hex"),
    snapshot_list_id: null,
    provider_send_state: null,
    eligible_count: eligibleEmails.length,
    no_consent_count: noConsentCount,
    suppressed_count: suppressedCount
  };

  let nextListId = 800;
  let nextCampaignId = 9000;
  let createStageRemainingFailures = failCreateStageCount;
  let sendNowRemainingFailures = failSendNowCount;
  let sendNowFaultUsed = false;
  let finalStageRemainingFailures = failFinalStageCount;
  let recipientCallCount = 0;
  let commitIntentCallCount = 0;
  let pausedOnce = false;
  let sendNowHookedOnce = false;
  const brevoLists = new Map(
    Object.entries(brevoListMemberships).map(([id, list]) => [String(id), new Set(list)])
  );
  const brevoCampaigns = new Map();
  const trace = [];
  const stageHistory = [];

  async function fetchHandler(input, init = {}) {
    const url = String(input);
    const body = init.body ? JSON.parse(init.body) : null;
    if (url.endsWith("/auth/v1/user")) return Response.json({ id: "user-1" });
    if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) {
      return Response.json({ staff_profile_id: VALID_STAFF_ID });
    }

    if (url.endsWith("/rest/v1/rpc/communications_claim_campaign_dispatch")) {
      const idem = String(body.p_idempotency_key || `campaign:${VALID_CAMPAIGN_ID}`).trim();
      const now = Date.now();
      const leaseIsLive = campaignState.lease_active && campaignState.lease_expires_at > now;

      if (campaignState.status === "sent") {
        return Response.json({ ...campaignState, allow_send_now: false, send_intent_recorded: true, outcome: "already_sent" });
      }
      if (campaignState.status === "sending" && leaseIsLive) {
        return Response.json({ code: "55P03", message: "CAMPAIGN_DISPATCH_IN_PROGRESS" }, { status: 409 });
      }
      if (
        (!campaignState.send_intent_recorded && campaignState.provider_send_state === "manual_reconciliation_required") ||
        (campaignState.status === "sending" &&
          campaignState.provider_send_state === "provider_creating" &&
          !campaignState.provider_campaign_id &&
          !leaseIsLive) ||
        (campaignState.send_intent_recorded && !campaignState.provider_campaign_id)
      ) {
        campaignState.status = "failed";
        campaignState.provider_send_state = "manual_reconciliation_required";
        campaignState.lease_active = false;
        return Response.json({ ...campaignState, allow_send_now: false, outcome: "manual_reconciliation_required" });
      }
      if (
        (campaignState.status === "failed" || (campaignState.status === "sending" && !leaseIsLive)) &&
        campaignState.provider_campaign_id &&
        campaignState.send_intent_recorded
      ) {
        if (campaignState.idempotency_key && campaignState.idempotency_key !== idem) {
          return Response.json({ code: "55P03", message: "CAMPAIGN_DISPATCH_RECONCILIATION_KEY_MISMATCH" }, { status: 409 });
        }
        campaignState.fencing_token += 1;
        campaignState.attempt_id = crypto.randomUUID();
        campaignState.lease_active = true;
        campaignState.lease_expires_at = now + 120_000;
        campaignState.status = "sending";
        campaignState.allow_send_now = false;
        trace.push({ op: "sql_reconcile_readonly_claim", idem, fencing_token: campaignState.fencing_token });
        return Response.json({ ...campaignState, outcome: "reconcile_readonly" });
      }
      if (
        (campaignState.status === "failed" || (campaignState.status === "sending" && !leaseIsLive)) &&
        campaignState.provider_campaign_id
      ) {
        if (campaignState.idempotency_key && campaignState.idempotency_key !== idem) {
          return Response.json({ code: "55P03", message: "CAMPAIGN_DISPATCH_RECONCILIATION_KEY_MISMATCH" }, { status: 409 });
        }
        campaignState.fencing_token += 1;
        campaignState.attempt_id = crypto.randomUUID();
        campaignState.lease_active = true;
        campaignState.lease_expires_at = now + 120_000;
        campaignState.status = "sending";
        campaignState.allow_send_now = true;
        trace.push({ op: "sql_reconcile_claim", idem, fencing_token: campaignState.fencing_token });
        return Response.json({ ...campaignState, outcome: "reconcile_existing" });
      }
      campaignState.fencing_token += 1;
      campaignState.attempt_id = crypto.randomUUID();
      campaignState.lease_active = true;
      campaignState.lease_expires_at = now + 120_000;
      campaignState.status = "sending";
      campaignState.idempotency_key = idem;
      campaignState.send_intent_recorded = false;
      campaignState.allow_send_now = true;
      campaignState.provider_send_state = "claimed";
      trace.push({ op: "sql_claim", idem, fencing_token: campaignState.fencing_token });
      return Response.json({ ...campaignState, outcome: "claimed" });
    }

    if (url.endsWith("/rest/v1/rpc/communications_get_campaign_dispatch_recipients")) {
      recipientCallCount += 1;
      const now = Date.now();
      if (
        body.p_fencing_token !== campaignState.fencing_token ||
        !campaignState.lease_active ||
        campaignState.lease_expires_at <= now ||
        campaignState.status !== "sending"
      ) {
        return Response.json({ code: "40001", message: "STALE_DISPATCH_FENCE" }, { status: 409 });
      }
      const driftActive = typeof shouldTriggerDrift === "function"
        ? shouldTriggerDrift({ recipientCallCount, commitIntentCallCount, stageHistory, trace, campaignState })
        : triggerEligibilityDrift;
      if (driftActive) {
        return Response.json({ code: "40001", message: "ELIGIBILITY_DRIFT_DETECTED" }, { status: 409 });
      }
      trace.push({ op: "sql_recipients", eligibleEmails, excludedEmails, fencing_token: body.p_fencing_token });
      return Response.json({
        campaign_id: VALID_CAMPAIGN_ID,
        brevo_list_id: campaignState.brevo_list_id,
        snapshot_hash: campaignState.snapshot_hash,
        eligible_emails: eligibleEmails,
        excluded_emails: excludedEmails
      });
    }

    if (url.endsWith("/rest/v1/rpc/communications_commit_campaign_send_intent")) {
      commitIntentCallCount += 1;
      const now = Date.now();
      if (
        body.p_fencing_token !== campaignState.fencing_token ||
        !campaignState.lease_active ||
        campaignState.lease_expires_at <= now ||
        campaignState.status !== "sending"
      ) {
        return Response.json({ code: "40001", message: "STALE_DISPATCH_FENCE" }, { status: 409 });
      }
      if (campaignState.send_intent_recorded) {
        return Response.json({ code: "40001", message: "SEND_INTENT_ALREADY_RECORDED" }, { status: 409 });
      }
      const driftActive = typeof shouldTriggerDrift === "function"
        ? shouldTriggerDrift({ recipientCallCount, commitIntentCallCount, stageHistory, trace, campaignState, inCommitIntent: true })
        : triggerEligibilityDrift;
      if (driftActive) {
        return Response.json({ code: "40001", message: "ELIGIBILITY_DRIFT_DETECTED" }, { status: 409 });
      }
      campaignState.send_intent_recorded = true;
      campaignState.provider_send_state = "send_intent_recorded";
      stageHistory.push({
        status: "sending",
        stage: "send_intent_recorded",
        providerCampaignId: body.p_provider_campaign_id,
        snapshotListId: body.p_snapshot_list_id,
        fencingToken: body.p_fencing_token
      });
      trace.push({ op: "sql_commit_send_intent", providerCampaignId: body.p_provider_campaign_id, fencing_token: body.p_fencing_token });
      return Response.json({
        committed: true,
        campaign_id: VALID_CAMPAIGN_ID,
        provider_campaign_id: body.p_provider_campaign_id,
        fencing_token: body.p_fencing_token,
        provider_send_state: "send_intent_recorded",
        send_intent_recorded: true
      });
    }

    if (url.endsWith("/rest/v1/rpc/communications_record_campaign_dispatch_stage")) {
      const now = Date.now();
      if (body.p_fencing_token !== campaignState.fencing_token) {
        return Response.json({ code: "40001", message: "STALE_DISPATCH_FENCE" }, { status: 409 });
      }
      if (
        body.p_status === "sending" &&
        (campaignState.status !== "sending" || !campaignState.lease_active || campaignState.lease_expires_at <= now)
      ) {
        return Response.json({ code: "40001", message: "STALE_DISPATCH_FENCE" }, { status: 409 });
      }
      stageHistory.push({
        status: body.p_status,
        stage: body.p_provider_send_state,
        providerCampaignId: body.p_provider_campaign_id,
        snapshotListId: body.p_snapshot_list_id,
        fencingToken: body.p_fencing_token
      });
      if (body.p_provider_send_state === "provider_created" && createStageRemainingFailures > 0) {
        createStageRemainingFailures -= 1;
        return Response.json({ message: "db provider_created transient error" }, { status: 500 });
      }
      if (body.p_status === "sent" && finalStageRemainingFailures > 0) {
        finalStageRemainingFailures -= 1;
        return Response.json({ message: "db ledger transient error" }, { status: 500 });
      }
      if (campaignState.status !== "sent") {
        campaignState.status = body.p_status;
        if (body.p_provider_campaign_id) campaignState.provider_campaign_id = body.p_provider_campaign_id;
        if (body.p_snapshot_list_id) campaignState.snapshot_list_id = body.p_snapshot_list_id;
        campaignState.provider_send_state = body.p_provider_send_state;
        if (
          body.p_status === "sent" ||
          body.p_status === "failed" ||
          ["send_outcome_uncertain", "aborted_consent_drift", "manual_reconciliation_required", "send_failed", "failed"].includes(body.p_provider_send_state)
        ) {
          campaignState.lease_active = false;
        }
      }
      if (!pausedOnce && body.p_provider_send_state === "provider_created" && typeof pauseAfterProviderCreated === "function") {
        pausedOnce = true;
        await pauseAfterProviderCreated({ campaignState });
      }
      return Response.json({ ok: true, status: campaignState.status, fencing_token: campaignState.fencing_token });
    }

    const removeMatch = url.match(/^https:\/\/api\.brevo\.com\/v3\/contacts\/lists\/([^/]+)\/contacts\/remove$/);
    if (removeMatch) {
      const set = brevoLists.get(removeMatch[1]) || new Set();
      for (const e of body.emails || []) set.delete(String(e).toLowerCase());
      brevoLists.set(removeMatch[1], set);
      trace.push({ op: "brevo_remove_base", listId: removeMatch[1], emails: body.emails });
      return Response.json({ contacts: { success: body.emails || [] } }, { status: 201 });
    }

    if (url === "https://api.brevo.com/v3/contacts") {
      trace.push({ op: "brevo_upsert_contact", email: body.email });
      return Response.json({ id: 501 }, { status: 201 });
    }

    if (url === "https://api.brevo.com/v3/contacts/lists") {
      const id = String(++nextListId);
      brevoLists.set(id, new Set());
      trace.push({ op: "brevo_create_snapshot_list", listId: id, folderId: body.folderId, name: body.name });
      return Response.json({ id: Number(id) }, { status: 201 });
    }

    const addMatch = url.match(/^https:\/\/api\.brevo\.com\/v3\/contacts\/lists\/([^/]+)\/contacts\/add$/);
    if (addMatch) {
      const set = brevoLists.get(addMatch[1]) || new Set();
      for (const e of body.emails || []) set.add(String(e).toLowerCase());
      if (tamperSnapshotListWithEmail) set.add(String(tamperSnapshotListWithEmail).toLowerCase());
      brevoLists.set(addMatch[1], set);
      trace.push({ op: "brevo_add_snapshot", listId: addMatch[1], emails: body.emails });
      return Response.json({ contacts: { success: body.emails || [] } }, { status: 201 });
    }

    const listContactsMatch = url.match(/^https:\/\/api\.brevo\.com\/v3\/contacts\/lists\/([^/]+)\/contacts/);
    if (listContactsMatch) {
      const contacts = Array.from(brevoLists.get(listContactsMatch[1]) || []).map((email) => ({ email }));
      trace.push({ op: "brevo_verify_snapshot", listId: listContactsMatch[1], count: contacts.length });
      return Response.json({ contacts, count: contacts.length });
    }

    if (url === "https://api.brevo.com/v3/emailCampaigns") {
      if (failCreateMode === "throw") {
        trace.push({ op: "brevo_create_campaign_transport_error" });
        throw new TypeError("Brevo network timeout during create");
      }
      if (failCreateMode === "500") {
        trace.push({ op: "brevo_create_campaign_500" });
        return Response.json({ message: "upstream timeout" }, { status: 503 });
      }
      if (failCreateMode === "missing_id") {
        trace.push({ op: "brevo_create_campaign_missing_id" });
        return Response.json({ ok: true }, { status: 201 });
      }
      const id = String(++nextCampaignId);
      brevoCampaigns.set(id, { id: Number(id), status: "draft", recipients: body.recipients });
      trace.push({ op: "brevo_create_campaign", id, recipients: body.recipients });
      return Response.json({ id: Number(id) }, { status: 201 });
    }

    const sendNowMatch = url.match(/^https:\/\/api\.brevo\.com\/v3\/emailCampaigns\/([^/]+)\/sendNow$/);
    if (sendNowMatch) {
      if (!sendNowHookedOnce && typeof onBeforeSendNow === "function") {
        sendNowHookedOnce = true;
        await onBeforeSendNow({ campaignState, id: sendNowMatch[1] });
      }
      trace.push({ op: "brevo_send_now", id: sendNowMatch[1] });
      const c = brevoCampaigns.get(sendNowMatch[1]);
      if (sendNowFaultMode && !sendNowFaultUsed) {
        sendNowFaultUsed = true;
        if (brevoAcceptsBeforeFault && c) c.status = "sent";
        if (sendNowFaultMode === "timeout") {
          throw new TypeError("Socket timeout after Brevo sendNow submission");
        }
        return Response.json({ message: "Brevo gateway 503" }, { status: 503 });
      }
      if (sendNowRemainingFailures > 0) {
        sendNowRemainingFailures -= 1;
        return Response.json({ message: "Brevo temporary 503" }, { status: 503 });
      }
      if (c) c.status = "sent";
      return new Response(null, { status: 204 });
    }

    const getCampaignMatch = url.match(/^https:\/\/api\.brevo\.com\/v3\/emailCampaigns\/([^/]+)$/);
    if (getCampaignMatch && init.method === "GET") {
      const c = brevoCampaigns.get(getCampaignMatch[1]);
      trace.push({ op: "brevo_get_campaign", id: getCampaignMatch[1], status: c?.status });
      return Response.json(c || { message: "not found" }, { status: c ? 200 : 404 });
    }

    return new Response("unexpected " + url, { status: 599 });
  }

  return {
    fetchHandler,
    trace,
    stageHistory,
    brevoLists,
    brevoCampaigns,
    getCampaignState: () => campaignState,
    expireLease: () => {
      campaignState.lease_expires_at = Date.now() - 1000;
    }
  };
}

test("providerHealth exposes Brevo snapshotFolderConfigured and Resend readiness over Bearer auth", async () => {
  await withCommunicationsEnv(
    {
      ...BASE_BREVO_ENV,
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
      assert.equal(res.json.providers.brevo.snapshotFolderConfigured, true);
      assert.equal(res.json.providers.brevo.campaignSendConfigured, true);
      assert.equal(res.json.providers.resend.configured, true);
      assert.equal(res.json.providers.cloudflareInbound.configured, true);
    }
  )();
});

test("P0-COM-166-01: Brevo targets ONLY isolated verified snapshot list of consented recipients and aborts on mismatch or drift", async () => {
  // Case A: Brevo shared list 7 holds 1 consenting + 1 no-consent + 1 suppressed contact.
  const okBackend = createStatefulMockBackend();
  await withCommunicationsEnv(BASE_BREVO_ENV, okBackend.fetchHandler, async () => {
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
    assert.equal(res.json.deliveryState, "provider-accepted");
    assert.ok(res.json.snapshotListId && res.json.snapshotListId !== "7");

    // R3-01: Shared base Brevo list 7 MUST remain completely untouched (zero /contacts/remove calls)
    assert.equal(okBackend.trace.some((t) => t.op === "brevo_remove_base"), false);
    const baseMembers = okBackend.brevoLists.get("7");
    assert.equal(baseMembers.has("consented@example.org"), true);
    assert.equal(baseMembers.has("noconsent@example.org"), true);
    assert.equal(baseMembers.has("suppressed@example.org"), true);

    // Provider campaign targeted ONLY isolated snapshot list (never list 7), containing ONLY consented@example.org
    const created = okBackend.trace.find((t) => t.op === "brevo_create_campaign");
    assert.deepEqual(created.recipients.listIds, [Number(res.json.snapshotListId)]);
    assert.deepEqual(Array.from(okBackend.brevoLists.get(res.json.snapshotListId)), ["consented@example.org"]);
  })();

  // Case B: Negative — Snapshot verification discovers an unconsented/suppressed address in provider list -> 409 abort, ZERO campaign creates/sends
  const tamperBackend = createStatefulMockBackend({ tamperSnapshotListWithEmail: "suppressed@example.org" });
  await withCommunicationsEnv(BASE_BREVO_ENV, tamperBackend.fetchHandler, async () => {
    const res = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID }
    });
    assert.equal(res.status, 409);
    assert.match(res.json.error, /unexpected or ineligible recipient/i);
    assert.equal(tamperBackend.brevoCampaigns.size, 0);
    assert.equal(tamperBackend.trace.some((t) => t.op === "brevo_send_now"), false);
  })();

  // Case C: Negative — Canonical consent/suppression changes between claim and recipient fetch -> 409 abort, ZERO Brevo calls
  const driftBackend = createStatefulMockBackend({ triggerEligibilityDrift: true });
  await withCommunicationsEnv(BASE_BREVO_ENV, driftBackend.fetchHandler, async () => {
    const res = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID }
    });
    assert.equal(res.status, 409);
    assert.match(res.json.error, /consent or suppression changed/i);
    assert.equal(driftBackend.brevoCampaigns.size, 0);
  })();
});

test("P0-COM-166-02: concurrent dispatch produces single send, replay is no-op, and partial failures recover safely", async () => {
  // Case A: Concurrent requests -> 1 wins, 1 receives 409, strictly 1 Brevo campaign created & sent
  const concBackend = createStatefulMockBackend();
  await withCommunicationsEnv(BASE_BREVO_ENV, concBackend.fetchHandler, async () => {
    const [r1, r2] = await Promise.all([
      invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "batch-key-1" }
      }),
      invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "batch-key-2" }
      })
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 409]);
    assert.equal(concBackend.brevoCampaigns.size, 1);
    assert.equal(concBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);

    // Replay after sent -> 200 idempotentReplay with zero additional Brevo calls
    const beforeLen = concBackend.trace.length;
    const replay = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "batch-key-1" }
    });
    assert.equal(replay.status, 200);
    assert.equal(replay.json.idempotentReplay, true);
    assert.equal(replay.json.providerCampaignId, "9001");
    assert.equal(concBackend.trace.length, beforeLen);
  })();

  // Case B (R4-01/R4-03): Create succeeds, sendNow returns HTTP 503 uncertain failure AFTER send_intent_recorded ->
  // retry when remote remains 'draft' holds at 409 manualReviewRequired with ZERO second sendNow; retry after remote 'sent' reconciles cleanly without resending.
  const sendFailBackend = createStatefulMockBackend({ sendNowFaultMode: "503", brevoAcceptsBeforeFault: false });
  await withCommunicationsEnv(BASE_BREVO_ENV, sendFailBackend.fetchHandler, async () => {
    const first = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "retry-send-1" }
    });
    assert.equal(first.status, 503);
    assert.equal(first.json.reconciliationRequired, true);
    assert.equal(first.json.manualReviewRequired, true);
    assert.equal(first.json.sendIntentRecorded, true);
    assert.equal(first.json.providerCampaignId, "9001");
    assert.equal(sendFailBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);

    // R4-D: Remote still shows 'draft' -> hold manually (409), NEVER re-sendNow
    const draftRetry = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "retry-send-1" }
    });
    assert.equal(draftRetry.status, 409);
    assert.equal(draftRetry.json.manualReviewRequired, true);
    assert.equal(draftRetry.json.sendIntentRecorded, true);
    assert.equal(sendFailBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);

    // Once Brevo async queue transitions remote status to 'sent', read-only retry reconciles cleanly without resending
    sendFailBackend.brevoCampaigns.get("9001").status = "sent";
    const reconciled = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "retry-send-1" }
    });
    assert.equal(reconciled.status, 200, JSON.stringify(reconciled.json));
    assert.equal(reconciled.json.reconciled, true);
    assert.equal(reconciled.json.providerCampaignId, "9001");
    assert.equal(sendFailBackend.brevoCampaigns.size, 1);
    assert.equal(sendFailBackend.trace.filter((t) => t.op === "brevo_create_campaign").length, 1);
    assert.equal(sendFailBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);
  })();

  // Case C: sendNow succeeds, final DB 'sent' write fails -> returns 503 reconciliationRequired (NO false 200!); retry reconciles with ZERO duplicate sendNow
  const finalDbFailBackend = createStatefulMockBackend({ failFinalStageCount: 1 });
  await withCommunicationsEnv(BASE_BREVO_ENV, finalDbFailBackend.fetchHandler, async () => {
    const first = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "retry-db-1" }
    });
    assert.equal(first.status, 503);
    assert.equal(first.json.ok, false);
    assert.equal(first.json.reconciliationRequired, true);
    assert.equal(first.json.providerAccepted, true);
    assert.equal(first.json.providerCampaignId, "9001");

    // While Worker 1's lease is still unexpired, an immediate retry is fenced out cleanly (409)
    const activeLeaseRetry = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "retry-db-1" }
    });
    assert.equal(activeLeaseRetry.status, 409);

    // Once lease expires, retry reconciles 'sent' from Brevo with ZERO duplicate sendNow
    finalDbFailBackend.expireLease();
    const retry = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "retry-db-1" }
    });
    assert.equal(retry.status, 200, JSON.stringify(retry.json));
    assert.equal(retry.json.reconciled, true);
    assert.equal(retry.json.providerCampaignId, "9001");
    assert.equal(finalDbFailBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);
  })();
});

test("P1-COM-166-03: cookie CSRF rejects missing/short/forged credentials while valid cookie+CSRF & same-origin Bearer succeed", async () => {
  const validCsrf = "csrf-token-strong-123456";
  const svixHandler = async (input) => {
    const url = String(input);
    if (url.endsWith("/auth/v1/user")) return Response.json({ id: "user-1" });
    if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) return Response.json({ staff_profile_id: VALID_STAFF_ID });
    if (url.endsWith("/rest/v1/rpc/communications_prepare_reply")) {
      return Response.json({
        message_id: "44444444-4444-4444-8444-444444444444",
        thread_id: VALID_THREAD_ID,
        to_email: "reader@example.org",
        subject: "Re: Inquiry",
        reply_token: "55555555-5555-4555-8555-555555555555"
      });
    }
    if (url === "https://api.resend.com/emails") return Response.json({ id: "re_csrf_ok" }, { status: 200 });
    if (url.endsWith("/rest/v1/rpc/communications_record_send_result")) return Response.json({ ok: true });
    return new Response("unexpected " + url, { status: 599 });
  };

  await withCommunicationsEnv(
    {
      RESEND_API_KEY: "resend-key",
      COM01_RESEND_FROM: "newsroom@healthtimes.co.zw",
      COM01_REPLY_DOMAIN: "reply.healthtimes.co.zw"
    },
    svixHandler,
    async () => {
      const payload = { threadId: VALID_THREAD_ID, bodyText: "Official reply." };
      const baseOrigin = "https://healthtimes-staging.vercel.app";

      // 1. Both CSRF cookie and header missing -> 403
      const bothMissing = await invokeApi({
        url: "/api/communications?action=reply",
        headers: { origin: baseOrigin, cookie: "htp_nr_access=cookie-staff-jwt" },
        body: payload
      });
      assert.equal(bothMissing.status, 403);

      // 2. Cookie present, header missing -> 403
      const headerMissing = await invokeApi({
        url: "/api/communications?action=reply",
        headers: { origin: baseOrigin, cookie: `htp_nr_access=cookie-staff-jwt; htp_nr_csrf=${validCsrf}` },
        body: payload
      });
      assert.equal(headerMissing.status, 403);

      // 3. Header present, cookie CSRF missing -> 403
      const cookieMissing = await invokeApi({
        url: "/api/communications?action=reply",
        headers: { origin: baseOrigin, cookie: "htp_nr_access=cookie-staff-jwt", "x-htp-csrf": validCsrf },
        body: payload
      });
      assert.equal(cookieMissing.status, 403);

      // 4. Short / trivial CSRF -> 403
      const shortCsrf = await invokeApi({
        url: "/api/communications?action=reply",
        headers: { origin: baseOrigin, cookie: "htp_nr_access=cookie-staff-jwt; htp_nr_csrf=abc", "x-htp-csrf": "abc" },
        body: payload
      });
      assert.equal(shortCsrf.status, 403);

      // 5. Cross-origin or insecure http scheme on non-loopback -> 403
      const crossOriginCookie = await invokeApi({
        url: "/api/communications?action=reply",
        headers: {
          origin: "https://evil.example",
          cookie: `htp_nr_access=cookie-staff-jwt; htp_nr_csrf=${validCsrf}`,
          "x-htp-csrf": validCsrf
        },
        body: payload
      });
      assert.equal(crossOriginCookie.status, 403);

      const httpDowngradeCookie = await invokeApi({
        url: "/api/communications?action=reply",
        headers: {
          origin: "http://healthtimes-staging.vercel.app",
          cookie: `htp_nr_access=cookie-staff-jwt; htp_nr_csrf=${validCsrf}`,
          "x-htp-csrf": validCsrf
        },
        body: payload
      });
      assert.equal(httpDowngradeCookie.status, 403);

      // 6. Bearer opt-in missing Origin -> 403
      const noOriginBearer = await invokeApi({
        url: "/api/communications?action=reply",
        headers: { "x-htp-client": "newsroom-bearer-v1", Authorization: "Bearer staff-jwt" },
        body: payload
      });
      assert.equal(noOriginBearer.status, 403);

      // 7. Cookie+CSRF with same-origin HTTPS -> 200
      const validCookieRes = await invokeApi({
        url: "/api/communications?action=reply",
        headers: {
          origin: baseOrigin,
          cookie: `htp_nr_access=cookie-staff-jwt; htp_nr_csrf=${validCsrf}`,
          "x-htp-csrf": validCsrf
        },
        body: payload
      });
      assert.equal(validCookieRes.status, 200);

      // 8. Same-origin Bearer opt-in -> 200
      const validBearerRes = await invokeApi({
        url: "/api/communications?action=reply",
        headers: {
          origin: baseOrigin,
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: payload
      });
      assert.equal(validBearerRes.status, 200);
    }
  )();
});

test("capabilities, newsroomCorrespondence RPC projection, and dispatchCampaign enforce contracts and fail closed", async () => {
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

  const authedCampaignSvc = campaignsMod.createNewsroomCampaignService(
    {
      auth: { getSession: async () => ({ data: { session: { access_token: "staff-jwt" } } }) },
      from: () => {
        throw new Error("not used");
      },
      rpc: async () => ({ data: null, error: null })
    },
    async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.idempotencyKey, "ui-idem-1");
      return Response.json({
        ok: true,
        campaignId: VALID_CAMPAIGN_ID,
        provider: "brevo",
        providerCampaignId: "8888",
        snapshotListId: "801",
        idempotencyKey: "ui-idem-1",
        status: "sent",
        deliveryState: "provider-accepted",
        eligibleCount: 15,
        noConsentCount: 1,
        suppressedCount: 0
      });
    }
  );

  const dispatchRes = await authedCampaignSvc.dispatchCampaign(VALID_CAMPAIGN_ID, "ui-idem-1");
  assert.equal(dispatchRes.providerCampaignId, "8888");
  assert.equal(dispatchRes.deliveryState, "provider-accepted");
  assert.equal(dispatchRes.snapshotListId, "801");

  const corrMod = loadTsModule("apps/mobile/src/services/newsroom-correspondence.ts", {
    "../platform/supabase": {
      getStagingSupabaseClient: () => {
        throw new Error("Unexpected client call");
      }
    }
  });

  const corrSvc = corrMod.createNewsroomCorrespondenceService(
    () => ({
      auth: { getSession: async () => ({ data: { session: { access_token: "staff-jwt" } } }) },
      from: () => {
        throw new Error("listThreads should prefer communications_list_authorized_threads RPC");
      },
      rpc: async (name) => {
        if (name === "communications_list_authorized_threads") {
          return {
            data: [
              {
                id: VALID_THREAD_ID,
                channel_id: VALID_CAMPAIGN_ID,
                queue_key: "tips",
                contact_id: "66666666-6666-4666-8666-666666666666",
                contact_email: "tipster@example.org",
                contact_name: "Clinic Tipster",
                subject: "Clinic Tip",
                status: "open",
                priority: "high",
                created_at: "2026-12-05T00:00:00Z",
                updated_at: "2026-12-05T00:00:00Z"
              }
            ],
            error: null
          };
        }
        return { data: `${name}:ok`, error: null };
      }
    }),
    async () => Response.json({ ok: true, messageId: "777", send: { provider: "resend", providerMessageId: "re_99" } })
  );

  const threads = await corrSvc.listThreads({ queueKey: "tips" });
  assert.equal(threads.length, 1);
  assert.equal(threads[0].contactEmail, "tipster@example.org");
  assert.equal(threads[0].contactName, "Clinic Tipster");
});

test("R3-02: pre-intent drift on draft recovery and post-create drift before send intent abort without sendNow", async () => {
  // Case 1 (pre-intent recovery): Worker crashes BEFORE send_intent_recorded (provider_created + failed via stale verify),
  // then consent is revoked before retry -> retry inspects GET /emailCampaigns/{id}, detects live consent drift before commit_send_intent,
  // records aborted_consent_drift, aborts 409, and fires ZERO sendNow calls.
  let consentRevoked = false;
  const preIntentRecoveryDrift = createStatefulMockBackend({
    shouldTriggerDrift: ({ stageHistory }) =>
      consentRevoked && stageHistory.some((s) => s.stage === "provider_created")
  });
  await withCommunicationsEnv(BASE_BREVO_ENV, preIntentRecoveryDrift.fetchHandler, async () => {
    consentRevoked = true;
    const first = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r302-retry-drift" }
    });
    assert.equal(first.status, 409);
    assert.equal(preIntentRecoveryDrift.getCampaignState().provider_send_state, "aborted_consent_drift");
    assert.equal(preIntentRecoveryDrift.trace.filter((t) => t.op === "brevo_send_now").length, 0);

    // Re-check retry on remaining draft -> still aborted with 0 sendNow
    const retry = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r302-retry-drift" }
    });
    assert.equal(retry.status, 409);
    assert.match(retry.json.error, /consent or suppression changed/i);
    assert.equal(preIntentRecoveryDrift.getCampaignState().provider_send_state, "aborted_consent_drift");
    assert.equal(preIntentRecoveryDrift.trace.filter((t) => t.op === "brevo_send_now").length, 0);
  })();

  // Initial send path: consent revoked right after POST /v3/emailCampaigns (before sendNow) -> aborts 409 with ZERO sendNow calls
  let initialPostCreateRevoked = false;
  const postCreateDrift = createStatefulMockBackend({
    shouldTriggerDrift: ({ stageHistory }) =>
      initialPostCreateRevoked && stageHistory.some((s) => s.stage === "provider_created")
  });
  const baseFetch = postCreateDrift.fetchHandler;
  await withCommunicationsEnv(
    BASE_BREVO_ENV,
    async (input, init) => {
      const res = await baseFetch(input, init);
      if (String(input).endsWith("/rest/v1/rpc/communications_record_campaign_dispatch_stage") && init.body) {
        const parsed = JSON.parse(init.body);
        if (parsed.p_provider_send_state === "provider_created") {
          initialPostCreateRevoked = true;
        }
      }
      return res;
    },
    async () => {
      const res = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r302-post-create-drift" }
      });
      assert.equal(res.status, 409);
      assert.equal(postCreateDrift.getCampaignState().provider_send_state, "aborted_consent_drift");
      assert.equal(postCreateDrift.trace.filter((t) => t.op === "brevo_send_now").length, 0);
    }
  )();
});

test("R3-03: active lease blocks concurrent caller even when provider_campaign_id is set and stale fencing is rejected", async () => {
  // Test B: Worker 1 pauses right after provider_created (active lease + provider_campaign_id set).
  // Concurrent Worker 2 with same OR different idempotencyKey must receive 409 with ZERO Brevo calls.
  let concurrentSameKey;
  let concurrentDiffKey;
  const leaseBackend = createStatefulMockBackend({
    pauseAfterProviderCreated: async () => {
      concurrentSameKey = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r303-worker-1" }
      });
      concurrentDiffKey = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r303-worker-2" }
      });
    }
  });
  await withCommunicationsEnv(BASE_BREVO_ENV, leaseBackend.fetchHandler, async () => {
    const winner = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r303-worker-1" }
    });
    assert.equal(winner.status, 200);
    assert.equal(concurrentSameKey.status, 409);
    assert.equal(concurrentDiffKey.status, 409);
    assert.equal(leaseBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);
    assert.equal(leaseBackend.trace.filter((t) => t.op === "brevo_get_campaign").length, 0);
  })();
});

test("R3-04: uncertain POST /emailCampaigns or failed provider_created write triggers manual_reconciliation_required hold", async () => {
  for (const mode of ["throw", "500", "missing_id"]) {
    const backend = createStatefulMockBackend({ failCreateMode: mode });
    await withCommunicationsEnv(BASE_BREVO_ENV, backend.fetchHandler, async () => {
      const first = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: `r304-${mode}` }
      });
      assert.equal(first.status, 503);
      assert.equal(first.json.manualReviewRequired, true);
      assert.equal(backend.getCampaignState().provider_send_state, "manual_reconciliation_required");
      assert.ok(backend.stageHistory.some((s) => s.stage === "provider_creating"));

      const traceBeforeRetry = backend.trace.length;
      const retry = await invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: `r304-${mode}` }
      });
      assert.equal(retry.status, 409);
      assert.equal(retry.json.manualReviewRequired, true);
      assert.equal(backend.trace.length, traceBeforeRetry);
    })();
  }

  // Case: Brevo create returned 201 { id: 9001 }, but persisting provider_created failed -> hold manual_reconciliation_required
  const dbFailCreateStage = createStatefulMockBackend({ failCreateStageCount: 1 });
  await withCommunicationsEnv(BASE_BREVO_ENV, dbFailCreateStage.fetchHandler, async () => {
    const first = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r304-db-create-fail" }
    });
    assert.equal(first.status, 503);
    assert.equal(first.json.manualReviewRequired, true);
    assert.equal(first.json.providerCampaignId, "9001");
    assert.equal(dbFailCreateStage.getCampaignState().provider_send_state, "manual_reconciliation_required");

    const retry = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r304-db-create-fail" }
    });
    assert.equal(retry.status, 409);
    assert.equal(retry.json.manualReviewRequired, true);
    assert.equal(dbFailCreateStage.brevoCampaigns.size, 1);
  })();
});

test("R3-05: fetchBrevoListEmails paginates completely and fails closed on count, duplicate, or bound errors", async () => {
  const { fetchBrevoListEmails } = handle._internals;

  // 1. Multi-page complete pagination (2 + 2 + 1 = 5)
  await withCommunicationsEnv(
    BASE_BREVO_ENV,
    async (input) => {
      const url = new URL(String(input));
      const offset = Number(url.searchParams.get("offset"));
      if (offset === 0) return Response.json({ contacts: [{ email: "b@example.org" }, { email: "a@example.org" }], count: 5 });
      if (offset === 2) return Response.json({ contacts: [{ email: "d@example.org" }, { email: "c@example.org" }], count: 5 });
      return Response.json({ contacts: [{ email: "e@example.org" }], count: 5 });
    },
    async () => {
      const emails = await fetchBrevoListEmails(801, "k", { pageLimit: 2, maxPages: 5 });
      assert.deepEqual(emails, ["a@example.org", "b@example.org", "c@example.org", "d@example.org", "e@example.org"]);
    }
  )();

  // 2. Empty premature page when collected < count -> 502 fail closed
  await withCommunicationsEnv(
    BASE_BREVO_ENV,
    async (input) => {
      const offset = Number(new URL(String(input)).searchParams.get("offset"));
      if (offset === 0) return Response.json({ contacts: [{ email: "a@example.org" }, { email: "b@example.org" }], count: 4 });
      return Response.json({ contacts: [], count: 4 });
    },
    async () => {
      await assert.rejects(
        () => fetchBrevoListEmails(801, "k", { pageLimit: 2, maxPages: 5 }),
        (err) => err.status === 502 && err.code === "SNAPSHOT_LIST_INCOMPLETE_PAGINATION"
      );
    }
  )();

  // 3. Total exceeds maxPages * pageLimit -> 409 SNAPSHOT_LIST_EXCEEDS_VERIFICATION_BOUND
  await withCommunicationsEnv(
    BASE_BREVO_ENV,
    async () => Response.json({ contacts: [{ email: "a@example.org" }], count: 100 }),
    async () => {
      await assert.rejects(
        () => fetchBrevoListEmails(801, "k", { pageLimit: 2, maxPages: 3 }),
        (err) => err.status === 409 && err.code === "SNAPSHOT_LIST_EXCEEDS_VERIFICATION_BOUND"
      );
    }
  )();

  // 4. Duplicate contact returned across pages -> 409 SNAPSHOT_LIST_DUPLICATE_RECIPIENT
  await withCommunicationsEnv(
    BASE_BREVO_ENV,
    async (input) => {
      const offset = Number(new URL(String(input)).searchParams.get("offset"));
      if (offset === 0) return Response.json({ contacts: [{ email: "a@example.org" }, { email: "b@example.org" }], count: 3 });
      return Response.json({ contacts: [{ email: "a@example.org" }], count: 3 });
    },
    async () => {
      await assert.rejects(
        () => fetchBrevoListEmails(801, "k", { pageLimit: 2, maxPages: 5 }),
        (err) => err.status === 409 && err.code === "SNAPSHOT_LIST_DUPLICATE_RECIPIENT"
      );
    }
  )();

  // 5. Missing count field -> 502 fail closed
  await withCommunicationsEnv(
    BASE_BREVO_ENV,
    async () => Response.json({ contacts: [{ email: "a@example.org" }] }),
    async () => {
      await assert.rejects(
        () => fetchBrevoListEmails(801, "k", { pageLimit: 2, maxPages: 5 }),
        (err) => err.status === 502 && err.code === "SNAPSHOT_LIST_INCOMPLETE_PAGINATION"
      );
    }
  )();
});

test("R4-A..R4-G: durable pre-send intent enforces at-most-once sendNow under barrier race, timeout/5xx, remote draft, and drift", async () => {
  // R4-A (API barrier race): Worker A passes verify + commits send_intent_recorded, stalls at barrier before POST /sendNow.
  // Lease expires, Worker B recovers with same key -> gets reconcile_readonly, enters manual hold (409), 0 sendNow calls.
  // Worker A resumes -> fires 1 sendNow, post-send write fails stale fence -> Worker C reconciles read-only to sent with total 1 sendNow.
  let barrierHit;
  const barrierReached = new Promise((r) => { barrierHit = r; });
  let releaseBarrier;
  const barrierRelease = new Promise((r) => { releaseBarrier = r; });
  const r4aBackend = createStatefulMockBackend({
    onBeforeSendNow: async () => {
      barrierHit();
      await barrierRelease;
    }
  });
  await withCommunicationsEnv(BASE_BREVO_ENV, r4aBackend.fetchHandler, async () => {
    const workerAPromise = invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4a-api-race" }
    });
    await barrierReached;

    assert.equal(r4aBackend.getCampaignState().send_intent_recorded, true);
    assert.equal(r4aBackend.trace.filter((t) => t.op === "brevo_send_now").length, 0);

    r4aBackend.expireLease();
    const workerB = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4a-api-race" }
    });
    assert.equal(workerB.status, 409);
    assert.equal(workerB.json.manualReviewRequired, true);
    assert.equal(workerB.json.sendIntentRecorded, true);
    assert.equal(r4aBackend.trace.filter((t) => t.op === "brevo_send_now").length, 0);

    releaseBarrier();
    const workerA = await workerAPromise;
    assert.equal(workerA.status, 409);
    assert.equal(r4aBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);

    const workerC = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4a-api-race" }
    });
    assert.equal(workerC.status, 200);
    assert.equal(workerC.json.reconciled, true);
    assert.equal(workerC.json.status, "sent");
    assert.equal(r4aBackend.trace.filter((t) => t.op === "brevo_send_now").length, 1);
  })();

  // R4-B: Network timeout AFTER Brevo accepts sendNow -> holds manual_reconciliation_required (503); retry reconciles read-only to 'sent' (total 1 sendNow)
  const timeoutAfterAccept = createStatefulMockBackend({ sendNowFaultMode: "timeout", brevoAcceptsBeforeFault: true });
  await withCommunicationsEnv(BASE_BREVO_ENV, timeoutAfterAccept.fetchHandler, async () => {
    const first = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4b-timeout" }
    });
    assert.equal(first.status, 503);
    assert.equal(first.json.manualReviewRequired, true);
    assert.equal(first.json.sendIntentRecorded, true);
    assert.equal(timeoutAfterAccept.trace.filter((t) => t.op === "brevo_send_now").length, 1);

    const retry = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4b-timeout" }
    });
    assert.equal(retry.status, 200);
    assert.equal(retry.json.reconciled, true);
    assert.equal(retry.json.status, "sent");
    assert.equal(timeoutAfterAccept.trace.filter((t) => t.op === "brevo_send_now").length, 1);
  })();

  // R4-C & R4-D & R4-F: HTTP 503 uncertain when Brevo stays 'draft' -> retries never fire a 2nd sendNow even across repeated same-key calls
  const uncertain503Draft = createStatefulMockBackend({ sendNowFaultMode: "503", brevoAcceptsBeforeFault: false });
  await withCommunicationsEnv(BASE_BREVO_ENV, uncertain503Draft.fetchHandler, async () => {
    const first = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4c-503-uncertain" }
    });
    assert.equal(first.status, 503);
    assert.equal(uncertain503Draft.trace.filter((t) => t.op === "brevo_send_now").length, 1);

    const retry1 = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4c-503-uncertain" }
    });
    const retry2 = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4c-503-uncertain" }
    });
    assert.equal(retry1.status, 409);
    assert.equal(retry2.status, 409);
    assert.equal(retry1.json.manualReviewRequired, true);
    assert.equal(retry2.json.manualReviewRequired, true);
    assert.equal(uncertain503Draft.trace.filter((t) => t.op === "brevo_send_now").length, 1);
  })();

  // R4-G: Consent revoked inside communications_commit_campaign_send_intent fails closed (409) with 0 sendNow
  const commitDriftBackend = createStatefulMockBackend({
    shouldTriggerDrift: ({ inCommitIntent }) => Boolean(inCommitIntent)
  });
  await withCommunicationsEnv(BASE_BREVO_ENV, commitDriftBackend.fetchHandler, async () => {
    const res = await invokeApi({
      url: "/api/communications?action=sendCampaign",
      headers: {
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        Authorization: "Bearer staff-jwt"
      },
      body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4g-commit-drift" }
    });
    assert.equal(res.status, 409);
    assert.equal(commitDriftBackend.getCampaignState().send_intent_recorded, false);
    assert.equal(commitDriftBackend.getCampaignState().provider_send_state, "aborted_consent_drift");
    assert.equal(commitDriftBackend.trace.filter((t) => t.op === "brevo_send_now").length, 0);
  })();

  // R4-F (concurrent same-key race): two concurrent requests with identical idempotencyKey produce strictly 1 winner + 1 sendNow
  const sameKeyRace = createStatefulMockBackend();
  await withCommunicationsEnv(BASE_BREVO_ENV, sameKeyRace.fetchHandler, async () => {
    const [a, b] = await Promise.all([
      invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4f-same-key" }
      }),
      invokeApi({
        url: "/api/communications?action=sendCampaign",
        headers: {
          origin: "https://healthtimes-staging.vercel.app",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: "Bearer staff-jwt"
        },
        body: { campaignId: VALID_CAMPAIGN_ID, idempotencyKey: "r4f-same-key" }
      })
    ]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    assert.equal(sameKeyRace.trace.filter((t) => t.op === "brevo_send_now").length, 1);
  })();
});
