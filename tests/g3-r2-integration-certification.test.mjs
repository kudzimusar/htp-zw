import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import {
  hasValidImageMagicBytes,
  verifySingleCloudflareMediaItem
} from '../docs/owner-uat/run-lr03-six-width-uat.mjs';

const require = createRequire(import.meta.url);
const newsroomHandler = require('../api/newsroom.js');

function validJpegPayload(size = 1500) {
  const bytes = new Uint8Array(size);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xe0;
  return bytes;
}

function validPngPayload(size = 1500) {
  const bytes = new Uint8Array(size);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  return bytes;
}

test('Cloudflare media verifier handles Cloudflare HEAD without Content-Length + validates JPEG/PNG magic bytes', async () => {
  const jpegBytes = validJpegPayload(2048);
  const pngBytes = validPngPayload(2048);

  const jpegItem = {
    id: 'test-jpeg',
    slug: 'test-jpeg-story',
    objectPath: 'wordpress/2026/09/test.jpg',
    expectedMimePrefix: 'image/jpeg'
  };
  const pngItem = {
    id: 'test-png',
    slug: 'test-png-story',
    objectPath: 'wordpress/2026/09/test.png',
    expectedMimePrefix: 'image/png'
  };

  assert.equal(hasValidImageMagicBytes(jpegBytes, 'image/jpeg'), true);
  assert.equal(hasValidImageMagicBytes(pngBytes, 'image/png'), true);
  assert.equal(hasValidImageMagicBytes(jpegBytes, 'image/png'), false);

  const jpegRes = await verifySingleCloudflareMediaItem(jpegItem, {
    fetchImpl: async (_url, init) => {
      if (init?.method === 'HEAD') {
        // Cloudflare Pages often omits Content-Length on HEAD responses
        return new Response(null, { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      return new Response(jpegBytes, { status: 200, headers: { 'content-type': 'image/jpeg' } });
    }
  });
  assert.equal(jpegRes.result, 'PASS');
  assert.equal(jpegRes.imageDecoded, true);
  assert.equal(jpegRes.contentLength, 2048);
  assert.equal(jpegRes.methodUsed, 'HEAD+GET-size-fallback+magic-bytes');

  const pngRes = await verifySingleCloudflareMediaItem(pngItem, {
    fetchImpl: async (_url, init) => {
      if (init?.method === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'content-type': 'image/png' } });
      }
      return new Response(pngBytes, { status: 200, headers: { 'content-type': 'image/png' } });
    }
  });
  assert.equal(pngRes.result, 'PASS');
  assert.equal(pngRes.imageDecoded, true);
});

test('Cloudflare media verifier fails closed across all 5 negative media failure modes', async () => {
  const sampleItem = {
    id: 'neg-1',
    slug: 'neg-story',
    objectPath: 'wordpress/2026/09/neg.jpg',
    expectedMimePrefix: 'image/jpeg'
  };

  // 1. Genuine 404
  const notFound = await verifySingleCloudflareMediaItem(sampleItem, {
    fetchImpl: async () => new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } })
  });
  assert.equal(notFound.result, 'FAIL');
  assert.equal(notFound.failureReason, 'http_status_error');
  assert.equal(notFound.imageDecoded, false);

  // 2. Wrong MIME type (HTML fallback page served with 200)
  const wrongMime = await verifySingleCloudflareMediaItem(sampleItem, {
    fetchImpl: async () => new Response('<html>404</html>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })
  });
  assert.equal(wrongMime.result, 'FAIL');
  assert.equal(wrongMime.failureReason, 'wrong_mime_type');
  assert.equal(wrongMime.imageDecoded, false);

  // 3. Zero-length object
  const zeroBytes = await verifySingleCloudflareMediaItem(sampleItem, {
    fetchImpl: async (_url, init) =>
      init?.method === 'HEAD'
        ? new Response(null, { status: 200, headers: { 'content-type': 'image/jpeg' } })
        : new Response(new Uint8Array(0), { status: 200, headers: { 'content-type': 'image/jpeg' } })
  });
  assert.equal(zeroBytes.result, 'FAIL');
  assert.equal(zeroBytes.failureReason, 'zero_length_object');
  assert.equal(zeroBytes.imageDecoded, false);

  // 4. Network failure
  const netErr = await verifySingleCloudflareMediaItem(sampleItem, {
    fetchImpl: async () => {
      throw new TypeError('fetch failed: ECONNREFUSED');
    }
  });
  assert.equal(netErr.result, 'FAIL');
  assert.equal(netErr.failureReason, 'network_error');
  assert.equal(netErr.imageDecoded, false);

  // 5. Corrupted image bytes (image/jpeg header + 2KB ASCII garbage instead of JPEG SOI bytes)
  const garbageBytes = new TextEncoder().encode('CORRUPTED_NOT_A_JPEG_IMAGE_'.repeat(100));
  const corrupted = await verifySingleCloudflareMediaItem(sampleItem, {
    fetchImpl: async (_url, init) =>
      init?.method === 'HEAD'
        ? new Response(null, { status: 200, headers: { 'content-type': 'image/jpeg' } })
        : new Response(garbageBytes, { status: 200, headers: { 'content-type': 'image/jpeg' } })
  });
  assert.equal(corrupted.result, 'FAIL');
  assert.equal(corrupted.failureReason, 'corrupted_image_bytes');
  assert.equal(corrupted.imageDecoded, false);
});

test('api/newsroom.js non-preview negative boundary: CSRF, Origin, unauthenticated, stale/revoked session & safe 500 masking', async (t) => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  const server = http.createServer((req, res) => newsroomHandler(req, res));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Ensure non-preview mode with dummy local-only test env pointing to unrouted mock URL
  delete process.env.EXPO_PUBLIC_HEALTHTIMES_PUBLIC_CLIENT_REVIEW;
  delete process.env.HEALTHTIMES_CLIENT_PREVIEW;
  delete process.env.HEALTHTIMES_PREVIEW_LOCK;
  delete process.env.VERCEL_PROJECT_NAME;
  process.env.SUPABASE_URL = 'https://unit-test-staging.invalid';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_unit_test_dummy';

  t.after(() => {
    server.close();
    globalThis.fetch = originalFetch;
    for (const k of Object.keys(process.env)) {
      if (!(k in originalEnv)) delete process.env[k];
    }
    Object.assign(process.env, originalEnv);
  });

  // 1. Missing CSRF on mutating action
  const missingCsrf = await fetch(`${baseUrl}/api/newsroom`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'createStory', story: { title: 'Test' } })
  });
  assert.equal(missingCsrf.status, 403);
  assert.equal((await missingCsrf.json()).error, 'Request integrity check failed.');

  // 2. Mismatched CSRF token
  const mismatchedCsrf = await fetch(`${baseUrl}/api/newsroom`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: 'htp_nr_csrf=token-expected-123',
      'x-htp-csrf': 'token-attacker-999'
    },
    body: JSON.stringify({ action: 'createStory', story: { title: 'Test' } })
  });
  assert.equal(mismatchedCsrf.status, 403);
  assert.equal((await mismatchedCsrf.json()).error, 'Request integrity check failed.');

  // 3. Cross-origin POST on login rejected by sameOrigin check
  const crossOrigin = await fetch(`${baseUrl}/api/newsroom`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Host: `127.0.0.1:${port}`,
      Origin: 'https://evil.example'
    },
    body: JSON.stringify({ action: 'login', email: 'staff@example.com', password: 'password123456' })
  });
  assert.equal(crossOrigin.status, 403);
  assert.equal((await crossOrigin.json()).error, 'Origin check failed.');

  // 4. Unauthenticated bootstrap GET fails closed 401
  const unauthGet = await fetch(`${baseUrl}/api/newsroom?action=bootstrap`, { method: 'GET' });
  assert.equal(unauthGet.status, 401);
  assert.equal((await unauthGet.json()).error, 'Authentication required.');

  // 5. Stale/revoked session returns 401 and clears cookies (Max-Age=0)
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith(`http://127.0.0.1:${port}`)) return originalFetch(url, init);
    return new Response(JSON.stringify({ message: 'invalid or revoked token' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  const revokedSession = await fetch(`${baseUrl}/api/newsroom?action=bootstrap`, {
    method: 'GET',
    headers: {
      Cookie: 'htp_nr_access=stale-jwt; htp_nr_refresh=stale-refresh; htp_nr_csrf=csrf-1'
    }
  });
  assert.equal(revokedSession.status, 401);
  const revokedJson = await revokedSession.json();
  assert.equal(revokedJson.error, 'Session expired or revoked.');
  const setCookies = revokedSession.headers.getSetCookie();
  assert.ok(setCookies.some((c) => c.startsWith('htp_nr_access=') && c.includes('Max-Age=0')));
  assert.ok(setCookies.some((c) => c.startsWith('htp_nr_refresh=') && c.includes('Max-Age=0')));

  // 6. Internal backend 500 error is masked without leaking SQL/internal details
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.startsWith(`http://127.0.0.1:${port}`)) return originalFetch(url, init);
    if (s.includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: 'auth-u-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ message: 'SECRET_PG_INTERNAL_STACK_TRACE' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  const safe500 = await fetch(`${baseUrl}/api/newsroom?action=bootstrap`, {
    method: 'GET',
    headers: { Cookie: 'htp_nr_access=valid-looking-token' }
  });
  assert.equal(safe500.status, 500);
  const safe500Text = await safe500.text();
  assert.doesNotMatch(safe500Text, /SECRET_PG_INTERNAL_STACK_TRACE/);
  assert.match(safe500Text, /Newsroom backend request failed safely/);

  // 7. Missing staging backend config returns 503 cleanly without leaking env secrets or internal details
  delete process.env.SUPABASE_URL;
  delete process.env.HEALTHTIMES_SUPABASE_URL;
  const unconfigured = await fetch(`${baseUrl}/api/newsroom`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login', email: 'a@b.c', password: 'password123456' })
  });
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).error, 'Newsroom backend request failed safely.');
});
