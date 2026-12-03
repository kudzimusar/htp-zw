'use strict';

// No network, real email, or database mutations. Run with:
// node --test tests/harness/ht-newsroom-staff-invitation-r2.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const handle = require('../../api/newsroom.js');

process.env.SUPABASE_URL = 'https://supabase.test';
process.env.SUPABASE_PUBLISHABLE_KEY = 'test-publishable';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
process.env.NEWSROOM_INVITE_REDIRECT_URL = 'https://staging.test/account-access';

let nextIp = 1;
const authorized = {
  status: 'active',
  role: 'Publisher / Owner',
  capabilities: ['staff.invite']
};

async function request({
  origin = 'https://staging.test',
  bearer = true,
  status = 200,
  context = authorized,
  requestedRole = 'Reporter / Journalist',
  providerStatus = 200,
  providerError = { code: 'over_email_send_rate_limit', msg: 'Email rate limit exceeded' }
} = {}) {
  const calls = [];
  const headers = {
    host: 'staging.test',
    'x-forwarded-host': 'staging.test',
    'x-forwarded-proto': 'https',
    'x-forwarded-for': '192.0.2.' + nextIp++,
    origin
  };
  if (bearer) {
    headers.authorization = 'Bearer test.jwt.value';
    headers['x-htp-client'] = 'staff-desk-bearer-v1';
  }
  const req = {
    method: 'POST',
    url: '/api/newsroom',
    headers,
    body: {
      action: 'invite',
      email: 'internal@example.test',
      displayName: 'Internal Tester',
      role: requestedRole
    }
  };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    getHeader(name) { return this.headers[name]; },
    end(text) { this.payload = JSON.parse(text); }
  };
  const previousFetch = global.fetch;
  global.fetch = async (requestUrl, opts = {}) => {
    const parsed = new URL(requestUrl);
    const path = parsed.pathname;
    calls.push({ path, url: parsed, opts });
    if (path === '/auth/v1/user') {
      return new Response(JSON.stringify(status === 200 ? { id: 'user-test' } : { msg: 'JWT invalid' }), {
        status, headers: { 'content-type': 'application/json' }
      });
    }
    if (path === '/rest/v1/rpc/newsroom_register_session') {
      return new Response('null', { status: 200 });
    }
    if (path === '/rest/v1/rpc/newsroom_current_context') {
      return new Response(JSON.stringify(context), { status: 200 });
    }
    if (path === '/rest/v1/rpc/newsroom_create_invitation') {
      return new Response(JSON.stringify({
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'internal@example.test',
        display_name: 'Internal Tester',
        role: 'Reporter / Journalist'
      }), { status: 200 });
    }
    if (path === '/auth/v1/invite') {
      return new Response(JSON.stringify(providerStatus === 200 ? { id: 'provider-test' } : providerError), {
        status: providerStatus, headers: { 'content-type': 'application/json' }
      });
    }
    if (path === '/rest/v1/rpc/newsroom_cancel_invitation') {
      return new Response('null', { status: 200 });
    }
    throw new Error('Unexpected backend call: ' + path);
  };
  try {
    await handle(req, res);
    return { calls, res };
  } finally {
    global.fetch = previousFetch;
  }
}

const count = (calls, path) => calls.filter(c => c.path === path).length;

test('cookie path without CSRF is denied before backend access', async () => {
  const { res, calls } = await request({ bearer: false });
  assert.equal(res.statusCode, 403);
  assert.equal(calls.length, 0);
});

test('cross-origin bearer invitation is blocked before backend access', async () => {
  const { res, calls } = await request({ origin: 'https://other.test' });
  assert.equal(res.statusCode, 403);
  assert.equal(calls.length, 0);
});

test('invalid provider JWT never reaches the invitation RPC', async () => {
  const { res, calls } = await request({ status: 401 });
  assert.equal(res.statusCode, 401);
  assert.equal(count(calls, '/rest/v1/rpc/newsroom_create_invitation'), 0);
});

test('valid login without Publisher/EIC invitation capability is denied', async () => {
  const { res, calls } = await request({
    context: { status: 'active', role: 'Reporter / Journalist', capabilities: [] }
  });
  assert.equal(res.statusCode, 403);
  assert.equal(count(calls, '/rest/v1/rpc/newsroom_create_invitation'), 0);
  assert.equal(count(calls, '/auth/v1/invite'), 0);
});

test('successful invitation requires provider acceptance and an account-access redirect', async () => {
  const { res, calls } = await request();
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.delivery, 'provider_accepted');
  assert.equal(res.payload.delivered, false);
  assert.equal(res.payload.activated, false);
  assert.equal(count(calls, '/rest/v1/rpc/newsroom_create_invitation'), 1);
  assert.equal(count(calls, '/auth/v1/invite'), 1);
  const send = calls.find(c => c.path === '/auth/v1/invite');
  assert.equal(send.url.searchParams.get('redirect_to'), 'https://staging.test/account-access');
  assert.equal(send.opts.headers.Authorization, 'Bearer test-service-role');
});

test('rate-limited provider rejection cancels just-created invitation using audited RPC', async () => {
  const { res, calls } = await request({ providerStatus: 429 });
  assert.equal(res.statusCode, 429);
  assert.equal(count(calls, '/auth/v1/invite'), 1);
  assert.equal(count(calls, '/rest/v1/rpc/newsroom_cancel_invitation'), 1);
});

test('existing Auth identity rejection cancels invitation without user reactivation', async () => {
  const { res, calls } = await request({ providerStatus: 422, providerError: { msg: 'User already registered' } });
  assert.equal(res.statusCode, 422);
  assert.equal(count(calls, '/rest/v1/rpc/newsroom_cancel_invitation'), 1);
});

test('uncertain provider 5xx preserves invitation for manual reconciliation', async () => {
  const { res, calls } = await request({ providerStatus: 503, providerError: { msg: 'Unavailable' } });
  assert.equal(res.statusCode, 503);
  assert.equal(count(calls, '/rest/v1/rpc/newsroom_cancel_invitation'), 0);
});

test('missing approved account-access redirect is a pre-write blocker', async () => {
  const previous = process.env.NEWSROOM_INVITE_REDIRECT_URL;
  delete process.env.NEWSROOM_INVITE_REDIRECT_URL;
  try {
    const { res, calls } = await request();
    assert.equal(res.statusCode, 503);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_create_invitation'), 0);
    assert.equal(count(calls, '/auth/v1/invite'), 0);
  } finally {
    process.env.NEWSROOM_INVITE_REDIRECT_URL = previous;
  }
});


test('Editor-in-Chief cannot invite a Publisher or privileged management roles', async () => {
  for (const requestedRole of ['Publisher / Owner', 'Managing Editor', 'Finance Manager', 'Editor-in-Chief']) {
    const { res, calls } = await request({
      requestedRole,
      context: { status: 'active', role: 'Editor-in-Chief', capabilities: ['staff.invite'] }
    });
    assert.equal(res.statusCode, 403, requestedRole);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_create_invitation'), 0);
    assert.equal(count(calls, '/auth/v1/invite'), 0);
  }
});

test('Editor-in-Chief may invite Reporter but does not confirm delivery', async () => {
  const { res, calls } = await request({
    context: { status: 'active', role: 'Editor-in-Chief', capabilities: ['staff.invite'] }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.delivery, 'provider_accepted');
  assert.equal(res.payload.delivered, false);
  assert.equal(count(calls, '/auth/v1/invite'), 1);
});

test('Publisher may not create another Publisher via generic invitation', async () => {
  const { res, calls } = await request({ requestedRole: 'Publisher / Owner' });
  assert.equal(res.statusCode, 403);
  assert.equal(count(calls, '/auth/v1/invite'), 0);
});

async function rawAction({
  body,
  context = authorized,
  targetRole = 'Reporter / Journalist',
  targetFound = true
}) {
  const calls = [];
  const req = {
    method: 'POST',
    url: '/api/newsroom',
    headers: {
      host: 'staging.test',
      'x-forwarded-host': 'staging.test',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': '192.0.2.' + nextIp++,
      origin: 'https://staging.test',
      cookie: 'htp_nr_access=session.jwt.value; htp_nr_csrf=csrf-token-value',
      'x-htp-csrf': 'csrf-token-value'
    },
    body
  };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    getHeader(name) { return this.headers[name]; },
    end(text) { this.payload = JSON.parse(text); }
  };
  const previousFetch = global.fetch;
  global.fetch = async (requestUrl, opts = {}) => {
    const parsed = new URL(requestUrl);
    const path = parsed.pathname;
    calls.push({ path, url: parsed, opts });
    if (path === '/auth/v1/user') {
      return new Response(JSON.stringify({ id: 'user-test' }), { status: 200 });
    }
    if (path === '/auth/v1/recover') {
      return new Response('{}', { status: 200 });
    }
    if (path === '/rest/v1/rpc/newsroom_current_context') {
      return new Response(JSON.stringify(context), { status: 200 });
    }
    if (path === '/rest/v1/staff_profiles') {
      return new Response(
        JSON.stringify(targetFound ? [{ id: 'staff-target-1', newsroom_roles: { name: targetRole } }] : []),
        { status: 200 }
      );
    }
    if (path === '/rest/v1/rpc/newsroom_change_staff_role') {
      return new Response('null', { status: 200 });
    }
    if (path === '/rest/v1/rpc/newsroom_revoke_staff') {
      return new Response('null', { status: 200 });
    }
    throw new Error('Unexpected backend call: ' + path);
  };
  try {
    await handle(req, res);
    return { calls, res };
  } finally {
    global.fetch = previousFetch;
  }
}

test('recovery action fails closed without trusted HTTPS /account-access redirect and never uses Host fallback', async () => {
  const previous = process.env.NEWSROOM_RECOVERY_REDIRECT_URL;
  delete process.env.NEWSROOM_RECOVERY_REDIRECT_URL;
  try {
    const missing = await rawAction({ body: { action: 'recover', email: 'staff@example.test' } });
    assert.equal(missing.res.statusCode, 503);
    assert.equal(count(missing.calls, '/auth/v1/recover'), 0);

    process.env.NEWSROOM_RECOVERY_REDIRECT_URL = 'https://staging.test/newsroom.html';
    const wrongPath = await rawAction({ body: { action: 'recover', email: 'staff@example.test' } });
    assert.equal(wrongPath.res.statusCode, 503);
    assert.equal(count(wrongPath.calls, '/auth/v1/recover'), 0);

    process.env.NEWSROOM_RECOVERY_REDIRECT_URL = 'https://staging.test/account-access';
    const ok = await rawAction({ body: { action: 'recover', email: 'staff@example.test' } });
    assert.equal(ok.res.statusCode, 200);
    const call = ok.calls.find((c) => c.path === '/auth/v1/recover');
    assert.ok(call);
    assert.equal(call.url.searchParams.get('redirect_to'), 'https://staging.test/account-access');
  } finally {
    if (previous === undefined) delete process.env.NEWSROOM_RECOVERY_REDIRECT_URL;
    else process.env.NEWSROOM_RECOVERY_REDIRECT_URL = previous;
  }
});

test('changeRole blocks Publisher elevation and enforces EIC target-role ceilings', async () => {
  const pubOwnerCtx = { status: 'active', role: 'Publisher / Owner', capabilities: ['staff.manage'] };
  for (const role of ['Publisher / Owner', 'admin', 'publisher']) {
    const { res, calls } = await rawAction({
      context: pubOwnerCtx,
      body: { action: 'changeRole', staffId: 'staff-target-1', role }
    });
    assert.equal(res.statusCode, 403, role);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_change_staff_role'), 0);
  }

  const pubAssignEic = await rawAction({
    context: pubOwnerCtx,
    body: { action: 'changeRole', staffId: 'staff-target-1', role: 'Editor-in-Chief' }
  });
  assert.equal(pubAssignEic.res.statusCode, 200);

  const eicCtx = { status: 'active', role: 'Editor-in-Chief', capabilities: ['staff.manage'] };
  for (const role of ['Managing Editor', 'Finance Manager', 'Editor-in-Chief']) {
    const { res, calls } = await rawAction({
      context: eicCtx,
      body: { action: 'changeRole', staffId: 'staff-target-1', role }
    });
    assert.equal(res.statusCode, 403, role);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_change_staff_role'), 0);
  }

  for (const targetRole of ['Publisher / Owner', 'Managing Editor', 'Finance Manager']) {
    const { res, calls } = await rawAction({
      context: eicCtx,
      targetRole,
      body: { action: 'changeRole', staffId: 'staff-target-1', role: 'Section Editor' }
    });
    assert.equal(res.statusCode, 403, targetRole);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_change_staff_role'), 0);
  }

  const eicAssignSection = await rawAction({
    context: eicCtx,
    targetRole: 'Reporter / Journalist',
    body: { action: 'changeRole', staffId: 'staff-target-1', role: 'Section Editor' }
  });
  assert.equal(eicAssignSection.res.statusCode, 200);
});

test('revokeStaff enforces EIC target-role ceiling while allowing Publisher governance', async () => {
  const eicCtx = { status: 'active', role: 'Editor-in-Chief', capabilities: ['staff.manage', 'staff.revoke'] };
  for (const targetRole of ['Publisher / Owner', 'Managing Editor']) {
    const { res, calls } = await rawAction({
      context: eicCtx,
      targetRole,
      body: { action: 'revokeStaff', staffId: 'staff-target-1', status: 'revoked' }
    });
    assert.equal(res.statusCode, 403, targetRole);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_revoke_staff'), 0);
  }

  const eicReporter = await rawAction({
    context: eicCtx,
    targetRole: 'Reporter / Journalist',
    body: { action: 'revokeStaff', staffId: 'staff-target-1', status: 'suspended' }
  });
  assert.equal(eicReporter.res.statusCode, 200);

  const pubOwnerCtx = { status: 'active', role: 'Publisher / Owner', capabilities: ['staff.manage', 'staff.revoke'] };
  const pubEic = await rawAction({
    context: pubOwnerCtx,
    targetRole: 'Editor-in-Chief',
    body: { action: 'revokeStaff', staffId: 'staff-target-1', status: 'suspended' }
  });
  assert.equal(pubEic.res.statusCode, 200);
});

test('candidate G2 migration enforces SQL RBAC ceilings and staff lifecycle repairs', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const sqlPath = path.resolve(
    __dirname,
    '../../supabase/migrations/candidates/20261202010000_ht_nr_r2_staff_rbac_ceiling_and_lifecycle.sql'
  );
  const sql = fs.readFileSync(sqlPath, 'utf8');
  for (const fn of [
    'public.newsroom_create_invitation',
    'public.newsroom_change_staff_role',
    'public.newsroom_revoke_staff',
    'public.newsroom_update_staff_status',
    'public.newsroom_sync_staff_from_auth',
    'public.newsroom_cancel_invitation'
  ]) {
    assert.ok(sql.includes('create or replace function ' + fn), 'missing ' + fn);
  }
  assert.ok(sql.includes('security definer'));
  assert.ok(sql.includes('set search_path = public, auth'));
  assert.ok(sql.includes('public.newsroom_session_authorized()'));
  assert.ok(sql.includes('Target role requires separate Publisher authorization'));
  assert.ok(sql.includes('Target account requires separate Publisher authorization'));
  assert.ok(sql.includes('Revoked or deactivated staff accounts cannot be reactivated'));
  assert.ok(sql.includes('Only an unrevoked suspended account may resume active status'));
  assert.ok(sql.includes('Existing staff profile conflict'));
  assert.ok(sql.includes('get diagnostics v_cancelled_rows = row_count'));
  assert.ok(sql.includes("lower(sp.status) = 'invited'"));
  assert.ok(sql.includes('for update'));
  assert.ok(sql.includes('revoke execute on function public.newsroom_sync_staff_from_auth() from public, anon, authenticated'));
});

test('spoofed X-Forwarded-Host cannot bypass configured invitation host on bearerInvite', async () => {
  const calls = [];
  const req = {
    method: 'POST',
    url: '/api/newsroom',
    headers: {
      host: 'evil.test',
      'x-forwarded-host': 'evil.test',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': '192.0.2.' + nextIp++,
      origin: 'https://evil.test',
      authorization: 'Bearer test.jwt.value',
      'x-htp-client': 'staff-desk-bearer-v1'
    },
    body: {
      action: 'invite',
      email: 'internal@example.test',
      displayName: 'Internal Tester',
      role: 'Reporter / Journalist'
    }
  };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    getHeader(name) { return this.headers[name]; },
    end(text) { this.payload = JSON.parse(text); }
  };
  const previousFetch = global.fetch;
  global.fetch = async (requestUrl, opts = {}) => {
    const path = new URL(requestUrl).pathname;
    calls.push({ path, opts });
    if (path === '/auth/v1/user') return new Response(JSON.stringify({ id: 'u-1' }), { status: 200 });
    if (path === '/rest/v1/rpc/newsroom_register_session') return new Response('null', { status: 200 });
    if (path === '/rest/v1/rpc/newsroom_current_context') return new Response(JSON.stringify(authorized), { status: 200 });
    throw new Error('Should not reach invitation write/provider: ' + path);
  };
  try {
    await handle(req, res);
    assert.equal(res.statusCode, 403);
    assert.equal(count(calls, '/rest/v1/rpc/newsroom_create_invitation'), 0);
    assert.equal(count(calls, '/auth/v1/invite'), 0);
  } finally {
    global.fetch = previousFetch;
  }
});

test('NEWSROOM_ALLOWED_REDIRECT_HOSTS rejects unallowlisted redirect hosts and permits allowlisted hosts', async () => {
  const prevAllowlist = process.env.NEWSROOM_ALLOWED_REDIRECT_HOSTS;
  process.env.NEWSROOM_ALLOWED_REDIRECT_HOSTS = 'trusted.example';
  try {
    const deniedInvite = await request();
    assert.equal(deniedInvite.res.statusCode, 503);
    assert.equal(count(deniedInvite.calls, '/auth/v1/invite'), 0);

    process.env.NEWSROOM_ALLOWED_REDIRECT_HOSTS = 'staging.test, trusted.example';
    const allowedInvite = await request();
    assert.equal(allowedInvite.res.statusCode, 200);
    assert.equal(allowedInvite.res.payload.delivery, 'provider_accepted');
    assert.equal(allowedInvite.res.payload.delivered, false);
    assert.equal(allowedInvite.res.payload.accepted, false);
    assert.equal(allowedInvite.res.payload.activated, false);
  } finally {
    if (prevAllowlist === undefined) delete process.env.NEWSROOM_ALLOWED_REDIRECT_HOSTS;
    else process.env.NEWSROOM_ALLOWED_REDIRECT_HOSTS = prevAllowlist;
  }
});

test('bearerInvite authenticates via Bearer header even when _vercel_jwt and htp_nr_* cookies are present', async () => {
  const calls = [];
  const req = {
    method: 'POST',
    url: '/api/newsroom',
    headers: {
      host: 'staging.test',
      'x-forwarded-host': 'staging.test',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': '192.0.2.' + nextIp++,
      origin: 'https://staging.test',
      cookie: '_vercel_jwt=vercel-edge-cookie; htp_nr_access=stale-cookie-jwt; htp_nr_csrf=csrf1',
      authorization: 'Bearer fresh.bearer.jwt',
      'x-htp-client': 'staff-desk-bearer-v1'
    },
    body: {
      action: 'invite',
      email: 'reporter@example.test',
      displayName: 'Reporter Name',
      role: 'Reporter / Journalist'
    }
  };
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    getHeader(name) { return this.headers[name]; },
    end(text) { this.payload = JSON.parse(text); }
  };
  const previousFetch = global.fetch;
  global.fetch = async (requestUrl, opts = {}) => {
    const path = new URL(requestUrl).pathname;
    calls.push({ path, opts });
    if (path === '/auth/v1/user') return new Response(JSON.stringify({ id: 'u-1' }), { status: 200 });
    if (path === '/rest/v1/rpc/newsroom_register_session') return new Response('null', { status: 200 });
    if (path === '/rest/v1/rpc/newsroom_current_context') return new Response(JSON.stringify(authorized), { status: 200 });
    if (path === '/rest/v1/rpc/newsroom_create_invitation') {
      return new Response(JSON.stringify({
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'reporter@example.test',
        display_name: 'Reporter Name',
        role: 'Reporter / Journalist'
      }), { status: 200 });
    }
    if (path === '/auth/v1/invite') return new Response(JSON.stringify({ id: 'prov-1' }), { status: 200 });
    throw new Error('Unexpected call: ' + path);
  };
  try {
    await handle(req, res);
    assert.equal(res.statusCode, 200);
    const authUserCall = calls.find((c) => c.path === '/auth/v1/user');
    assert.equal(authUserCall.opts.headers.Authorization, 'Bearer fresh.bearer.jwt');
    assert.equal(res.payload.delivered, false);
    assert.equal(res.payload.accepted, false);
    assert.equal(res.payload.activated, false);
  } finally {
    global.fetch = previousFetch;
  }
});
