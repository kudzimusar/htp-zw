import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Readable } from "node:stream";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ROOT, disposableDatabase } from "./support/canonical-schema.mjs";

const require = createRequire(import.meta.url);
const commsHandler = require(join(ROOT, "api/communications.js"));

const CANDIDATE_MIGRATION = join(
  ROOT,
  "supabase/migrations/candidates/20261205010000_com01_campaign_dispatch_safety_and_correspondence_rls.sql"
);

const db = disposableDatabase("ht_com01_convergence");

const IDS = {
  newsletterEditorUser: "10000000-0000-4000-8000-000000000011",
  newsletterEditorStaff: "20000000-0000-4000-8000-000000000011",
  reporterUser: "10000000-0000-4000-8000-000000000012",
  reporterStaff: "20000000-0000-4000-8000-000000000012",
  readerUser: "10000000-0000-4000-8000-000000000013",
  subscriberManagerUser: "10000000-0000-4000-8000-000000000014",
  subscriberManagerStaff: "20000000-0000-4000-8000-000000000014",
  segmentId: "30000000-0000-4000-8000-000000000001",
  campaignId: "40000000-0000-4000-8000-000000000001",
  contactConsentId: "50000000-0000-4000-8000-000000000001",
  contactNoConsentId: "50000000-0000-4000-8000-000000000002",
  contactSuppressedId: "50000000-0000-4000-8000-000000000003",
  tipsThreadId: "60000000-0000-4000-8000-000000000001",
  supportThreadId: "60000000-0000-4000-8000-000000000002"
};

function asStaff(userId, sessionId, sqlStatement) {
  const claims = JSON.stringify({ sub: userId, session_id: sessionId, role: "authenticated" });
  return db
    .sql(
      `begin;
set local role authenticated;
set local "request.jwt.claim.sub" = '${userId}';
set local "request.jwt.claims" = '${claims}';
${sqlStatement}
commit;`
    )
    .split("\n")
    .filter((line) => line && !/^(SET|BEGIN|COMMIT|set_config)$/.test(line))
    .at(-1);
}

function asService(sqlStatement) {
  return db
    .sql(
      `begin;
set local role service_role;
${sqlStatement}
commit;`
    )
    .split("\n")
    .filter((line) => line && !/^(SET|BEGIN|COMMIT)$/.test(line))
    .at(-1);
}

test("COM-01 R2 Candidate Migration enforces atomic dispatch claim, consent snapshot integrity, and correspondence RLS on real PostgreSQL", async (t) => {
  db.createCanonical();
  db.applyFile(CANDIDATE_MIGRATION);

  db.sql(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${IDS.newsletterEditorUser}', 'newsletter@example.test', now()),
      ('${IDS.reporterUser}', 'reporter@example.test', now()),
      ('${IDS.readerUser}', 'reader@example.test', now()),
      ('${IDS.subscriberManagerUser}', 'support@example.test', now());

    insert into public.staff_profiles (id, auth_user_id, email, display_name, status, role_id) values
      ('${IDS.newsletterEditorStaff}', '${IDS.newsletterEditorUser}', 'newsletter@example.test', 'Newsletter Ed', 'active', (select id from public.newsroom_roles where name = 'Newsletter Editor')),
      ('${IDS.reporterStaff}', '${IDS.reporterUser}', 'reporter@example.test', 'Editorial Reporter', 'active', (select id from public.newsroom_roles where name = 'Reporter / Journalist')),
      ('${IDS.subscriberManagerStaff}', '${IDS.subscriberManagerUser}', 'support@example.test', 'Support Mgr', 'active', (select id from public.newsroom_roles where name = 'Subscriber Manager'));

    insert into public.newsroom_sessions (auth_user_id, staff_profile_id, provider_session_id, revoked_at) values
      ('${IDS.newsletterEditorUser}', '${IDS.newsletterEditorStaff}', 'sess-nl-1', null),
      ('${IDS.reporterUser}', '${IDS.reporterStaff}', 'sess-rep-1', null),
      ('${IDS.subscriberManagerUser}', '${IDS.subscriberManagerStaff}', 'sess-sup-1', null);

    insert into public.contact_profiles (id, email, display_name, source) values
      ('${IDS.contactConsentId}', 'consented@example.org', 'Consented Reader', 'test'),
      ('${IDS.contactNoConsentId}', 'noconsent@example.org', 'Unconsented Lead', 'test'),
      ('${IDS.contactSuppressedId}', 'suppressed@example.org', 'Suppressed User', 'test');

    insert into public.contact_consents (contact_id, purpose, channel, status, granted_at, source, policy_version) values
      ('${IDS.contactConsentId}', 'NEWSLETTER', 'email', 'granted', now(), 'web', '2026-12-01'),
      ('${IDS.contactSuppressedId}', 'NEWSLETTER', 'email', 'granted', now(), 'web', '2026-12-01'),
      ('${IDS.contactNoConsentId}', 'MARKETING', 'email', 'granted', now(), 'web', '2026-12-01');

    insert into public.communication_suppressions (email, channel, scope, reason, active) values
      ('suppressed@example.org', 'email', 'marketing', 'unsubscribe', true);

    insert into public.contact_segments (id, key, name, provider, provider_segment_id, sync_state) values
      ('${IDS.segmentId}', 'weekly-digest', 'Weekly Digest', 'brevo', '7', 'synced');

    insert into public.contact_segment_members (segment_id, contact_id) values
      ('${IDS.segmentId}', '${IDS.contactConsentId}'),
      ('${IDS.segmentId}', '${IDS.contactNoConsentId}'),
      ('${IDS.segmentId}', '${IDS.contactSuppressedId}');

    insert into public.audience_campaigns (id, name, purpose, channel, segment_id, provider, status, subject, text_content, created_by, approved_by, approved_at) values
      ('${IDS.campaignId}', 'Digest 01', 'NEWSLETTER', 'email', '${IDS.segmentId}', 'brevo', 'approved', 'Health Digest', 'Verified newsletter body text', '${IDS.newsletterEditorStaff}', '${IDS.newsletterEditorStaff}', now());

    insert into public.communication_threads (id, channel_id, queue_key, contact_id, subject, status, priority) values
      ('${IDS.tipsThreadId}', (select id from public.communication_channels where key = 'tips'), 'tips', '${IDS.contactConsentId}', 'Clinic Story Tip', 'open', 'high'),
      ('${IDS.supportThreadId}', (select id from public.communication_channels where key = 'support'), 'support', '${IDS.contactNoConsentId}', 'Subscription Help', 'open', 'normal');
  `);

  let claimPayload;

  await t.test("atomic dispatch claim computes eligible snapshot, transitions to sending, leaks zero emails, and blocks concurrent claim", () => {
    const raw = asStaff(
      IDS.newsletterEditorUser,
      "sess-nl-1",
      `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-1')::text;`
    );
    claimPayload = JSON.parse(raw);
    assert.equal(claimPayload.outcome, "claimed");
    assert.equal(claimPayload.fencing_token, 1);
    assert.ok(claimPayload.attempt_id);
    assert.equal(claimPayload.eligible_count, 1);
    assert.equal(claimPayload.no_consent_count, 1);
    assert.equal(claimPayload.suppressed_count, 1);
    assert.doesNotMatch(raw, /consented@example\.org|noconsent@example\.org|suppressed@example\.org/);

    // Test A: Active lease with provider_campaign_id NULL blocks same AND different idempotency keys
    const errSameKeyActive = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-1')::text;`
      )
    );
    assert.match(errSameKeyActive, /CAMPAIGN_DISPATCH_IN_PROGRESS/);

    const errDifferentKey = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-2')::text;`
      )
    );
    assert.match(errDifferentKey, /CAMPAIGN_DISPATCH_IN_PROGRESS/);

    // Test B: Active lease with provider_campaign_id ALREADY SET still blocks concurrent same/different keys
    asService(
      `select public.communications_record_campaign_dispatch_stage('${IDS.campaignId}', '9091', 'sending', 'provider_created', ${claimPayload.fencing_token}, '800', null)::text;`
    );
    const errSameKeyWithProviderId = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-1')::text;`
      )
    );
    assert.match(errSameKeyWithProviderId, /CAMPAIGN_DISPATCH_IN_PROGRESS/);

    const errServiceRpcFromAuthenticated = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}', ${claimPayload.fencing_token})::text;`
      )
    );
    assert.match(errServiceRpcFromAuthenticated, /permission denied/);
  });

  await t.test("R3-03 Tests C & D: expired lease recovery increments fencing_token, rejects stale fence, and handles consent drift + sent monotonicity", () => {
    const recipients = JSON.parse(
      asService(
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}', ${claimPayload.fencing_token})::text;`
      )
    );
    assert.deepEqual(recipients.eligible_emails, ["consented@example.org"]);
    assert.deepEqual(recipients.excluded_emails, ["noconsent@example.org", "suppressed@example.org"]);

    // Test C: Simulate Worker 1 lease expiring while in sending + provider_campaign_id = '9091'
    db.sql(`
      update public.audience_campaigns
      set metadata = metadata || jsonb_build_object('dispatch_lease_expires_at', (now() - interval '30 seconds')::text)
      where id = '${IDS.campaignId}';
    `);

    const recoveryClaim = JSON.parse(
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-1')::text;`
      )
    );
    assert.equal(recoveryClaim.outcome, "reconcile_existing");
    assert.equal(recoveryClaim.fencing_token, 2);
    assert.equal(recoveryClaim.provider_campaign_id, "9091");

    // Stale Worker 1 holding fencing_token = 1 MUST be rejected by both recipients and stage RPCs
    const staleRecipientsErr = db.failure(() =>
      asService(
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}', ${claimPayload.fencing_token})::text;`
      )
    );
    assert.match(staleRecipientsErr, /STALE_DISPATCH_FENCE/);

    const staleStageErr = db.failure(() =>
      asService(
        `select public.communications_record_campaign_dispatch_stage('${IDS.campaignId}', '9091', 'failed', 'failed', ${claimPayload.fencing_token}, '800', 'stale worker')::text;`
      )
    );
    assert.match(staleStageErr, /STALE_DISPATCH_FENCE/);

    // Recovery Worker 2 still works with fencing_token = 2
    const worker2Recipients = JSON.parse(
      asService(
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}', ${recoveryClaim.fencing_token})::text;`
      )
    );
    assert.deepEqual(worker2Recipients.eligible_emails, ["consented@example.org"]);

    // Simulate consent revocation/suppression between claim and send -> ELIGIBILITY_DRIFT_DETECTED
    db.sql(`insert into public.communication_suppressions (email, channel, scope, reason, active) values ('consented@example.org', 'email', 'marketing', 'unsubscribe', true);`);
    const driftErr = db.failure(() =>
      asService(
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}', ${recoveryClaim.fencing_token})::text;`
      )
    );
    assert.match(driftErr, /ELIGIBILITY_DRIFT_DETECTED/);

    // Record sent stage with active fencing_token = 2 + verify replay and monotonic protection against downgrade
    const sentRes = JSON.parse(
      asService(
        `select public.communications_record_campaign_dispatch_stage('${IDS.campaignId}', '9091', 'sent', 'provider_accepted', ${recoveryClaim.fencing_token}, '801', null)::text;`
      )
    );
    assert.equal(sentRes.status, "sent");

    const downgradeBlocked = JSON.parse(
      asService(
        `select public.communications_record_campaign_dispatch_stage('${IDS.campaignId}', '9999', 'failed', 'failed', ${recoveryClaim.fencing_token}, '802', 'late')::text;`
      )
    );
    assert.equal(downgradeBlocked.monotonic_preserved, true);
    assert.equal(downgradeBlocked.status, "sent");

    const replay = JSON.parse(
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-1')::text;`
      )
    );
    assert.equal(replay.outcome, "already_sent");
    assert.equal(replay.provider_campaign_id, "9091");
  });

  await t.test("R3-04: expired provider_creating lease with NULL provider_campaign_id enters durable manual_reconciliation_required hold", () => {
    const campaignUncertainId = "40000000-0000-4000-8000-000000000099";
    db.sql(`
      delete from public.communication_suppressions where email = 'consented@example.org';
      insert into public.audience_campaigns (id, name, purpose, channel, segment_id, provider, status, subject, text_content, created_by, approved_by, approved_at)
      values ('${campaignUncertainId}', 'Digest Uncertain', 'NEWSLETTER', 'email', '${IDS.segmentId}', 'brevo', 'approved', 'Health Digest 2', 'Body text', '${IDS.newsletterEditorStaff}', '${IDS.newsletterEditorStaff}', now());
    `);

    const c1 = JSON.parse(
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${campaignUncertainId}', 'idem-r304-1')::text;`
      )
    );
    assert.equal(c1.outcome, "claimed");

    asService(
      `select public.communications_record_campaign_dispatch_stage('${campaignUncertainId}', null, 'sending', 'provider_creating', ${c1.fencing_token}, '805', null)::text;`
    );

    // Expire lease before provider_campaign_id was recorded
    db.sql(`
      update public.audience_campaigns
      set metadata = metadata || jsonb_build_object('dispatch_lease_expires_at', (now() - interval '60 seconds')::text)
      where id = '${campaignUncertainId}';
    `);

    const hold = JSON.parse(
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${campaignUncertainId}', 'idem-r304-1')::text;`
      )
    );
    assert.equal(hold.outcome, "manual_reconciliation_required");
    assert.equal(hold.provider_send_state, "manual_reconciliation_required");

    const rowState = JSON.parse(
      db.sql(
        `select jsonb_build_object('status', status, 'send_state', metadata->>'provider_send_state', 'lease_active', (metadata->>'dispatch_lease_active')::boolean)::text from public.audience_campaigns where id = '${campaignUncertainId}';`
      )
        .split("\n")
        .filter((l) => l.startsWith("{"))
        .at(-1)
    );
    assert.equal(rowState.status, "failed");
    assert.equal(rowState.send_state, "manual_reconciliation_required");
    assert.equal(rowState.lease_active, false);
  });

  await t.test("R4-A / R4-G / R4-H: real PostgreSQL + HTTP barrier enforces at-most-once sendNow across expired-lease recovery race, revokes on pre-intent drift, and fences stale tokens", async () => {
    const campaignRaceId = "40000000-0000-4000-8000-00000000014a";
    const campaignDriftId = "40000000-0000-4000-8000-00000000014b";
    db.sql(`
      delete from public.communication_suppressions where email = 'consented@example.org';
      insert into public.audience_campaigns (id, name, purpose, channel, segment_id, provider, status, subject, text_content, created_by, approved_by, approved_at)
      values
        ('${campaignRaceId}', 'R4 Barrier Race Digest', 'NEWSLETTER', 'email', '${IDS.segmentId}', 'brevo', 'approved', 'R4 Race Subject', 'Verified R4 race body', '${IDS.newsletterEditorStaff}', '${IDS.newsletterEditorStaff}', now()),
        ('${campaignDriftId}', 'R4 Intent Drift Digest', 'NEWSLETTER', 'email', '${IDS.segmentId}', 'brevo', 'approved', 'R4 Drift Subject', 'Verified R4 drift body', '${IDS.newsletterEditorStaff}', '${IDS.newsletterEditorStaff}', now());
    `);

    // R4-G & R4-H direct SQL proofs on communications_commit_campaign_send_intent:
    // 1. authenticated role cannot execute service_role-only send-intent commit
    const cDrift = JSON.parse(
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${campaignDriftId}', 'idem-r4g-1')::text;`
      )
    );
    asService(
      `select public.communications_record_campaign_dispatch_stage('${campaignDriftId}', '9501', 'sending', 'provider_created', ${cDrift.fencing_token}, '850', null)::text;`
    );
    const authDeniedIntent = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_commit_campaign_send_intent('${campaignDriftId}', '9501', '${cDrift.snapshot_hash}', '850', ${cDrift.fencing_token})::text;`
      )
    );
    assert.match(authDeniedIntent, /permission denied/);

    // 2. Stale fencing_token denied on commit_campaign_send_intent (40001 STALE_DISPATCH_FENCE)
    const staleIntent = db.failure(() =>
      asService(
        `select public.communications_commit_campaign_send_intent('${campaignDriftId}', '9501', '${cDrift.snapshot_hash}', '850', ${cDrift.fencing_token + 99})::text;`
      )
    );
    assert.match(staleIntent, /STALE_DISPATCH_FENCE/);

    // 3. Revoking consent immediately before commit_campaign_send_intent fails closed (40001 ELIGIBILITY_DRIFT_DETECTED) and keeps send_intent_recorded = false
    db.sql(`insert into public.communication_suppressions (email, channel, scope, reason, active) values ('consented@example.org', 'email', 'marketing', 'unsubscribe', true);`);
    const driftIntentErr = db.failure(() =>
      asService(
        `select public.communications_commit_campaign_send_intent('${campaignDriftId}', '9501', '${cDrift.snapshot_hash}', '850', ${cDrift.fencing_token})::text;`
      )
    );
    assert.match(driftIntentErr, /ELIGIBILITY_DRIFT_DETECTED/);
    const intentFlagAfterDrift = db
      .sql(`select coalesce((metadata->>'send_intent_recorded')::boolean, false)::text from public.audience_campaigns where id = '${campaignDriftId}';`)
      .trim()
      .split("\n")
      .at(-1);
    assert.equal(intentFlagAfterDrift, "false");
    db.sql(`delete from public.communication_suppressions where email = 'consented@example.org';`);

    // Mandatory R4-A Real PostgreSQL + HTTP Barrier Race:
    // Worker A pauses immediately before POST /v3/emailCampaigns/{id}/sendNow AFTER commit_campaign_send_intent.
    const brevoLists = new Map();
    const brevoCampaigns = new Map();
    let sendNowPostCount = 0;
    let nextBrevoList = 880;
    let nextBrevoCampaign = 9800;

    let enteredSendNowBarrier;
    const workerAAtBarrier = new Promise((resolve) => {
      enteredSendNowBarrier = resolve;
    });
    let releaseSendNowBarrier;
    const waitToReleaseSendNow = new Promise((resolve) => {
      releaseSendNowBarrier = resolve;
    });
    let barrierArmed = true;

    async function invokeApiWithPg(body) {
      const req = Readable.from([Buffer.from(JSON.stringify(body))]);
      req.method = "POST";
      req.url = "/api/communications?action=sendCampaign";
      req.headers = {
        host: "healthtimes-staging.vercel.app",
        origin: "https://healthtimes-staging.vercel.app",
        "x-htp-client": "newsroom-bearer-v1",
        authorization: "Bearer staff-pg-jwt",
        "x-forwarded-for": "198.51.100." + Math.floor(Math.random() * 200)
      };
      req.socket = { remoteAddress: "198.51.100.20" };
      const res = {
        statusCode: 200,
        headers: {},
        body: "",
        setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
        getHeader(k) { return this.headers[k.toLowerCase()]; },
        end(chunk) { this.body = chunk == null ? "" : String(chunk); }
      };
      await commsHandler(req, res);
      return { status: res.statusCode, json: res.body ? JSON.parse(res.body) : null };
    }

    const pgBridgeFetch = async (input, init = {}) => {
      const url = String(input);
      const body = init.body ? JSON.parse(init.body) : null;
      if (url.endsWith("/auth/v1/user")) return Response.json({ id: IDS.newsletterEditorUser });
      if (url.endsWith("/rest/v1/rpc/newsroom_current_context")) {
        return Response.json({ staff_profile_id: IDS.newsletterEditorStaff });
      }
      if (url.includes("/rest/v1/rpc/")) {
        const rpcName = url.split("/rest/v1/rpc/")[1];
        const sqlArgList = Object.entries(body || {})
          .map(([k, v]) => {
            if (v === null || v === undefined) return `${k} => null`;
            if (typeof v === "number") return `${k} => ${v}`;
            return `${k} => '${String(v).replace(/'/g, "''")}'`;
          })
          .join(", ");
        const useStaff = rpcName === "communications_claim_campaign_dispatch";
        try {
          const out = useStaff
            ? asStaff(IDS.newsletterEditorUser, "sess-nl-1", `select public.${rpcName}(${sqlArgList})::text;`)
            : asService(`select public.${rpcName}(${sqlArgList})::text;`);
          return Response.json(JSON.parse(out));
        } catch (sqlErr) {
          const msg = String(sqlErr && sqlErr.message ? sqlErr.message : sqlErr);
          const codeMatch = msg.match(/ERROR:\s*(?:([A-Z0-9]{5}):\s*)?([^\n]+)/);
          let errCode = "P0001";
          if (msg.includes("CAMPAIGN_DISPATCH")) errCode = "55P03";
          else if (msg.includes("STALE_DISPATCH_FENCE") || msg.includes("SEND_INTENT_ALREADY_RECORDED") || msg.includes("ELIGIBILITY_DRIFT_DETECTED")) errCode = "40001";
          else if (msg.includes("permission denied")) errCode = "42501";
          return Response.json({ code: errCode, message: codeMatch ? codeMatch[2] : msg }, { status: 409 });
        }
      }
      if (url === "https://api.brevo.com/v3/contacts") return Response.json({ id: 701 }, { status: 201 });
      if (url === "https://api.brevo.com/v3/contacts/lists") {
        const id = String(++nextBrevoList);
        brevoLists.set(id, new Set());
        return Response.json({ id: Number(id) }, { status: 201 });
      }
      const addM = url.match(/^https:\/\/api\.brevo\.com\/v3\/contacts\/lists\/([^/]+)\/contacts\/add$/);
      if (addM) {
        const set = brevoLists.get(addM[1]) || new Set();
        for (const e of body.emails || []) set.add(String(e).toLowerCase());
        brevoLists.set(addM[1], set);
        return Response.json({ ok: true }, { status: 201 });
      }
      const getListM = url.match(/^https:\/\/api\.brevo\.com\/v3\/contacts\/lists\/([^/]+)\/contacts/);
      if (getListM) {
        const contacts = Array.from(brevoLists.get(getListM[1]) || []).map((email) => ({ email }));
        return Response.json({ contacts, count: contacts.length });
      }
      if (url === "https://api.brevo.com/v3/emailCampaigns") {
        const id = String(++nextBrevoCampaign);
        brevoCampaigns.set(id, { id: Number(id), status: "draft", recipients: body.recipients });
        return Response.json({ id: Number(id) }, { status: 201 });
      }
      const sendNowM = url.match(/^https:\/\/api\.brevo\.com\/v3\/emailCampaigns\/([^/]+)\/sendNow$/);
      if (sendNowM) {
        if (barrierArmed) {
          barrierArmed = false;
          enteredSendNowBarrier();
          await waitToReleaseSendNow;
        }
        sendNowPostCount += 1;
        const c = brevoCampaigns.get(sendNowM[1]);
        if (c) c.status = "sent";
        return new Response(null, { status: 204 });
      }
      const getCampM = url.match(/^https:\/\/api\.brevo\.com\/v3\/emailCampaigns\/([^/]+)$/);
      if (getCampM && init.method === "GET") {
        const c = brevoCampaigns.get(getCampM[1]);
        return Response.json(c || { message: "not found" }, { status: c ? 200 : 404 });
      }
      return new Response("unexpected " + url, { status: 599 });
    };

    const envKeys = [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "BREVO_API_KEY",
      "COM01_BREVO_SENDER_EMAIL",
      "COM01_BREVO_SENDER_NAME",
      "COM01_BREVO_SNAPSHOT_FOLDER_ID"
    ];
    const savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));
    const savedFetch = globalThis.fetch;
    Object.assign(process.env, {
      SUPABASE_URL: "https://pg-r4-stub.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_pub",
      SUPABASE_SERVICE_ROLE_KEY: "sb_srv",
      BREVO_API_KEY: "brevo-stub",
      COM01_BREVO_SENDER_EMAIL: "briefings@healthtimes.co.zw",
      COM01_BREVO_SENDER_NAME: "HealthTimes",
      COM01_BREVO_SNAPSHOT_FOLDER_ID: "12"
    });
    globalThis.fetch = pgBridgeFetch;

    try {
      // 1-3. Start Worker A; pause at barrier immediately before POST /sendNow (after send_intent_recorded in Postgres)
      const workerAPromise = invokeApiWithPg({ campaignId: campaignRaceId, idempotencyKey: "r4a-pg-race" });
      await workerAAtBarrier;

      // Verify Postgres already recorded send_intent_recorded = true and audit log entry BEFORE POST /sendNow
      const intentState = JSON.parse(
        db.sql(`select jsonb_build_object('intent', (metadata->>'send_intent_recorded')::boolean, 'send_state', metadata->>'provider_send_state', 'fence', (metadata->>'dispatch_fencing_token')::int)::text from public.audience_campaigns where id = '${campaignRaceId}';`)
          .split("\n")
          .filter((l) => l.startsWith("{"))
          .at(-1)
      );
      assert.equal(intentState.intent, true);
      assert.equal(intentState.send_state, "send_intent_recorded");
      assert.equal(intentState.fence, 1);
      assert.equal(sendNowPostCount, 0);

      // 4. Advance Worker A's lease past expiry in real PostgreSQL
      db.sql(`update public.audience_campaigns set metadata = metadata || jsonb_build_object('dispatch_lease_expires_at', (now() - interval '30 seconds')::text) where id = '${campaignRaceId}';`);

      // 5-6. Start Worker B with same campaignId and idempotencyKey -> MUST NOT sendNow!
      const workerB = await invokeApiWithPg({ campaignId: campaignRaceId, idempotencyKey: "r4a-pg-race" });
      assert.equal(workerB.status, 409);
      assert.equal(workerB.json.manualReviewRequired, true);
      assert.equal(workerB.json.sendIntentRecorded, true);
      assert.equal(sendNowPostCount, 0);

      // 7. Resume Worker A -> Worker A issues its single POST /sendNow, then real Postgres rejects Worker A's stale fence (1 < 2)
      releaseSendNowBarrier();
      const workerA = await workerAPromise;
      assert.equal(workerA.status, 409);
      assert.equal(sendNowPostCount, 1);

      // 8. Subsequent read-only reconciliation Worker C sees Brevo 'sent', updates Postgres cleanly WITHOUT a second sendNow
      const workerC = await invokeApiWithPg({ campaignId: campaignRaceId, idempotencyKey: "r4a-pg-race" });
      assert.equal(workerC.status, 200, JSON.stringify(workerC.json));
      assert.equal(workerC.json.reconciled, true);
      assert.equal(workerC.json.status, "sent");
      assert.equal(sendNowPostCount, 1);
    } finally {
      globalThis.fetch = savedFetch;
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  await t.test("P1 Correspondence RLS stays strict on contact_profiles while authorized queue roles see scoped contact identity", () => {
    // Reporter lacks communications.manage_contacts -> direct SELECT on contact_profiles returns 0 rows
    const directContacts = asStaff(
      IDS.reporterUser,
      "sess-rep-1",
      `select count(*)::text from public.contact_profiles;`
    );
    assert.equal(directContacts, "0");

    // Reporter holds communications.queue.editorial + communications.reply -> sees tips thread + consented@example.org, does NOT see support thread
    const editorialThreads = JSON.parse(
      asStaff(
        IDS.reporterUser,
        "sess-rep-1",
        `select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)::text from public.communications_list_authorized_threads(null, null, 50) t;`
      )
    );
    assert.equal(editorialThreads.length, 1);
    assert.equal(editorialThreads[0].queue_key, "tips");
    assert.equal(editorialThreads[0].contact_email, "consented@example.org");
    assert.equal(editorialThreads[0].contact_name, "Consented Reader");

    // Subscriber Manager sees support thread only (not tips)
    const supportThreads = JSON.parse(
      asStaff(
        IDS.subscriberManagerUser,
        "sess-sup-1",
        `select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)::text from public.communications_list_authorized_threads(null, null, 50) t;`
      )
    );
    assert.equal(supportThreads.length, 1);
    assert.equal(supportThreads[0].queue_key, "support");

    // Non-staff reader denied (42501)
    const readerDenied = db.failure(() =>
      asStaff(
        IDS.readerUser,
        "sess-reader-none",
        `select count(*) from public.communications_list_authorized_threads(null, null, 50);`
      )
    );
    assert.match(readerDenied, /Communications capability required/);
  });

  await t.test("R4-I: candidate ROLLBACK SCRIPT cleanly drops all 5 candidate functions and candidate re-apply restores them", () => {
    const candidateSql = fs.readFileSync(CANDIDATE_MIGRATION, "utf8");
    const rollbackMatch = candidateSql.match(/-- ROLLBACK SCRIPT[^\n]*\n((?:--[^\n]*\n?)+)$/);
    assert.ok(rollbackMatch, "Expected ROLLBACK SCRIPT block at end of candidate migration");
    const rollbackSql = rollbackMatch[1]
      .split("\n")
      .map((line) => line.replace(/^--\s?/, ""))
      .join("\n");

    db.sql(rollbackSql);

    const remainingCount = db
      .sql(
        `select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('communications_claim_campaign_dispatch','communications_get_campaign_dispatch_recipients','communications_commit_campaign_send_intent','communications_record_campaign_dispatch_stage','communications_list_authorized_threads');`
      )
      .trim()
      .split("\n")
      .at(-1);
    assert.equal(remainingCount, "0");

    db.applyFile(CANDIDATE_MIGRATION);
    const restoredCount = db
      .sql(
        `select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('communications_claim_campaign_dispatch','communications_get_campaign_dispatch_recipients','communications_commit_campaign_send_intent','communications_record_campaign_dispatch_stage','communications_list_authorized_threads');`
      )
      .trim()
      .split("\n")
      .at(-1);
    assert.equal(restoredCount, "5");
  });
});
