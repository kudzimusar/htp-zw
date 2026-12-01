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
