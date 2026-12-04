import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createRequire } from "node:module";
import worker, {
  parseRawEmail,
  signInboundPayload
} from "../workers/cloudflare-inbound-email/src/index.js";

const require = createRequire(import.meta.url);
const handle = require("../api/communications.js");

const REPLY_TOKEN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SAMPLE_RAW_MIME = [
  "From: Reader Reporter <reader@example.org>",
  `To: reply+${REPLY_TOKEN}@reply.healthtimes.co.zw`,
  "Subject: Follow-up Health Clinic Evidence",
  "Message-ID: <mime-msg-001@example.org>",
  "In-Reply-To: <orig-001@healthtimes.co.zw>",
  "Content-Type: text/plain; charset=utf-8",
  "",
  "Here is the verified clinic schedule for Harare."
].join("\r\n");

async function invokeInboundHandler(url, init) {
  const req = Readable.from([Buffer.from(init.body)]);
  req.method = init.method;
  req.url = "/api/communications?action=inbound";
  req.headers = {
    host: "healthtimes-staging.vercel.app",
    "x-forwarded-for": "198.51.100.55",
    ...Object.fromEntries(
      Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
    )
  };
  req.socket = { remoteAddress: "198.51.100.55" };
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
  return new Response(res.body, {
    status: res.statusCode,
    headers: res.headers
  });
}

test("Cloudflare worker parses RFC-5322 MIME, signs HMAC-SHA256, and ingests into /api/communications?action=inbound", async () => {
  const parsed = parseRawEmail(SAMPLE_RAW_MIME);
  assert.equal(parsed.fromEmail, "reader@example.org");
  assert.equal(parsed.fromName, "Reader Reporter");
  assert.equal(parsed.toEmail, `reply+${REPLY_TOKEN}@reply.healthtimes.co.zw`);
  assert.equal(parsed.subject, "Follow-up Health Clinic Evidence");

  const keys = [
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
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
    COM01_INBOUND_WEBHOOK_SECRET: "shared-inbound-hmac-secret"
  });

  const ingestCalls = [];
  const rejected = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url.startsWith("https://healthtimes-staging.vercel.app/api/communications")) {
      return invokeInboundHandler(url, init);
    }
    if (url.endsWith("/rest/v1/rpc/communications_ingest_inbound")) {
      ingestCalls.push(JSON.parse(init.body));
      return Response.json({ thread_id: "t-1", correlated: true });
    }
    return new Response("unexpected " + url, { status: 599 });
  };

  try {
    const result = await worker.email(
      {
        from: "reader@example.org",
        to: `reply+${REPLY_TOKEN}@reply.healthtimes.co.zw`,
        raw: Buffer.from(SAMPLE_RAW_MIME, "utf8"),
        setReject(reason) {
          rejected.push(reason);
        }
      },
      {
        COM01_INBOUND_WEBHOOK_SECRET: "shared-inbound-hmac-secret",
        HEALTHTIMES_INBOUND_URL:
          "https://healthtimes-staging.vercel.app/api/communications?action=inbound"
      }
    );

    assert.equal(result.ok, true);
    assert.equal(result.status, 200);
    assert.equal(rejected.length, 0);
    assert.equal(ingestCalls.length, 1);
    assert.equal(ingestCalls[0].p_reply_token, REPLY_TOKEN);
    assert.equal(ingestCalls[0].p_from_email, "reader@example.org");
    assert.equal(ingestCalls[0].p_subject, "Follow-up Health Clinic Evidence");

    // Verify tampered signature fails closed with 401
    const rawBody = JSON.stringify({ from: "a@example.org", to: "tips@healthtimes.co.zw", text: "hi" });
    const goodSig = await signInboundPayload("wrong-secret", rawBody);
    const badRes = await invokeInboundHandler(
      "https://healthtimes-staging.vercel.app/api/communications?action=inbound",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-healthtimes-signature": goodSig,
          "x-healthtimes-event-id": "ev-bad"
        },
        body: rawBody
      }
    );
    assert.equal(badRes.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("Cloudflare worker fails closed and rejects mail when webhook secret or target URL is missing", async () => {
  const rejected = [];
  const res = await worker.email(
    {
      from: "reader@example.org",
      to: "tips@healthtimes.co.zw",
      raw: Buffer.from(SAMPLE_RAW_MIME, "utf8"),
      setReject(reason) {
        rejected.push(reason);
      }
    },
    {}
  );
  assert.equal(res.ok, false);
  assert.equal(res.rejected, true);
  assert.equal(rejected.length, 1);
});
