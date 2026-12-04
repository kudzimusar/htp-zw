import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT, disposableDatabase } from "./support/canonical-schema.mjs";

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
    assert.equal(claimPayload.eligible_count, 1);
    assert.equal(claimPayload.no_consent_count, 1);
    assert.equal(claimPayload.suppressed_count, 1);
    assert.doesNotMatch(raw, /consented@example\.org|noconsent@example\.org|suppressed@example\.org/);

    const errDifferentKey = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_claim_campaign_dispatch('${IDS.campaignId}', 'idem-db-2')::text;`
      )
    );
    assert.match(errDifferentKey, /CAMPAIGN_DISPATCH_IN_PROGRESS/);

    const errServiceRpcFromAuthenticated = db.failure(() =>
      asStaff(
        IDS.newsletterEditorUser,
        "sess-nl-1",
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}')::text;`
      )
    );
    assert.match(errServiceRpcFromAuthenticated, /permission denied/);
  });

  await t.test("service_role recipient fetch returns exact eligible set, rejects post-claim suppression drift, and preserves monotonic sent status", () => {
    const recipients = JSON.parse(
      asService(
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}')::text;`
      )
    );
    assert.deepEqual(recipients.eligible_emails, ["consented@example.org"]);
    assert.deepEqual(recipients.excluded_emails, ["noconsent@example.org", "suppressed@example.org"]);

    // Simulate consent revocation/suppression between claim and send -> ELIGIBILITY_DRIFT_DETECTED
    db.sql(`insert into public.communication_suppressions (email, channel, scope, reason, active) values ('consented@example.org', 'email', 'marketing', 'unsubscribe', true);`);
    const driftErr = db.failure(() =>
      asService(
        `select public.communications_get_campaign_dispatch_recipients('${IDS.campaignId}', '${claimPayload.snapshot_hash}')::text;`
      )
    );
    assert.match(driftErr, /ELIGIBILITY_DRIFT_DETECTED/);

    // Record sent stage + verify replay and monotonic protection against downgrade
    const sentRes = JSON.parse(
      asService(
        `select public.communications_record_campaign_dispatch_stage('${IDS.campaignId}', '9099', 'sent', 'provider_accepted', '801', null)::text;`
      )
    );
    assert.equal(sentRes.status, "sent");

    const downgradeBlocked = JSON.parse(
      asService(
        `select public.communications_record_campaign_dispatch_stage('${IDS.campaignId}', '9999', 'failed', 'failed', '802', 'late')::text;`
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
    assert.equal(replay.provider_campaign_id, "9099");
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
});
