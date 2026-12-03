import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, PSQL, disposableDatabase } from './support/canonical-schema.mjs';

const DB_NAME = 'ht_nr_r2_staff_rbac_lifecycle_test';
const HELD_TITLE_MIGRATION = join(ROOT, 'supabase/migrations/20261102160000_ht_mvp_r3_story_title_authority.sql');
const HELD_RBAC_MIGRATION = join(ROOT, 'supabase/migrations/20261107130000_ht_mvp_g2_rbac_session_boundary_hardening.sql');
const CANDIDATE_MIGRATION = join(ROOT, 'supabase/migrations/candidates/20261202010000_ht_nr_r2_staff_rbac_ceiling_and_lifecycle.sql');
const SQL_TEST_SCRIPT = join(ROOT, 'supabase/tests/ht_nr_r2_staff_rbac_lifecycle.sql');

const TARGET_REGPROCEDURES = [
  'newsroom_create_invitation(text,text,text,text,text,uuid)',
  'newsroom_change_staff_role(uuid,text)',
  'newsroom_revoke_staff(uuid,text)',
  'newsroom_update_staff_status(uuid,text)',
  'newsroom_cancel_invitation(uuid)',
  'newsroom_sync_staff_from_auth()'
];

const db = disposableDatabase(DB_NAME);

function asActor(userId, sessionId, statement, pgRole = 'authenticated') {
  const claims = userId ? JSON.stringify({ sub: userId, session_id: sessionId, role: pgRole }) : '{}';
  return db.sql(`
    begin;
    set local role ${pgRole};
    select set_config('request.jwt.claim.sub', '${userId || ''}', true);
    select set_config('request.jwt.claim.role', '${pgRole}', true);
    select set_config('request.jwt.claims', '${claims.replace(/'/g, "''")}', true);
    ${statement}
    commit;
  `).split('\n').filter((line) => line && !/^(set_config|SET|BEGIN|COMMIT)$/.test(line)).at(-1) ?? '';
}

function expectFailure(fn, pattern, label) {
  const err = db.failure(fn);
  assert.ok(err, `Expected failure for ${label}, but succeeded.`);
  assert.match(err, pattern, `Unexpected error for ${label}: ${err}`);
}

function snapshotDigests() {
  const arr = TARGET_REGPROCEDURES.map((s) => `'${s}'`).join(', ');
  const out = db.sql(`
    SELECT p.oid::regprocedure::text || ':::' || encode(pg_catalog.sha256(convert_to(pg_get_functiondef(p.oid), 'UTF8')), 'hex')
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.oid::regprocedure::text = ANY(ARRAY[${arr}])
    ORDER BY 1;
  `);
  return Object.fromEntries(out.split('\n').filter(Boolean).map((line) => line.split(':::')));
}

function snapshotAcls() {
  const arr = TARGET_REGPROCEDURES.map((s) => `'${s}'`).join(', ');
  const out = db.sql(`
    SELECT p.oid::regprocedure::text || ':::' ||
      has_function_privilege('anon', p.oid, 'EXECUTE')::text || ':' ||
      has_function_privilege('authenticated', p.oid, 'EXECUTE')::text || ':' ||
      has_function_privilege('service_role', p.oid, 'EXECUTE')::text
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.oid::regprocedure::text = ANY(ARRAY[${arr}])
    ORDER BY 1;
  `);
  return Object.fromEntries(out.split('\n').filter(Boolean).map((line) => line.split(':::')));
}

function captureRollbackSql(aclsBySig) {
  const arr = TARGET_REGPROCEDURES.map((s) => `'${s}'`).join(', ');
  const defs = db.sql(`
    SELECT pg_get_functiondef(p.oid) || E';\\n'
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.oid::regprocedure::text = ANY(ARRAY[${arr}])
    ORDER BY p.oid::regprocedure::text;
  `);
  const acls = TARGET_REGPROCEDURES.map((sig) => {
    const [anonExec, authExec, serviceExec] = (aclsBySig[sig] || 'false:false:false').split(':');
    const lines = [`REVOKE ALL ON FUNCTION public.${sig} FROM PUBLIC, anon, authenticated, service_role;`];
    if (anonExec === 'true') lines.push(`GRANT EXECUTE ON FUNCTION public.${sig} TO anon;`);
    if (authExec === 'true') lines.push(`GRANT EXECUTE ON FUNCTION public.${sig} TO authenticated;`);
    if (serviceExec === 'true') lines.push(`GRANT EXECUTE ON FUNCTION public.${sig} TO service_role;`);
    return lines.join('\n');
  }).join('\n');
  return `${defs}\n${acls}`;
}

const ACTORS = {
  owner: { uid: 'a1000000-0000-4000-8000-000000000001', sid: 'a2000000-0000-4000-8000-000000000001', sess: 'sess-owner-1' },
  eic: { uid: 'a1000000-0000-4000-8000-000000000002', sid: 'a2000000-0000-4000-8000-000000000002', sess: 'sess-eic-1' },
  me: { uid: 'a1000000-0000-4000-8000-000000000003', sid: 'a2000000-0000-4000-8000-000000000003', sess: 'sess-me-1' },
  rep1: { uid: 'a1000000-0000-4000-8000-000000000004', sid: 'a2000000-0000-4000-8000-000000000004', sess: 'sess-rep1-1' },
  rep2: { uid: 'a1000000-0000-4000-8000-000000000005', sid: 'a2000000-0000-4000-8000-000000000005', sess: 'sess-rep2-1' },
  commercial: { uid: 'a1000000-0000-4000-8000-000000000006', sid: 'a2000000-0000-4000-8000-000000000006', sess: 'sess-comm-1' },
  finance: { uid: 'a1000000-0000-4000-8000-000000000007', sid: 'a2000000-0000-4000-8000-000000000007', sess: 'sess-fin-1' },
  suspended: { uid: 'a1000000-0000-4000-8000-000000000008', sid: 'a2000000-0000-4000-8000-000000000008', sess: 'sess-susp-active', oldRevokedSess: 'sess-susp-revoked' },
  revoked: { uid: 'a1000000-0000-4000-8000-000000000009', sid: 'a2000000-0000-4000-8000-000000000009', sess: 'sess-rev-1' },
  revokedRep: { uid: 'a1000000-0000-4000-8000-000000000012', sid: 'a2000000-0000-4000-8000-000000000012', sess: 'sess-revrep-1' },
  revokedOrphanSid: 'a2000000-0000-4000-8000-000000000013',
  deactivated: { uid: 'a1000000-0000-4000-8000-000000000010', sid: 'a2000000-0000-4000-8000-000000000010', sess: 'sess-deact-1' },
  expiredSessRep: { uid: 'a1000000-0000-4000-8000-000000000011', sid: 'a2000000-0000-4000-8000-000000000011', sess: 'sess-expired-1' },
  reader: { uid: 'a1000000-0000-4000-8000-000000000099', sess: 'sess-reader-1' }
};

const WP_AUTHORS = {
  healthTimesco: '00000000-0000-4000-8000-000000000001',
  michael: '00000000-0000-4000-8000-000000000002',
  kuda: '00000000-0000-4000-8000-000000000003'
};

test('newsroom staff RBAC ceiling, lifecycle hardening, and rollback certification on disposable Postgres', async (t) => {
  db.createCanonical();
  db.applyFile(HELD_TITLE_MIGRATION);
  db.applyFile(HELD_RBAC_MIGRATION);

  const serverVersion = db.sql('SHOW server_version;');
  assert.ok(serverVersion.length > 0, 'Expected PostgreSQL version string');

  const preDigests = snapshotDigests();
  const preAcls = snapshotAcls();
  assert.equal(Object.keys(preDigests).length, 6, 'All 6 target functions must exist prior to candidate');
  const rollbackSql = captureRollbackSql(preAcls);

  db.applyFile(CANDIDATE_MIGRATION);

  // Seed isolated staff roster, sessions, and canonical WordPress authors
  db.sql(`
    INSERT INTO auth.users (id, email, email_confirmed_at) VALUES
      ('${ACTORS.owner.uid}', 'owner@healthtimes.test', now()),
      ('${ACTORS.eic.uid}', 'eic@healthtimes.test', now()),
      ('${ACTORS.me.uid}', 'me@healthtimes.test', now()),
      ('${ACTORS.rep1.uid}', 'rep1@healthtimes.test', now()),
      ('${ACTORS.rep2.uid}', 'rep2@healthtimes.test', now()),
      ('${ACTORS.commercial.uid}', 'commercial@healthtimes.test', now()),
      ('${ACTORS.finance.uid}', 'finance@healthtimes.test', now()),
      ('${ACTORS.suspended.uid}', 'suspended@healthtimes.test', now()),
      ('${ACTORS.revoked.uid}', 'revoked-historic@healthtimes.test', now()),
      ('${ACTORS.revokedRep.uid}', 'revoked-rep@healthtimes.test', now()),
      ('${ACTORS.deactivated.uid}', 'deactivated@healthtimes.test', now()),
      ('${ACTORS.expiredSessRep.uid}', 'expired-sess@healthtimes.test', now()),
      ('${ACTORS.reader.uid}', 'reader@healthtimes.test', now());

    SELECT set_config('app.newsroom_rpc', '1', false);
    INSERT INTO public.staff_profiles (id, auth_user_id, email, display_name, status, revoked_at, role_id) VALUES
      ('${ACTORS.owner.sid}', '${ACTORS.owner.uid}', 'owner@healthtimes.test', 'Owner', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Publisher / Owner')),
      ('${ACTORS.eic.sid}', '${ACTORS.eic.uid}', 'eic@healthtimes.test', 'EIC', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Editor-in-Chief')),
      ('${ACTORS.me.sid}', '${ACTORS.me.uid}', 'me@healthtimes.test', 'ME', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Managing Editor')),
      ('${ACTORS.rep1.sid}', '${ACTORS.rep1.uid}', 'rep1@healthtimes.test', 'Rep One', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Reporter / Journalist')),
      ('${ACTORS.rep2.sid}', '${ACTORS.rep2.uid}', 'rep2@healthtimes.test', 'Rep Two', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Reporter / Journalist')),
      ('${ACTORS.commercial.sid}', '${ACTORS.commercial.uid}', 'commercial@healthtimes.test', 'Commercial', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Commercial Manager')),
      ('${ACTORS.finance.sid}', '${ACTORS.finance.uid}', 'finance@healthtimes.test', 'Finance', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Finance Manager')),
      ('${ACTORS.suspended.sid}', '${ACTORS.suspended.uid}', 'suspended@healthtimes.test', 'Suspended', 'suspended', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Reporter / Journalist')),
      ('${ACTORS.revoked.sid}', '${ACTORS.revoked.uid}', 'revoked-historic@healthtimes.test', 'Revoked Historic', 'revoked', now() - interval '45 days', (SELECT id FROM public.newsroom_roles WHERE name = 'Publisher / Owner')),
      ('${ACTORS.revokedRep.sid}', '${ACTORS.revokedRep.uid}', 'revoked-rep@healthtimes.test', 'Revoked Reporter', 'revoked', now() - interval '45 days', (SELECT id FROM public.newsroom_roles WHERE name = 'Reporter / Journalist')),
      ('${ACTORS.revokedOrphanSid}', null, 'revoked-orphan@healthtimes.test', 'Revoked Historical Fixture', 'revoked', now() - interval '90 days', (SELECT id FROM public.newsroom_roles WHERE name = 'Reporter / Journalist')),
      ('${ACTORS.deactivated.sid}', '${ACTORS.deactivated.uid}', 'deactivated@healthtimes.test', 'Deactivated', 'deactivated', now() - interval '15 days', (SELECT id FROM public.newsroom_roles WHERE name = 'Managing Editor')),
      ('${ACTORS.expiredSessRep.sid}', '${ACTORS.expiredSessRep.uid}', 'expired-sess@healthtimes.test', 'Expired Sess', 'active', null, (SELECT id FROM public.newsroom_roles WHERE name = 'Editor-in-Chief'));

    INSERT INTO public.newsroom_sessions (auth_user_id, staff_profile_id, provider_session_id, revoked_at) VALUES
      ('${ACTORS.owner.uid}', '${ACTORS.owner.sid}', '${ACTORS.owner.sess}', null),
      ('${ACTORS.eic.uid}', '${ACTORS.eic.sid}', '${ACTORS.eic.sess}', null),
      ('${ACTORS.me.uid}', '${ACTORS.me.sid}', '${ACTORS.me.sess}', null),
      ('${ACTORS.rep1.uid}', '${ACTORS.rep1.sid}', '${ACTORS.rep1.sess}', null),
      ('${ACTORS.rep2.uid}', '${ACTORS.rep2.sid}', '${ACTORS.rep2.sess}', null),
      ('${ACTORS.commercial.uid}', '${ACTORS.commercial.sid}', '${ACTORS.commercial.sess}', null),
      ('${ACTORS.finance.uid}', '${ACTORS.finance.sid}', '${ACTORS.finance.sess}', null),
      ('${ACTORS.suspended.uid}', '${ACTORS.suspended.sid}', '${ACTORS.suspended.sess}', null),
      ('${ACTORS.suspended.uid}', '${ACTORS.suspended.sid}', '${ACTORS.suspended.oldRevokedSess}', now() - interval '2 days'),
      ('${ACTORS.revoked.uid}', '${ACTORS.revoked.sid}', '${ACTORS.revoked.sess}', null),
      ('${ACTORS.expiredSessRep.uid}', '${ACTORS.expiredSessRep.sid}', '${ACTORS.expiredSessRep.sess}', now() - interval '1 hour');

    INSERT INTO public.authors (id, display_name, slug, wordpress_source_id) VALUES
      ('${WP_AUTHORS.healthTimesco}', 'healthTimesco', 'healthtimesco', '1'),
      ('${WP_AUTHORS.michael}', 'Michael Gwarisa', 'michael-gwarisa', '2'),
      ('${WP_AUTHORS.kuda}', 'Kudakwashe Pembere', 'kudakwashe-pembere', '3');

    INSERT INTO public.stories (id, slug, title, status, workflow_status, author_id, owner_staff_id) VALUES
      ('b4000000-0000-4000-8000-000000000002', 'historic-wp-2', 'Historic Michael Story', 'publish', 'Published', '${WP_AUTHORS.michael}', '${ACTORS.rep2.sid}'),
      ('b4000000-0000-4000-8000-000000000003', 'historic-wp-3', 'Historic Kuda Story', 'publish', 'Published', '${WP_AUTHORS.kuda}', '${ACTORS.rep1.sid}');
  `);

  await t.test('P0-04 triggers, SECURITY DEFINER, search_path, and restrictive EXECUTE ACLs are enforced', () => {
    const postAcls = snapshotAcls();
    for (const sig of [
      'newsroom_create_invitation(text,text,text,text,text,uuid)',
      'newsroom_change_staff_role(uuid,text)',
      'newsroom_revoke_staff(uuid,text)',
      'newsroom_update_staff_status(uuid,text)',
      'newsroom_cancel_invitation(uuid)'
    ]) {
      assert.equal(postAcls[sig].startsWith('false:true:'), true, `${sig} must deny anon and allow authenticated`);
    }
    assert.equal(postAcls['newsroom_sync_staff_from_auth()'], 'false:false:false', 'trigger function must deny PUBLIC, anon, authenticated');

    const badDefs = db.sql(`
      SELECT count(*)
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname IN (
          'newsroom_create_invitation', 'newsroom_change_staff_role',
          'newsroom_revoke_staff', 'newsroom_update_staff_status',
          'newsroom_cancel_invitation', 'newsroom_sync_staff_from_auth'
        )
        AND (not p.prosecdef OR p.proconfig IS DISTINCT FROM ARRAY['search_path=public, auth']);
    `);
    assert.equal(badDefs, '0', 'All 6 functions must be SECURITY DEFINER with search_path=public, auth');
  });

  await t.test('Positive & negative direct invitation RBAC matrix', () => {
    // Publisher invites ordinary Reporter -> PASS
    const pubInv = JSON.parse(asActor(ACTORS.owner.uid, ACTORS.owner.sess, `
      SELECT public.newsroom_create_invitation('new-reporter@healthtimes.test', 'New Reporter', 'Reporter / Journalist', 'Health', 'Zimbabwe', null);
    `));
    assert.equal(pubInv.role, 'Reporter / Journalist');

    // EIC invites permitted editorial role -> PASS
    const eicInv = JSON.parse(asActor(ACTORS.eic.uid, ACTORS.eic.sess, `
      SELECT public.newsroom_create_invitation('new-section@healthtimes.test', 'New Section Editor', 'Section Editor', 'Policy', 'Zimbabwe', null);
    `));
    assert.equal(eicInv.role, 'Section Editor');

    // EIC invites Publisher / Finance / Commercial / Managing Editor / EIC -> DENY
    for (const role of ['Publisher / Owner', 'Finance Manager', 'Commercial Manager', 'Managing Editor', 'Editor-in-Chief', 'admin']) {
      expectFailure(
        () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_create_invitation('blocked@healthtimes.test', 'Blocked', '${role}', null, null, null);`),
        /Target role requires separate Publisher authorization/,
        `EIC invite ${role}`
      );
    }

    // Publisher uses generic RPC to create Publisher account (including aliases) -> DENY
    for (const alias of ['Publisher / Owner', 'admin', 'publisher', 'owner']) {
      expectFailure(
        () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_create_invitation('pub2@healthtimes.test', 'Pub2', '${alias}', null, null, null);`),
        /Target role requires separate Publisher authorization/,
        `Publisher generic invite ${alias}`
      );
    }

    // Reporter invokes staff invitation RPC directly -> DENY
    expectFailure(
      () => asActor(ACTORS.rep1.uid, ACTORS.rep1.sess, `SELECT public.newsroom_create_invitation('x@healthtimes.test', 'X', 'Reporter / Journalist', null, null, null);`),
      /staff\.invite capability required/,
      'Reporter invite'
    );

    // Anonymous user invokes staff-management RPCs -> DENY
    expectFailure(
      () => asActor(null, null, `SELECT public.newsroom_create_invitation('x@healthtimes.test', 'X', 'Reporter / Journalist', null, null, null);`, 'anon'),
      /permission denied/,
      'anon invite'
    );
    expectFailure(
      () => asActor(null, null, `SELECT public.newsroom_change_staff_role('${ACTORS.rep1.sid}', 'Section Editor');`, 'anon'),
      /permission denied/,
      'anon change_role'
    );

    // Non-staff Auth user, Revoked actor, and Expired/revoked Newsroom session -> DENY
    expectFailure(
      () => asActor(ACTORS.reader.uid, ACTORS.reader.sess, `SELECT public.newsroom_create_invitation('x@healthtimes.test', 'X', 'Reporter / Journalist', null, null, null);`),
      /Active Newsroom session required/,
      'non-staff invite'
    );
    expectFailure(
      () => asActor(ACTORS.revoked.uid, ACTORS.revoked.sess, `SELECT public.newsroom_create_invitation('x@healthtimes.test', 'X', 'Reporter / Journalist', null, null, null);`),
      /Active Newsroom session required/,
      'revoked actor invite'
    );
    expectFailure(
      () => asActor(ACTORS.expiredSessRep.uid, ACTORS.expiredSessRep.sess, `SELECT public.newsroom_create_invitation('x@healthtimes.test', 'X', 'Reporter / Journalist', null, null, null);`),
      /Active Newsroom session required/,
      'revoked session invite'
    );
  });

  await t.test('Direct role change & self-protection RBAC matrix', () => {
    // EIC changes Rep1 -> Section Editor -> PASS
    asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.rep1.sid}', 'Section Editor');`);
    // Publisher changes Rep1 -> Managing Editor -> PASS, then back to Reporter -> PASS
    asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.rep1.sid}', 'Managing Editor');`);
    asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.rep1.sid}', 'Reporter / Journalist');`);

    // EIC changes protected management role target OR elevates to protected role -> DENY
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.me.sid}', 'Reporter / Journalist');`),
      /Target role requires separate Publisher authorization/,
      'EIC modify ME'
    );
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.owner.sid}', 'Reporter / Journalist');`),
      /Target role requires separate Publisher authorization/,
      'EIC modify Owner'
    );
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.rep1.sid}', 'Finance Manager');`),
      /Target role requires separate Publisher authorization/,
      'EIC promote Finance Manager'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.rep1.sid}', 'Publisher / Owner');`),
      /Target role requires separate Publisher authorization/,
      'Publisher promote Publisher / Owner'
    );

    // Actor changes own privileged role -> DENY
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.eic.sid}', 'Reporter / Journalist');`),
      /Self role changes are not permitted/,
      'EIC self role change'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_change_staff_role('${ACTORS.owner.sid}', 'Editor-in-Chief');`),
      /Self role changes are not permitted/,
      'Owner self role change'
    );
  });

  await t.test('P0-01 staff status transitions, historical revoked protection, and session revocation', () => {
    // Revoked / deactivated historical profiles cannot be reactivated or laundered via suspended
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.revoked.sid}', 'active');`),
      /Target account requires separate Publisher authorization/,
      'EIC denied on Publisher revoked target'
    );
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.revokedRep.sid}', 'active');`),
      /Revoked or deactivated staff accounts cannot be reactivated/,
      'EIC reactivate revoked Reporter'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.revoked.sid}', 'active');`),
      /Revoked or deactivated staff accounts cannot be reactivated/,
      'Owner reactivate revoked Publisher'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.revokedRep.sid}', 'suspended');`),
      /Revoked or deactivated staff accounts cannot be reactivated/,
      'Owner launder revoked -> suspended'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_revoke_staff('${ACTORS.revokedRep.sid}', 'suspended');`),
      /cannot be moved to suspended status/,
      'Owner revoke_staff -> suspended'
    );
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_revoke_staff('${ACTORS.revokedRep.sid}', 'suspended');`),
      /cannot be moved to suspended status/,
      'EIC revoke_staff -> suspended'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.deactivated.sid}', 'active');`),
      /Revoked or deactivated staff accounts cannot be reactivated/,
      'Owner reactivate deactivated'
    );

    // Reporter or Revoked actor cannot modify status; self status fails
    expectFailure(
      () => asActor(ACTORS.rep1.uid, ACTORS.rep1.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.rep2.sid}', 'suspended');`),
      /staff\.manage capability required/,
      'Reporter update status'
    );
    expectFailure(
      () => asActor(ACTORS.revoked.uid, ACTORS.revoked.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.revoked.sid}', 'active');`),
      /Active Newsroom session required/,
      'Revoked actor self update'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.owner.sid}', 'suspended');`),
      /Self status modification is not permitted/,
      'Owner self suspend'
    );

    // Suspended target resumes active (revoked_at NULL), prior active+revoked sessions remain revoked
    asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.rep2.sid}', 'suspended');`);
    const rep2SessionsAfterSuspend = db.sql(`SELECT count(*) FROM public.newsroom_sessions WHERE staff_profile_id = '${ACTORS.rep2.sid}' AND revoked_at IS NULL;`);
    assert.equal(rep2SessionsAfterSuspend, '0', 'Suspension must revoke active sessions');

    asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_update_staff_status('${ACTORS.rep2.sid}', 'active');`);
    const rep2StatusAfterResume = db.sql(`SELECT status || ':' || COALESCE(revoked_at::text, 'null') FROM public.staff_profiles WHERE id = '${ACTORS.rep2.sid}';`);
    assert.equal(rep2StatusAfterResume, 'active:null');
    const rep2SessionsAfterResume = db.sql(`SELECT count(*) FROM public.newsroom_sessions WHERE staff_profile_id = '${ACTORS.rep2.sid}' AND revoked_at IS NULL;`);
    assert.equal(rep2SessionsAfterResume, '0', 'Resuming active must NOT restore revoked sessions');

    // EIC cannot revoke protected management roles
    expectFailure(
      () => asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_revoke_staff('${ACTORS.me.sid}', 'revoked');`),
      /Target account requires separate Publisher authorization/,
      'EIC revoke ME'
    );
  });

  await t.test('P0-02 Auth sync identity binding, duplicate idempotency, conflict denial, and cancel isolation', () => {
    const freshInv = JSON.parse(asActor(ACTORS.owner.uid, ACTORS.owner.sess, `
      SELECT public.newsroom_create_invitation('fresh-joiner@healthtimes.test', 'Fresh Joiner', 'Copy Editor', 'Copy', 'Zimbabwe', null);
    `));
    const freshUid = 'a1000000-0000-4000-8000-000000000201';
    const attackerUid = 'a1000000-0000-4000-8000-000000000202';

    // Step 1: Invite triggers unconfirmed insert -> invited
    db.sql(`
      INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
      VALUES ('${freshUid}', 'fresh-joiner@healthtimes.test', null, '{"newsroom_invitation_id":"${freshInv.id}"}'::jsonb);
    `);
    assert.equal(db.sql(`SELECT status FROM public.newsroom_staff_invitations WHERE id = '${freshInv.id}';`), 'sent');

    // Trying to accept the same invitation with a DIFFERENT Auth UID fails closed
    expectFailure(
      () => db.sql(`
        INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
        VALUES ('${attackerUid}', 'other-email@healthtimes.test', now(), '{"newsroom_invitation_id":"${freshInv.id}"}'::jsonb);
      `),
      /Invitation email does not match Auth identity/,
      'hijack invite with wrong email'
    );

    // Confirm legitimate user -> active & accepted
    db.sql(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = '${freshUid}';`);
    assert.equal(db.sql(`SELECT status FROM public.staff_profiles WHERE auth_user_id = '${freshUid}';`), 'active');
    assert.equal(db.sql(`SELECT status FROM public.newsroom_staff_invitations WHERE id = '${freshInv.id}';`), 'accepted');

    // Duplicate legitimate callback -> IDEMPOTENT (count stays 1, status stays active)
    db.sql(`UPDATE auth.users SET raw_user_meta_data = raw_user_meta_data || '{"dup":1}'::jsonb WHERE id = '${freshUid}';`);
    assert.equal(db.sql(`SELECT count(*) FROM public.staff_profiles WHERE auth_user_id = '${freshUid}';`), '1');

    // Accepted invitation cannot be cancelled & cannot touch active profile
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_cancel_invitation('${freshInv.id}');`),
      /Accepted invitations cannot be cancelled/,
      'cancel accepted invitation'
    );
    assert.equal(db.sql(`SELECT status FROM public.staff_profiles WHERE auth_user_id = '${freshUid}';`), 'active');

    // Generic invite creation refuses existing emails (active, suspended, or revoked)
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_create_invitation('rep1@healthtimes.test', 'Dup', 'Managing Editor', null, null, null);`),
      /Staff profile already exists/,
      'invite existing active staff'
    );
    expectFailure(
      () => asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_create_invitation('revoked-historic@healthtimes.test', 'Rev', 'Reporter / Journalist', null, null, null);`),
      /Staff profile already exists/,
      'invite historical revoked staff'
    );

    // Even if an open invitation pre-existed in DB, Auth sync trigger refuses to overwrite active/revoked staff or elevate role
    const hijackInvId = 'a5000000-0000-4000-8000-000000000888';
    db.sql(`
      INSERT INTO public.newsroom_staff_invitations (id, invited_email, display_name, invited_role_id, invited_by)
      VALUES ('${hijackInvId}', 'revoked-orphan@healthtimes.test', 'Hijack Historic', (SELECT id FROM public.newsroom_roles WHERE name = 'Managing Editor'), '${ACTORS.owner.sid}');
    `);
    expectFailure(
      () => db.sql(`
        INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
        VALUES ('a1000000-0000-4000-8000-000000000888', 'revoked-orphan@healthtimes.test', now(), '{"newsroom_invitation_id":"${hijackInvId}"}'::jsonb);
      `),
      /Existing staff profile conflict/,
      'direct auth sync hijack of revoked historical profile'
    );
    assert.equal(
      db.sql(`SELECT status || ':' || COALESCE(auth_user_id::text, 'null') FROM public.staff_profiles WHERE id = '${ACTORS.revokedOrphanSid}';`),
      'revoked:null'
    );

    // Stale/cancelled invitation reused via Auth trigger fails closed
    const cancelInv = JSON.parse(asActor(ACTORS.eic.uid, ACTORS.eic.sess, `
      SELECT public.newsroom_create_invitation('cancelled-user@healthtimes.test', 'Cancelled User', 'Reporter / Journalist', null, null, null);
    `));
    const cancelUid = 'a1000000-0000-4000-8000-000000000203';
    db.sql(`
      INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
      VALUES ('${cancelUid}', 'cancelled-user@healthtimes.test', null, '{"newsroom_invitation_id":"${cancelInv.id}"}'::jsonb);
    `);
    asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_cancel_invitation('${cancelInv.id}');`);
    assert.equal(db.sql(`SELECT status FROM public.staff_profiles WHERE auth_user_id = '${cancelUid}';`), 'revoked');

    // Repeated cancel on already-cancelled invitation is idempotent and leaves other accounts intact
    asActor(ACTORS.eic.uid, ACTORS.eic.sess, `SELECT public.newsroom_cancel_invitation('${cancelInv.id}');`);

    // Attempting to confirm the cancelled invite fails closed
    expectFailure(
      () => db.sql(`UPDATE auth.users SET email_confirmed_at = now() WHERE id = '${cancelUid}';`),
      /Expired or cancelled invitation cannot activate staff access/,
      'confirm cancelled invitation'
    );
    assert.equal(db.sql(`SELECT status FROM public.staff_profiles WHERE auth_user_id = '${cancelUid}';`), 'revoked');

    // Same-email but different-identity profile is untouched when old unlinked/cancelled invite is handled
    const differentIdentityInvId = 'a5000000-0000-4000-8000-000000000777';
    db.sql(`
      INSERT INTO public.newsroom_staff_invitations (id, invited_email, display_name, invited_role_id, invited_by, status, auth_user_id)
      VALUES ('${differentIdentityInvId}', 'fresh-joiner@healthtimes.test', 'Historical Pending', (SELECT id FROM public.newsroom_roles WHERE name = 'Copy Editor'), '${ACTORS.owner.sid}', 'sent', 'a1000000-0000-4000-8000-000000000999');
    `);
    asActor(ACTORS.owner.uid, ACTORS.owner.sess, `SELECT public.newsroom_cancel_invitation('${differentIdentityInvId}');`);
    assert.equal(
      db.sql(`SELECT status || ':' || auth_user_id FROM public.staff_profiles WHERE auth_user_id = '${freshUid}';`),
      `active:${freshUid}`,
      'Cancelling stale other-UID invitation must not touch active same-email profile'
    );
  });

  await t.test('P1-03 canonical WordPress author binding preserves historical IDs and stories', () => {
    const bound = JSON.parse(asActor(ACTORS.eic.uid, ACTORS.eic.sess, `
      SELECT public.newsroom_bind_staff_public_author('${ACTORS.rep2.sid}', '${WP_AUTHORS.michael}');
    `));
    assert.equal(bound.public_author_id, WP_AUTHORS.michael);
    assert.equal(db.sql(`SELECT count(*) FROM public.authors WHERE wordpress_source_id IN ('1','2','3');`), '3');
    assert.equal(db.sql(`SELECT author_id FROM public.stories WHERE id = 'b4000000-0000-4000-8000-000000000002';`), WP_AUTHORS.michael);

    // Reporter without story.edit_all cannot bind public author
    expectFailure(
      () => asActor(ACTORS.rep1.uid, ACTORS.rep1.sess, `SELECT public.newsroom_bind_staff_public_author('${ACTORS.rep1.sid}', '${WP_AUTHORS.kuda}');`),
      /story\.edit_all capability required/,
      'Reporter bind public author'
    );
  });

  await t.test('Run transactional SQL assertion suite supabase/tests/ht_nr_r2_staff_rbac_lifecycle.sql', () => {
    const out = execFileSync(
      PSQL,
      [`${process.env.HT_DISPOSABLE_PG_BASE_URI ?? 'postgres://postgres:ephemeral-ci-only@127.0.0.1:55432'}/${DB_NAME}`, '-X', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-f', SQL_TEST_SCRIPT],
      { encoding: 'utf8' }
    );
    const lines = out.split('\n').filter((l) => l.includes('|'));
    assert.equal(lines.length, 8, 'Expected 8 transactional SQL assertion steps');
    for (const line of lines) {
      assert.ok(line.includes('|t|'), `Expected passing row, got: ${line}`);
    }
  });

  await t.test('Verified isolated rollback & re-apply restore exact pre-candidate function definitions and ACLs', () => {
    db.sql(rollbackSql);
    assert.deepEqual(snapshotDigests(), preDigests, 'Rollback must restore exact pre-candidate function definitions');
    assert.deepEqual(snapshotAcls(), preAcls, 'Rollback must restore exact pre-candidate ACLs');
    db.applyFile(CANDIDATE_MIGRATION);
    assert.equal(Object.keys(snapshotDigests()).length, 6, 'Re-applying candidate migration must succeed cleanly');
  });
});
