// HT-MVP-PUBLIC-LAUNCH-01-G5-WEB-FOUNDATION: public web edge contracts.
// Offline: Supabase RPCs are stubbed, the Reader shell is a fixture (plus the real
// exported shell when a local build exists). No network, no secrets.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const publicHandler = require('../api/public.js');
const internals = publicHandler._internals;

const INLINE_SCRIPTS = [
  '(function(){try{var key="ht:theme";}catch(e){}})();',
  'if ("serviceWorker" in navigator) {}',
  'globalThis.__EXPO_ROUTER_HYDRATE__=true;'
];
const FIXTURE_SHELL = '<!DOCTYPE html><html  lang="en"><head><meta charSet="utf-8"/>' +
  '<meta name="description" content="HealthTimes global health journalism."/>' +
  '<title data-rh="true"></title>' +
  '<script>' + INLINE_SCRIPTS[0] + '</script><script>' + INLINE_SCRIPTS[1] + '</script>' +
  '<script type="module">' + INLINE_SCRIPTS[2] + '</script>' +
  '<script src="/_expo/static/js/web/entry-abc.js" defer></script></head>' +
  '<body><div id="root"><p>Loading HealthTimes…</p></div></body></html>';

const STORY_DOC = {
  title: 'Cholera response update — HealthTimes',
  story_title: 'Cholera response update',
  description: 'Ministry confirms new treatment centres.',
  canonical_url: 'https://healthtimes.co.zw/cholera-response-update/',
  access_policy: 'public',
  body_html: '<p>Full public body.</p>',
  source_id: 101,
  source_type: 'post',
  published_at: '2026-10-30T08:00:00Z'
};

function inlineScripts(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]) && !/application\/(ld\+)?json/.test(match[1]))
    .map(match => match[2]);
}

function stubBackend(handlers) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, init });
    const rpc = url.match(/\/rest\/v1\/rpc\/([a-z0-9_]+)$/);
    if (rpc) {
      const args = init.body ? JSON.parse(init.body) : {};
      const handler = handlers[rpc[1]];
      const result = handler ? handler(args) : { status: 404, json: null };
      return new Response(result.json == null ? '' : JSON.stringify(result.json), {
        status: result.status || 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    if (handlers.__other) return handlers.__other(url, init);
    return new Response('unexpected', { status: 599 });
  };
  return { calls, restore() { globalThis.fetch = original; } };
}

async function invoke(url, { method = 'GET', headers = {} } = {}) {
  const res = {
    statusCode: 200,
    headers: {},
    body: '',
    setHeader(key, value) { this.headers[String(key).toLowerCase()] = String(value); },
    getHeader(key) { return this.headers[String(key).toLowerCase()]; },
    end(chunk) { this.body = chunk == null ? '' : String(chunk); }
  };
  await publicHandler({ method, url, headers: { host: 'healthtimes.co.zw', ...headers } }, res);
  return { status: res.statusCode, headers: res.headers, body: res.body };
}

function withRuntime(fn) {
  return async () => {
    const saved = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY, media: process.env.HEALTHTIMES_MEDIA_BASE_URL };
    process.env.SUPABASE_URL = 'https://stub-project.supabase.co';
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_stub';
    delete process.env.HEALTHTIMES_MEDIA_BASE_URL;
    internals.setShellLoader(() => FIXTURE_SHELL);
    try { await fn(); } finally {
      internals.setShellLoader(null);
      for (const [k, v] of [['SUPABASE_URL', saved.url], ['SUPABASE_PUBLISHABLE_KEY', saved.key], ['HEALTHTIMES_MEDIA_BASE_URL', saved.media]]) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    }
  };
}

const pageUrl = p => '/api/public?kind=page&htpPath=' + encodeURIComponent(p);

// ---------------------------------------------------------------- vercel.json

test('vercel.json keeps accepted routing contracts first and adds G5 routes after them', () => {
  assert.equal(vercel.cleanUrls, true);
  const sources = vercel.rewrites.map(rule => rule.source);
  assert.deepEqual(sources.slice(0, 3), ['/article/:id*', '/author/:slug*', '/studio/staff/:staffId*']);
  assert.equal(vercel.rewrites.find(r => r.source === '/studio/staff/:staffId*').destination, '/studio/staff/fallback');
  assert.equal(vercel.rewrites.find(r => r.source === '/robots.txt').destination, '/api/public?kind=robots');
  assert.equal(vercel.rewrites.find(r => r.source === '/sitemap.xml').destination, '/api/public?kind=sitemap');
  assert.equal(vercel.rewrites.find(r => r.source === '/feed/').destination, '/api/public?kind=feed');
  const last = vercel.rewrites.at(-1);
  assert.equal(last.source, '/:htpPath((?!api/|_expo/|_htp/|assets/)[^.]*)', 'page renderer must be the final rewrite');
  assert.equal(last.destination, '/api/public?kind=page&htpPath=/:htpPath');
  assert.equal(vercel.functions, undefined, 'no includeFiles: Vercel snapshots source files before the build command');
});

test('page renderer route (as compiled by vercel build) excludes assets, APIs, shell and file-like paths', () => {
  // Copied from .vercel/output/config.json produced by vercel@65.14.0 for this vercel.json.
  const compiled = /^(?:\/((?!api\/|_expo\/|_htp\/|assets\/)[^.]*))$/;
  for (const p of ['/cholera-response-update/', '/2026/09/22/slug/', '/category/health/', '/studio-feature-story/']) {
    assert.ok(compiled.test(p), p + ' must reach the page renderer');
  }
  for (const p of ['/api/public', '/_expo/static/js/web/entry.js', '/_htp/reader-shell', '/assets/x', '/wp-login.php', '/.env', '/feed.xml']) {
    assert.ok(!compiled.test(p), p + ' must not reach the page renderer');
  }
});

test('security headers: enforced CSP without unsafe-eval or inline script, plus baseline headers', () => {
  const global = vercel.headers.find(rule => rule.source === '/(.*)' && !rule.has);
  const headers = Object.fromEntries(global.headers.map(h => [h.key, h.value]));
  const csp = headers['Content-Security-Policy'];
  const directives = Object.fromEntries(csp.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const [name, ...values] = part.split(/\s+/);
    return [name, values];
  }));
  assert.deepEqual(directives['default-src'], ["'self'"]);
  assert.ok(directives['script-src'].includes("'self'"));
  assert.ok(!directives['script-src'].includes("'unsafe-inline'"));
  assert.ok(!csp.includes("'unsafe-eval'"));
  assert.equal(directives['script-src'].filter(v => v.startsWith("'sha256-")).length, 4);
  assert.deepEqual(directives['object-src'], ["'none'"]);
  assert.deepEqual(directives['frame-ancestors'], ["'self'"]);
  assert.deepEqual(directives['base-uri'], ["'self'"]);
  assert.deepEqual(directives['form-action'], ["'self'"]);
  assert.ok(directives['connect-src'].includes('https://*.supabase.co'));
  assert.ok(directives['connect-src'].includes('https://healthtimes-media.pages.dev'), 'N4: approved Cloudflare media origin must be permitted in connect-src');
  assert.ok(!directives['connect-src'].includes('*') && !directives['connect-src'].includes('https:'), 'N4: connect-src must not use broad wildcards');
  assert.ok(!directives['connect-src'].includes('https://evil.example'), 'N4: unapproved external origins stay blocked');
  for (const origin of ['https://healthtimes-media.pages.dev', 'https://img.youtube.com', 'https://bzuvntbkevvuhfhqhkua.supabase.co', 'https://healthtimes.co.zw', 'https://www.healthtimes.co.zw']) {
    assert.ok(directives['img-src'].includes(origin), `N4: verified image origin ${origin} must be explicitly allowed`);
  }
  for (const origin of ['https://healthtimes-media.pages.dev', 'https://bzuvntbkevvuhfhqhkua.supabase.co']) {
    assert.ok(directives['media-src'].includes(origin), `N4: verified media origin ${origin} must be explicitly allowed`);
  }
  for (const directive of ['img-src', 'media-src']) {
    assert.ok(!directives[directive].includes('https:') && !directives[directive].includes('*'), `N4: ${directive} must not allow arbitrary HTTPS origins or wildcards`);
    assert.ok(!directives[directive].includes('https://evil.example'), `N4: ${directive} must block unapproved external origins`);
  }
  assert.ok('upgrade-insecure-requests' in directives);
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['X-Frame-Options'], 'SAMEORIGIN');
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.match(headers['Strict-Transport-Security'], /^max-age=\d+$/);
  assert.match(headers['Permissions-Policy'], /camera=\(\).*microphone=\(\).*geolocation=\(\)/);
  assert.ok(!headers['X-Robots-Tag'], 'production must stay indexable');
  const preview = vercel.headers.find(rule => rule.has && rule.has[0].type === 'host');
  assert.equal(preview.has[0].value, '.*\\.vercel\\.app');
  assert.deepEqual(preview.headers, [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]);
});

test('legacy wp-content uploads redirect onto the verified Cloudflare archive keys', () => {
  const rule = vercel.redirects.find(r => r.source === '/wp-content/uploads/:path*');
  assert.equal(rule.statusCode, 301);
  assert.equal(rule.destination, 'https://healthtimes-media.pages.dev/wordpress/:path*');
  const manifest = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, 'docs/cost-recovery/media-manifest-2026-11-11.json.gz'))));
  const archived = manifest.objects.map(o => o.name).filter(name => name.startsWith('wordpress/'));
  assert.ok(archived.length >= 2000, 'mirror holds the WordPress archive under wordpress/');
  const compiled = /^\/wp-content\/uploads(?:\/((?:[^/]+?)(?:\/(?:[^/]+?))*))?$/;
  const key = archived.find(name => /^wordpress\/\d{4}\/\d{2}\/[^/]+$/.test(name));
  const legacy = '/wp-content/uploads/' + key.slice('wordpress/'.length);
  const location = 'https://healthtimes-media.pages.dev/wordpress/' + legacy.match(compiled)[1];
  assert.equal(location, 'https://healthtimes-media.pages.dev/' + key);
});

// ------------------------------------------------------------------ robots.txt

function robotsAllows(robotsTxt, targetPath) {
  const rules = robotsTxt.split('\n').map(l => l.trim()).filter(l => /^(Allow|Disallow):/i.test(l));
  let best = { allow: true, len: -1 };
  for (const rule of rules) {
    const isAllow = /^Allow:/i.test(rule);
    const pattern = rule.replace(/^(Allow|Disallow):\s*/i, '');
    if (!pattern) continue;
    const anchored = pattern.endsWith('$');
    const bare = anchored ? pattern.slice(0, -1) : pattern;
    const matched = anchored ? targetPath === bare : targetPath.startsWith(bare);
    if (matched && pattern.length > best.len) best = { allow: isAllow, len: pattern.length };
  }
  return best.allow;
}

test('robots (N3): only canonical HealthTimes hosts are indexable, restricted routes use exact/descendant boundaries, and similarly prefixed public slugs remain allowed', async () => {
  const prod = await invoke('/api/public?kind=robots', { headers: { host: 'healthtimes.co.zw' } });
  assert.equal(prod.status, 200);
  assert.match(prod.headers['content-type'], /^text\/plain/);
  assert.match(prod.body, /Disallow: \/studio\$\nDisallow: \/studio\/\n/);
  assert.match(prod.body, /Disallow: \/owner-preview\$\nDisallow: \/owner-preview\/\n/);
  assert.match(prod.body, /Disallow: \/my\$\nDisallow: \/my\/\n/);
  assert.match(prod.body, /Disallow: \/saved\$\nDisallow: \/saved\/\n/);
  assert.match(prod.body, /Disallow: \/api\/\n/);
  assert.match(prod.body, /Sitemap: https:\/\/healthtimes\.co\.zw\/sitemap\.xml/);
  assert.doesNotMatch(prod.body, /Disallow: \/\n/);
  for (const blocked of ['/studio', '/studio/', '/studio/stories', '/owner-preview', '/owner-preview/studio', '/my', '/my/profile', '/saved', '/saved/offline', '/notifications', '/notifications/all', '/appearance', '/api/public', '/payment/return']) {
    assert.equal(robotsAllows(prod.body, blocked), false, blocked + ' must be disallowed');
  }
  for (const allowed of ['/', '/studious-article/', '/my-health-story/', '/saved-by-surgery/', '/owner-preview-report/', '/notifications-of-cholera/', '/appearance-of-new-strain/', '/cholera-response-update/']) {
    assert.equal(robotsAllows(prod.body, allowed), true, allowed + ' must remain indexable');
  }
  for (const host of ['dist-11-11.vercel.app', 'healthtimes-client-preview.vercel.app', 'evil.example', '']) {
    const other = await invoke('/api/public?kind=robots', { headers: { host } });
    assert.equal(other.body, 'User-agent: *\nDisallow: /\n', host + ' must not be indexable');
  }
});

// --------------------------------------------------------------- page renderer

test('page: WordPress alias returns a real 301 to the canonical preserved path', withRuntime(async () => {
  const backend = stubBackend({ ag05_resolve_public_path: () => ({ json: { resolution: 'alias_redirect', http_status: 301, target_path: '/cholera-response-update/' } }) });
  try {
    const res = await invoke(pageUrl('/2026/10/30/cholera-response-update/'));
    assert.equal(res.status, 301);
    assert.equal(res.headers.location, '/cholera-response-update/');
    assert.match(res.headers['cache-control'], /s-maxage=3600/);
    assert.equal(res.body, '');
    assert.equal(backend.calls.length, 1);
  } finally { backend.restore(); }
}));

test('page: preserved story returns 200 with server metadata, an escaped data block and unchanged inline scripts', withRuntime(async () => {
  const backend = stubBackend({
    ag05_resolve_public_path: () => ({ json: { resolution: 'preserved_direct', http_status: 200 } }),
    ag05_public_story_document: () => ({ json: { ...STORY_DOC, story_title: 'Cholera </script><script>alert(1)</script> "update"' } })
  });
  try {
    const res = await invoke(pageUrl('/cholera-response-update/'));
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /^text\/html/);
    assert.equal(res.headers['x-robots-tag'], undefined, 'article pages must not carry noindex from the JSON API');
    assert.match(res.headers['cache-control'], /s-maxage=300/);
    assert.match(res.body, /<title data-rh="true">Cholera response update — HealthTimes<\/title>/);
    assert.match(res.body, /<link data-rh="true" rel="canonical" href="https:\/\/healthtimes\.co\.zw\/cholera-response-update\/"\/>/);
    assert.match(res.body, /<meta data-rh="true" property="og:title" content="Cholera response update — HealthTimes"\/>/);
    assert.match(res.body, /<meta data-rh="true" name="description" content="Ministry confirms new treatment centres\."\/>/);
    assert.doesNotMatch(res.body, /HealthTimes global health journalism/, 'generic description replaced');
    assert.equal((res.body.match(/<title/g) || []).length, 1);
    const block = res.body.match(/<script type="application\/json" id="htp-public-capability" data-path="\/cholera-response-update\/">([\s\S]*?)<\/script>/);
    assert.ok(block, 'capability data block present');
    assert.doesNotMatch(block[1], /<\/script/i);
    const parsed = JSON.parse(block[1]);
    assert.equal(parsed.kind, 'story');
    assert.match(parsed.content.storyTitle, /<\/script>/, 'round-trips the original text');
    assert.deepEqual(inlineScripts(res.body), INLINE_SCRIPTS, 'no new executable inline script: CSP hashes stay valid');
    assert.match(res.body, /<noscript><main><h1>Cholera &lt;\/script&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt; &quot;update&quot;<\/h1>/);
  } finally { backend.restore(); }
}));

test('page: Premium story body is never injected', withRuntime(async () => {
  const backend = stubBackend({
    ag05_resolve_public_path: () => ({ json: { resolution: 'preserved_direct', http_status: 200 } }),
    ag05_public_story_document: () => ({ json: { ...STORY_DOC, access_policy: 'premium', body_html: '<p>SECRET PREMIUM BODY</p>', premium_teaser_html: '<p>Teaser paragraph.</p>' } })
  });
  try {
    const res = await invoke(pageUrl('/premium-investigation/'));
    assert.equal(res.status, 200);
    assert.doesNotMatch(res.body, /SECRET PREMIUM BODY/);
    const parsed = JSON.parse(res.body.match(/id="htp-public-capability"[^>]*>([\s\S]*?)<\/script>/)[1]);
    assert.equal(parsed.content.bodyProtected, true);
    assert.equal(parsed.content.bodyHtml, null);
  } finally { backend.restore(); }
}));

test('page: unknown path is a real 404 with noindex, and context paths render their metadata', withRuntime(async () => {
  const backend = stubBackend({
    ag05_resolve_public_path: () => ({ json: { resolution: 'explicit_404_exception', http_status: 404 } }),
    ag05_public_context_document: () => ({ json: { context_kind: 'category', slug: 'health', name: 'Health', path: '/category/health/' } })
  });
  try {
    const missing = await invoke(pageUrl('/no-such-story/'));
    assert.equal(missing.status, 404);
    assert.match(missing.body, /<meta data-rh="true" name="robots" content="noindex,follow"\/>/);
    assert.match(missing.body, /<title data-rh="true">Page not found — HealthTimes<\/title>/);
    assert.doesNotMatch(missing.body, /htp-public-capability/);
    const context = await invoke(pageUrl('/category/health/'));
    assert.equal(context.status, 200);
    assert.match(context.body, /id="htp-public-capability" data-path="\/category\/health\/"/);
  } finally { backend.restore(); }
}));

test('page: bot probes, file paths, internal prefixes and ambiguous parameters never reach Supabase', withRuntime(async () => {
  const backend = stubBackend({});
  try {
    for (const p of ['/wp-login.php', '/.env', '/xmlrpc', '/wp-admin/', '/studio/staff/x', '/api/public', '/a/../b/']) {
      const res = await invoke(pageUrl(p));
      assert.equal(res.status, 404, p);
    }
    const dup = await invoke('/api/public?kind=page&htpPath=%2Fa%2F&htpPath=%2Fb%2F');
    assert.equal(dup.status, 404);
    assert.equal(backend.calls.length, 0, 'no RPC for rejected paths');
  } finally { backend.restore(); }
}));

test('page: backend restriction (HTTP 402) is a 503 with Retry-After, never cached', withRuntime(async () => {
  const backend = stubBackend({ ag05_resolve_public_path: () => ({ status: 402, json: { message: 'restricted' } }) });
  try {
    const res = await invoke(pageUrl('/cholera-response-update/'));
    assert.equal(res.status, 503);
    assert.equal(res.headers['retry-after'], '300');
    assert.equal(res.headers['cache-control'], 'no-store');
  } finally { backend.restore(); }
}));

test('page: the shell comes only from the build-bundled module; no network fetch, no cookie forwarding, no header trust', withRuntime(async () => {
  const backend = stubBackend({ ag05_resolve_public_path: () => ({ json: { resolution: 'explicit_404_exception', http_status: 404 } }) });
  internals.setShellLoader(null);
  const savedFile = process.env.HEALTHTIMES_PAGE_SHELL_FILE;
  delete process.env.HEALTHTIMES_PAGE_SHELL_FILE;
  const generated = path.join(root, 'lib/generated/reader-shell.js');
  const existed = fs.existsSync(generated);
  try {
    if (!existed) {
      fs.mkdirSync(path.dirname(generated), { recursive: true });
      fs.writeFileSync(generated, "'use strict';\nmodule.exports = " + JSON.stringify(FIXTURE_SHELL) + ';\n');
    }
    delete require.cache[generated];
    const res = await invoke(pageUrl('/no-such-story/'), {
      headers: { host: 'healthtimes.co.zw', 'x-forwarded-host': 'evil.example', cookie: '_vercel_jwt=visitor; sb-access-token=reader-session' }
    });
    assert.equal(res.status, 404);
    assert.equal(res.headers['x-htp-shell'], 'bundled');
    assert.match(res.body, /<div id="root">/, 'served inside the real Reader shell');
    assert.deepEqual([...new Set(backend.calls.map(call => new URL(call.url).origin))], ['https://stub-project.supabase.co'], 'only the configured RPC origin is contacted');
    for (const call of backend.calls) {
      const sent = JSON.stringify(call.init.headers || {});
      assert.doesNotMatch(sent, /_vercel_jwt|reader-session|cookie/i, 'visitor credentials are never forwarded');
    }
  } finally {
    backend.restore();
    if (!existed) fs.rmSync(generated, { force: true });
    delete require.cache[generated];
    if (savedFile === undefined) delete process.env.HEALTHTIMES_PAGE_SHELL_FILE; else process.env.HEALTHTIMES_PAGE_SHELL_FILE = savedFile;
  }
}));

test('page: with no shell available the response is a minimal, script-free page', withRuntime(async () => {
  const backend = stubBackend({ ag05_resolve_public_path: () => ({ json: { resolution: 'explicit_404_exception', http_status: 404 } }) });
  internals.setShellLoader(null);
  const savedFile = process.env.HEALTHTIMES_PAGE_SHELL_FILE;
  process.env.HEALTHTIMES_PAGE_SHELL_FILE = path.join(root, 'tests', 'no-such-shell-file.html');
  try {
    const res = await invoke(pageUrl('/no-such-story/'));
    assert.equal(res.status, 404);
    assert.equal(res.headers['x-htp-shell'], 'minimal');
    assert.match(res.body, /^<!DOCTYPE html>/);
    assert.doesNotMatch(res.body, /<script/);
    assert.match(res.body, /name="robots" content="noindex,follow"/);
  } finally {
    backend.restore();
    if (savedFile === undefined) delete process.env.HEALTHTIMES_PAGE_SHELL_FILE; else process.env.HEALTHTIMES_PAGE_SHELL_FILE = savedFile;
  }
}));

test('robots depends on the Host header only (x-forwarded-host cannot change a CDN-cached policy)', async () => {
  const preview = await invoke('/api/public?kind=robots', { headers: { host: 'dist-11-11.vercel.app', 'x-forwarded-host': 'healthtimes.co.zw' } });
  assert.equal(preview.body, 'User-agent: *\nDisallow: /\n');
  const production = await invoke('/api/public?kind=robots', { headers: { host: 'healthtimes.co.zw', 'x-forwarded-host': 'dist-11-11.vercel.app' } });
  assert.match(production.body, /Sitemap: https:\/\/healthtimes\.co\.zw\/sitemap\.xml/);
  assert.equal(internals.requestHost({ headers: { host: 'preview.vercel.app', 'x-forwarded-host': 'evil.example' } }), 'preview.vercel.app');
});

test('page: the real exported shell keeps its executable inline scripts byte-identical', withRuntime(async () => {
  const generated = path.join(root, 'lib/generated/reader-shell.js');
  const notFound = path.join(root, 'apps/mobile/dist/+not-found.html');
  const shell = fs.existsSync(generated) ? require(generated) : (fs.existsSync(notFound) ? fs.readFileSync(notFound, 'utf8') : FIXTURE_SHELL);
  internals.setShellLoader(() => shell);
  const backend = stubBackend({
    ag05_resolve_public_path: () => ({ json: { resolution: 'preserved_direct', http_status: 200 } }),
    ag05_public_story_document: () => ({ json: STORY_DOC })
  });
  try {
    const res = await invoke(pageUrl('/cholera-response-update/'));
    assert.equal(res.status, 200);
    assert.deepEqual(inlineScripts(res.body), inlineScripts(shell));
    assert.equal((res.body.match(/<title/g) || []).length, 1);
  } finally { backend.restore(); }
}));

// -------------------------------------------------------- resolve (in-app use)

test('resolve: redirect=json returns the alias decision as data; default keeps the real 301', withRuntime(async () => {
  const backend = stubBackend({ ag05_resolve_public_path: () => ({ json: { resolution: 'alias_redirect', http_status: 301, target_path: '/cholera-response-update/' } }) });
  try {
    const data = await invoke('/api/public?kind=resolve&redirect=json&path=' + encodeURIComponent('/old-alias/'));
    assert.equal(data.status, 200);
    assert.equal(data.headers.location, undefined);
    const body = JSON.parse(data.body);
    assert.equal(body.kind, 'route');
    assert.equal(body.routing.httpStatus, 301);
    assert.equal(body.routing.targetPath, '/cholera-response-update/');
    const real = await invoke('/api/public?kind=resolve&path=' + encodeURIComponent('/old-alias/'));
    assert.equal(real.status, 301);
    assert.equal(real.headers.location, '/cholera-response-update/');
  } finally { backend.restore(); }
}));

test('public handler stays read-only: POST is 405 and unconfigured GET makes no outbound call', async () => {
  const backend = stubBackend({});
  const saved = process.env.SUPABASE_URL;
  delete process.env.SUPABASE_URL;
  try {
    const post = await invoke('/api/public?kind=page&htpPath=%2Fx%2F', { method: 'POST' });
    assert.equal(post.status, 405);
    const get = await invoke('/api/public?action=health');
    assert.equal(get.status, 503);
    assert.equal(backend.calls.length, 0);
  } finally {
    backend.restore();
    if (saved !== undefined) process.env.SUPABASE_URL = saved;
  }
});

test('page (N1): replacement tokens in story metadata stay literal and never duplicate shell markers', withRuntime(async () => {
  const specialTitle = 'Budget $& $$ $\' update';
  const specialDesc = 'Cost $& and $$ and $\' summary.';
  const backend = stubBackend({
    ag05_resolve_public_path: () => ({ json: { resolution: 'preserved_direct', http_status: 200 } }),
    ag05_public_story_document: () => ({ json: { ...STORY_DOC, title: specialTitle, story_title: specialTitle, description: specialDesc } })
  });
  try {
    const res = await invoke(pageUrl('/cholera-response-update/'));
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-htp-shell'], 'override');
    assert.equal((res.body.match(/<html\b/gi) || []).length, 1);
    assert.equal((res.body.match(/<\/head>/gi) || []).length, 1);
    assert.equal((res.body.match(/<\/body>/gi) || []).length, 1);
    assert.ok(res.body.includes('Budget $&amp; $$ $&#39; update'));
    assert.ok(Buffer.byteLength(res.body, 'utf8') < internals.MAX_RENDERED_PAGE_BYTES);
  } finally { backend.restore(); }
}));

test('page (N1): malformed, duplicated, or oversized shells fail closed to the minimal script-free page', withRuntime(async () => {
  const backend = stubBackend({
    ag05_resolve_public_path: () => ({ json: { resolution: 'preserved_direct', http_status: 200 } }),
    ag05_public_story_document: () => ({ json: STORY_DOC })
  });
  try {
    for (const badShell of [
      FIXTURE_SHELL + FIXTURE_SHELL,
      '<html><head></head></html>',
      '<!DOCTYPE html><html><head></head><body>' + 'a'.repeat(internals.MAX_SHELL_BYTES + 10) + '</body></html>'
    ]) {
      assert.equal(internals.isWellFormedShell(badShell), false);
      internals.setShellLoader(() => badShell);
      const res = await invoke(pageUrl('/cholera-response-update/'));
      assert.equal(res.status, 200);
      assert.equal(res.headers['x-htp-shell'], 'minimal');
      assert.deepEqual(inlineScripts(res.body), []);
      assert.doesNotMatch(res.body, /<script[^>]*src=/i);
      assert.equal((res.body.match(/<html\b/gi) || []).length, 1);
    }
  } finally { backend.restore(); }
}));

// ------------------------------------------------ F-01 direct /article/* pre-JS SEO

function extractJsonLdGraphs(html) {
  const matches = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  return matches.map(m => JSON.parse(m[1]));
}

test('F-01: vercel.json routes /article/:id* through api/public initial HTML renderer', () => {
  const articleRule = vercel.rewrites.find(r => r.source === '/article/:id*');
  assert.ok(articleRule);
  assert.equal(articleRule.destination, '/api/public?kind=page&htpPath=/article/:id*');
});

test('F-01 pre-JS initial HTML: direct canonical /article/<slug> emits exactly one valid NewsArticle JSON-LD before JS', withRuntime(async () => {
  const richDoc = {
    ...STORY_DOC,
    story_id: '11111111-2222-4333-8444-555555555555',
    modified_at: '2026-10-30T09:15:00Z',
    author: { name: 'Michael Gwarisa', slug: 'michael-gwarisa' },
    section: { name: 'Public Health', slug: 'public-health' },
    featured_source_url: 'https://healthtimes-media.pages.dev/wordpress/2026/10/cholera.jpg'
  };
  const backend = stubBackend({
    ag05_resolve_public_path: ({ p_path }) => p_path === '/cholera-response-update/'
      ? { json: { resolution: 'preserved_direct', http_status: 200 } }
      : { json: { resolution: 'explicit_404_exception', http_status: 404 } },
    ag05_public_story_document: ({ p_path }) => p_path === '/cholera-response-update/'
      ? { json: richDoc }
      : { json: null }
  });
  try {
    const res = await invoke(pageUrl('/article/cholera-response-update'));
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-htp-page'], 'article-story');
    assert.match(res.body, /<title data-rh="true">Cholera response update — HealthTimes<\/title>/);
    assert.match(res.body, /<link data-rh="true" rel="canonical" href="https:\/\/healthtimes\.co\.zw\/cholera-response-update\/"\/>/);
    assert.match(res.body, /<meta data-rh="true" property="og:type" content="article"\/>/);
    const graphs = extractJsonLdGraphs(res.body);
    assert.equal(graphs.length, 1, 'initial HTTP HTML must contain exactly one JSON-LD script');
    const newsArticle = graphs[0]['@graph'].find(n => n['@type'] === 'NewsArticle');
    assert.ok(newsArticle);
    assert.equal(newsArticle.headline, 'Cholera response update');
    assert.equal(newsArticle.datePublished, '2026-10-30T08:00:00Z');
    assert.equal(newsArticle.dateModified, '2026-10-30T09:15:00Z');
    assert.deepEqual(newsArticle.image, ['https://healthtimes-media.pages.dev/wordpress/2026/10/cholera.jpg']);
    assert.equal(newsArticle.mainEntityOfPage['@id'], 'https://healthtimes.co.zw/cholera-response-update/');
    assert.equal(newsArticle.publisher['@id'], 'https://healthtimes.co.zw/#organization');
    assert.ok(graphs[0]['@graph'].some(n => n['@type'] === 'Person' && n.name === 'Michael Gwarisa'));
    assert.match(res.body, /id="htp-public-capability" data-path="\/article\/cholera-response-update"/);
    assert.deepEqual(inlineScripts(res.body), INLINE_SCRIPTS);
  } finally { backend.restore(); }
}));

test('F-01 pre-JS initial HTML: /article/<slug> resolves 301 canonical dated path in-process and legacy preserved route includes NewsArticle JSON-LD', withRuntime(async () => {
  const datedDoc = {
    ...STORY_DOC,
    title: 'Global Fund Allocates US$63m — HealthTimes',
    story_title: 'Global Fund Allocates US$63m',
    canonical_url: 'https://healthtimes.co.zw/2023/04/26/global-fund-malaria/',
    author: { name: 'Michael Gwarisa', slug: 'michael-gwarisa' },
    section: { name: 'Public Health', slug: 'public-health' }
  };
  const backend = stubBackend({
    ag05_resolve_public_path: ({ p_path }) => p_path === '/global-fund-malaria/'
      ? { json: { resolution: 'alias_redirect', http_status: 301, target_path: '/2023/04/26/global-fund-malaria/' } }
      : p_path === '/2023/04/26/global-fund-malaria/'
        ? { json: { resolution: 'preserved_direct', http_status: 200 } }
        : { json: { resolution: 'explicit_404_exception', http_status: 404 } },
    ag05_public_story_document: ({ p_path }) => p_path === '/2023/04/26/global-fund-malaria/'
      ? { json: datedDoc }
      : { json: null }
  });
  try {
    const direct = await invoke(pageUrl('/article/global-fund-malaria'));
    assert.equal(direct.status, 200);
    const directGraphs = extractJsonLdGraphs(direct.body);
    assert.equal(directGraphs.length, 1);
    const directNews = directGraphs[0]['@graph'].find(n => n['@type'] === 'NewsArticle');
    assert.equal(directNews.headline, 'Global Fund Allocates US$63m');
    assert.equal(directNews.mainEntityOfPage['@id'], 'https://healthtimes.co.zw/2023/04/26/global-fund-malaria/');

    const legacyPreserved = await invoke(pageUrl('/2023/04/26/global-fund-malaria/'));
    assert.equal(legacyPreserved.status, 200);
    const legacyGraphs = extractJsonLdGraphs(legacyPreserved.body);
    assert.equal(legacyGraphs.length, 1);
    assert.equal(legacyGraphs[0]['@graph'].find(n => n['@type'] === 'NewsArticle').headline, 'Global Fund Allocates US$63m');
  } finally { backend.restore(); }
}));

test('F-01 pre-JS initial HTML: incomplete source-* / missing / premium /article/* routes uphold fail-closed SEO contracts', withRuntime(async () => {
  const backend = stubBackend({
    ag05_resolve_public_path: ({ p_path }) => p_path === '/premium-investigation/'
      ? { json: { resolution: 'preserved_direct', http_status: 200 } }
      : { json: { resolution: 'explicit_404_exception', http_status: 404 } },
    ag05_public_story_document: ({ p_path }) => p_path === '/premium-investigation/'
      ? {
          json: {
            ...STORY_DOC,
            title: 'Premium Health Investigation — HealthTimes',
            story_title: 'Premium Health Investigation',
            canonical_url: 'https://healthtimes.co.zw/premium-investigation/',
            access_policy: 'premium',
            body_html: '<p>SECRET_PREMIUM_BODY_DO_NOT_LEAK</p>',
            premium_teaser_html: '<p>Teaser paragraph.</p>'
          }
        }
      : { json: null }
  });
  try {
    const synthetic = await invoke(pageUrl('/article/source-101'));
    assert.equal(synthetic.status, 200);
    assert.equal(synthetic.headers['x-htp-page'], 'article-noncanonical');
    assert.match(synthetic.body, /<meta data-rh="true" name="robots" content="noindex,follow"\/>/);
    assert.equal(extractJsonLdGraphs(synthetic.body).length, 0);
    assert.doesNotMatch(synthetic.body, /htp-public-capability/);
    assert.equal(backend.calls.length, 0, 'source-* must not query Supabase');

    const fallback = await invoke(pageUrl('/article/fallback'));
    assert.equal(fallback.status, 200);
    assert.equal(extractJsonLdGraphs(fallback.body).length, 0);
    assert.equal(backend.calls.length, 0);

    for (const missingPath of ['/article/', '/article/does-not-exist', '/article/a/b']) {
      const missing = await invoke(pageUrl(missingPath));
      assert.equal(missing.status, 404, missingPath);
      assert.match(missing.body, /<meta data-rh="true" name="robots" content="noindex,follow"\/>/);
      assert.equal(extractJsonLdGraphs(missing.body).length, 0);
    }

    const premium = await invoke(pageUrl('/article/premium-investigation'));
    assert.equal(premium.status, 200);
    assert.doesNotMatch(premium.body, /SECRET_PREMIUM_BODY_DO_NOT_LEAK/);
    const graphs = extractJsonLdGraphs(premium.body);
    assert.equal(graphs.length, 1);
    assert.doesNotMatch(JSON.stringify(graphs[0]), /SECRET_PREMIUM_BODY_DO_NOT_LEAK/);
    assert.equal(graphs[0]['@graph'].find(n => n['@type'] === 'NewsArticle').headline, 'Premium Health Investigation');
  } finally { backend.restore(); }
}));

test('F-01 pre-JS initial HTML: real exported article shell preserves CSP scripts and emits single NewsArticle JSON-LD', withRuntime(async () => {
  const generatedArticle = path.join(root, 'lib/generated/article-shell.js');
  const generatedReader = path.join(root, 'lib/generated/reader-shell.js');
  const articleFallback = path.join(root, 'apps/mobile/dist/article/fallback.html');
  const requireGenerated = process.env.HT_REQUIRE_GENERATED_ARTICLE_SHELL === '1';
  if (requireGenerated) {
    assert.ok(
      fs.existsSync(generatedArticle),
      'MISSING_GENERATED_ARTICLE_SHELL: run "npm run build:phase4:web" before executing required pre-JS edge CI'
    );
    assert.ok(
      fs.existsSync(generatedReader),
      'MISSING_GENERATED_READER_SHELL: run "npm run build:phase4:web" before executing required pre-JS edge CI'
    );
  }
  const hasGenerated = fs.existsSync(generatedArticle);
  const savedArticleFile = process.env.HEALTHTIMES_ARTICLE_SHELL_FILE;
  const savedPageFile = process.env.HEALTHTIMES_PAGE_SHELL_FILE;
  let shell;
  if (requireGenerated || hasGenerated) {
    delete require.cache[generatedArticle];
    delete require.cache[generatedReader];
    shell = require(generatedArticle);
    internals.setShellLoader(null);
    delete process.env.HEALTHTIMES_ARTICLE_SHELL_FILE;
    delete process.env.HEALTHTIMES_PAGE_SHELL_FILE;
  } else {
    shell = fs.existsSync(articleFallback) ? fs.readFileSync(articleFallback, 'utf8') : FIXTURE_SHELL;
    internals.setShellLoader(() => shell);
  }
  const backend = stubBackend({
    ag05_resolve_public_path: ({ p_path }) => p_path === '/cholera-response-update/'
      ? { json: { resolution: 'preserved_direct', http_status: 200 } }
      : { json: { resolution: 'explicit_404_exception', http_status: 404 } },
    ag05_public_story_document: ({ p_path }) => p_path === '/cholera-response-update/'
      ? {
          json: {
            ...STORY_DOC,
            modified_at: '2026-10-30T09:15:00Z',
            author: { name: 'Michael Gwarisa', slug: 'michael-gwarisa' },
            featured_source_url: 'https://healthtimes-media.pages.dev/wordpress/2026/10/cholera.jpg'
          }
        }
      : { json: null }
  });
  try {
    const res = await invoke(pageUrl('/article/cholera-response-update'));
    assert.equal(res.status, 200);
    if (requireGenerated || hasGenerated) {
      assert.equal(res.headers['x-htp-shell'], 'bundled', 'must serve the build-generated article-shell module');
    }
    assert.deepEqual(inlineScripts(res.body), inlineScripts(shell));
    assert.equal((res.body.match(/<title/g) || []).length, 1);
    const graphs = extractJsonLdGraphs(res.body);
    assert.equal(graphs.length, 1);
    const newsArticle = graphs[0]['@graph'].find(n => n['@type'] === 'NewsArticle');
    assert.ok(newsArticle);
    assert.equal(newsArticle.mainEntityOfPage['@id'], 'https://healthtimes.co.zw/cholera-response-update/');
    assert.equal(newsArticle.publisher['@id'], 'https://healthtimes.co.zw/#organization');
    assert.equal(newsArticle.datePublished, '2026-10-30T08:00:00Z');
    assert.deepEqual(newsArticle.image, ['https://healthtimes-media.pages.dev/wordpress/2026/10/cholera.jpg']);
  } finally {
    backend.restore();
    if (savedArticleFile === undefined) delete process.env.HEALTHTIMES_ARTICLE_SHELL_FILE;
    else process.env.HEALTHTIMES_ARTICLE_SHELL_FILE = savedArticleFile;
    if (savedPageFile === undefined) delete process.env.HEALTHTIMES_PAGE_SHELL_FILE;
    else process.env.HEALTHTIMES_PAGE_SHELL_FILE = savedPageFile;
  }
}));

