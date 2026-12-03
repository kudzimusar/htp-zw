#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const ROOT = process.cwd();
const outFlagIdx = process.argv.indexOf('--out');
const OUT_DIR = path.resolve(
  ROOT,
  outFlagIdx >= 0 && process.argv[outFlagIdx + 1] ? process.argv[outFlagIdx + 1] : 'r4-prejs-evidence'
);

const ARTICLE_SHELL_PATH = path.join(ROOT, 'lib/generated/article-shell.js');
const READER_SHELL_PATH = path.join(ROOT, 'lib/generated/reader-shell.js');

if (!fs.existsSync(ARTICLE_SHELL_PATH)) {
  throw new Error('MISSING_GENERATED_ARTICLE_SHELL: run npm run build:phase4:web first.');
}
if (!fs.existsSync(READER_SHELL_PATH)) {
  throw new Error('MISSING_GENERATED_READER_SHELL: run npm run build:phase4:web first.');
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function inlineScripts(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((m) => !/\bsrc\s*=/.test(m[1]) && !/application\/(ld\+)?json/.test(m[1]))
    .map((m) => m[2]);
}

function extractJsonLdGraphs(html) {
  return [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => JSON.parse(m[1]));
}

const articleShellContent = require(ARTICLE_SHELL_PATH);
const readerShellContent = require(READER_SHELL_PATH);
const expectedArticleScripts = inlineScripts(articleShellContent);
const expectedReaderScripts = inlineScripts(readerShellContent);

const CANONICAL_PATH = '/cholera-response-update/';
const DATED_PATH = '/2023/04/26/global-fund-malaria/';
const PREMIUM_PATH = '/premium-investigation/';

const CANONICAL_DOC = {
  story_id: '11111111-2222-4333-8444-555555555555',
  source_id: '101',
  source_type: 'post',
  title: 'Cholera response update — HealthTimes',
  story_title: 'Cholera response update',
  description: 'Ministry confirms new treatment centres.',
  canonical_url: 'https://healthtimes.co.zw/cholera-response-update/',
  access_policy: 'public',
  body_html: '<p>Full public body.</p>',
  published_at: '2026-10-30T08:00:00Z',
  modified_at: '2026-10-30T09:15:00Z',
  author: { name: 'Michael Gwarisa', slug: 'michael-gwarisa' },
  section: { name: 'Public Health', slug: 'public-health' },
  featured_source_url: 'https://healthtimes-media.pages.dev/wordpress/2026/10/cholera.jpg'
};

const DATED_DOC = {
  story_id: '22222222-3333-4444-8555-666666666666',
  source_id: '20833',
  source_type: 'post',
  title: 'Global Fund Allocates US$63m — HealthTimes',
  story_title: 'Global Fund Allocates US$63m',
  description: 'Malaria elimination grant allocation update.',
  canonical_url: 'https://healthtimes.co.zw/2023/04/26/global-fund-malaria/',
  access_policy: 'public',
  body_html: '<p>Full dated body.</p>',
  published_at: '2023-04-26T16:17:00Z',
  modified_at: '2023-04-26T17:00:00Z',
  author: { name: 'Michael Gwarisa', slug: 'michael-gwarisa' },
  section: { name: 'Public Health', slug: 'public-health' },
  featured_source_url: 'https://healthtimes-media.pages.dev/wordpress/2018/01/malaria.jpg'
};

const PREMIUM_DOC = {
  story_id: '33333333-4444-4555-8666-777777777777',
  source_id: '33190',
  source_type: 'post',
  title: 'Premium Health Investigation — HealthTimes',
  story_title: 'Premium Health Investigation',
  description: 'Protected member investigation summary.',
  canonical_url: 'https://healthtimes.co.zw/premium-investigation/',
  access_policy: 'premium',
  body_html: '<p>SECRET_PREMIUM_BODY_DO_NOT_LEAK</p>',
  premium_teaser_html: '<p>Authorized teaser.</p>',
  published_at: '2026-10-30T08:00:00Z',
  modified_at: '2026-10-30T09:00:00Z',
  author: { name: 'Michael Gwarisa', slug: 'michael-gwarisa' },
  section: { name: 'Public Health', slug: 'public-health' },
  featured_source_url: 'https://healthtimes-media.pages.dev/wordpress/2026/10/cover.jpg'
};

async function main() {
  const saved = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY,
    articleShell: process.env.HEALTHTIMES_ARTICLE_SHELL_FILE,
    pageShell: process.env.HEALTHTIMES_PAGE_SHELL_FILE,
    media: process.env.HEALTHTIMES_MEDIA_BASE_URL
  };
  const originalFetch = globalThis.fetch;

  process.env.SUPABASE_URL = 'https://stub-project.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_stub';
  delete process.env.HEALTHTIMES_ARTICLE_SHELL_FILE;
  delete process.env.HEALTHTIMES_PAGE_SHELL_FILE;
  delete process.env.HEALTHTIMES_MEDIA_BASE_URL;

  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    const rpc = url.match(/\/rest\/v1\/rpc\/([a-z0-9_]+)$/);
    assert.ok(rpc, 'Only Supabase RPC endpoints may be called during offline pre-JS evidence capture');
    const args = init.body ? JSON.parse(init.body) : {};
    if (rpc[1] === 'ag05_resolve_public_path') {
      if (args.p_path === CANONICAL_PATH || args.p_path === DATED_PATH || args.p_path === PREMIUM_PATH) {
        return new Response(JSON.stringify({ resolution: 'preserved_direct', http_status: 200 }), { status: 200 });
      }
      if (args.p_path === '/global-fund-malaria/') {
        return new Response(JSON.stringify({ resolution: 'alias_redirect', http_status: 301, target_path: DATED_PATH }), { status: 200 });
      }
      return new Response(JSON.stringify({ resolution: 'explicit_404_exception', http_status: 404 }), { status: 200 });
    }
    if (rpc[1] === 'ag05_public_story_document') {
      if (args.p_path === CANONICAL_PATH) return new Response(JSON.stringify(CANONICAL_DOC), { status: 200 });
      if (args.p_path === DATED_PATH) return new Response(JSON.stringify(DATED_DOC), { status: 200 });
      if (args.p_path === PREMIUM_PATH) return new Response(JSON.stringify(PREMIUM_DOC), { status: 200 });
      return new Response('', { status: 404 });
    }
    return new Response('null', { status: 404 });
  };

  try {
    const publicHandler = require(path.join(ROOT, 'api/public.js'));
    publicHandler._internals.setShellLoader(null);

    async function invokePage(htpPath) {
      const res = {
        statusCode: 200,
        headers: {},
        body: '',
        setHeader(key, value) { this.headers[String(key).toLowerCase()] = String(value); },
        getHeader(key) { return this.headers[String(key).toLowerCase()]; },
        end(chunk) { this.body = chunk == null ? '' : String(chunk); }
      };
      await publicHandler(
        {
          method: 'GET',
          url: '/api/public?kind=page&htpPath=' + encodeURIComponent(htpPath),
          headers: { host: 'healthtimes.co.zw' }
        },
        res
      );
      return { status: res.statusCode, headers: res.headers, body: res.body };
    }

    fs.mkdirSync(OUT_DIR, { recursive: true });
    const rawHtmlDir = path.join(OUT_DIR, 'raw-http-html');
    fs.mkdirSync(rawHtmlDir, { recursive: true });

    const cases = [
      { id: 'direct-canonical-article', path: '/article/cholera-response-update', expectedStatus: 200, expectedShell: 'bundled', expectedJsonLdCount: 1, shellType: 'article' },
      { id: 'direct-alias-article', path: '/article/global-fund-malaria', expectedStatus: 200, expectedShell: 'bundled', expectedJsonLdCount: 1, shellType: 'article' },
      { id: 'legacy-preserved-article', path: DATED_PATH, expectedStatus: 200, expectedShell: 'bundled', expectedJsonLdCount: 1, shellType: 'reader' },
      { id: 'legacy-alias-redirect', path: '/global-fund-malaria/', expectedStatus: 301, expectedShell: null, expectedJsonLdCount: 0, shellType: null },
      { id: 'article-premium', path: '/article/premium-investigation', expectedStatus: 200, expectedShell: 'bundled', expectedJsonLdCount: 1, shellType: 'article' },
      { id: 'article-source-noncanonical', path: '/article/source-101', expectedStatus: 200, expectedShell: 'bundled', expectedJsonLdCount: 0, shellType: 'article' },
      { id: 'article-fallback-noncanonical', path: '/article/fallback', expectedStatus: 200, expectedShell: 'bundled', expectedJsonLdCount: 0, shellType: 'article' },
      { id: 'article-missing-404', path: '/article/does-not-exist', expectedStatus: 404, expectedShell: 'bundled', expectedJsonLdCount: 0, shellType: 'article' }
    ];

    const results = [];
    for (const item of cases) {
      const res = await invokePage(item.path);
      assert.equal(res.status, item.expectedStatus, item.id + ' HTTP status');
      if (item.expectedShell) {
        assert.equal(res.headers['x-htp-shell'], item.expectedShell, item.id + ' must use bundled generated shell');
      }
      if (item.shellType === 'article') {
        assert.deepEqual(inlineScripts(res.body), expectedArticleScripts, item.id + ' CSP scripts');
      } else if (item.shellType === 'reader') {
        assert.deepEqual(inlineScripts(res.body), expectedReaderScripts, item.id + ' CSP scripts');
      }

      const graphs = extractJsonLdGraphs(res.body);
      assert.equal(graphs.length, item.expectedJsonLdCount, item.id + ' JSON-LD script count');
      assert.doesNotMatch(res.body, /SECRET_PREMIUM_BODY_DO_NOT_LEAK/, item.id + ' premium body leak check');

      if (graphs.length === 1) {
        const newsArticle = graphs[0]['@graph'].find((n) => n['@type'] === 'NewsArticle');
        assert.ok(newsArticle, item.id + ' NewsArticle node present');
        assert.ok(newsArticle.headline);
        assert.ok(newsArticle.datePublished);
        assert.ok(newsArticle.dateModified);
        assert.equal(newsArticle.publisher['@id'], 'https://healthtimes.co.zw/#organization');
        assert.ok(Array.isArray(newsArticle.image) && newsArticle.image.length === 1);
        assert.ok(graphs[0]['@graph'].some((n) => n['@type'] === 'Person' && n.name === 'Michael Gwarisa'));
        assert.doesNotMatch(JSON.stringify(graphs[0]), /SECRET_PREMIUM_BODY_DO_NOT_LEAK/);
      }

      const htmlFile = path.join(rawHtmlDir, `${item.id}.html`);
      fs.writeFileSync(htmlFile, res.body, 'utf8');
      results.push({
        id: item.id,
        path: item.path,
        status: res.status,
        headers: {
          'content-type': res.headers['content-type'] || null,
          'x-htp-shell': res.headers['x-htp-shell'] || null,
          'x-htp-page': res.headers['x-htp-page'] || null,
          'location': res.headers['location'] || null,
          'cache-control': res.headers['cache-control'] || null
        },
        jsonLdCount: graphs.length,
        newsArticleHeadline: graphs[0]?.['@graph']?.find((n) => n['@type'] === 'NewsArticle')?.headline ?? null,
        canonicalUrl: res.body.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i)?.[1] ?? null,
        robots: res.body.match(/<meta[^>]*name="robots"[^>]*content="([^"]*)"/i)?.[1] ?? null,
        cspInlineScriptsMatchBundledShell: item.shellType !== null,
        leakedPremiumBody: res.body.includes('SECRET_PREMIUM_BODY_DO_NOT_LEAK'),
        rawHtmlFile: path.relative(OUT_DIR, htmlFile)
      });
    }

    let headSha = null;
    try {
      headSha = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
    } catch {}

    const receipt = {
      scope: 'source-ci-pre-js-handler-verification',
      note: 'Generated from api/public.js against built lib/generated/article-shell.js and lib/generated/reader-shell.js with stubbed Supabase RPCs. Does not claim live deployed Vercel runtime verification.',
      headSha,
      generatedShells: {
        'lib/generated/article-shell.js': {
          sha256: sha256File(ARTICLE_SHELL_PATH),
          bytes: fs.statSync(ARTICLE_SHELL_PATH).size
        },
        'lib/generated/reader-shell.js': {
          sha256: sha256File(READER_SHELL_PATH),
          bytes: fs.statSync(READER_SHELL_PATH).size
        }
      },
      cases: results
    };

    const receiptPath = path.join(OUT_DIR, 'prejs-initial-html-receipt.json');
    fs.writeFileSync(receiptPath, JSON.stringify(receipt, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify(receipt, null, 2));
  } finally {
    globalThis.fetch = originalFetch;
    if (saved.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = saved.url;
    if (saved.key === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = saved.key;
    if (saved.articleShell === undefined) delete process.env.HEALTHTIMES_ARTICLE_SHELL_FILE;
    else process.env.HEALTHTIMES_ARTICLE_SHELL_FILE = saved.articleShell;
    if (saved.pageShell === undefined) delete process.env.HEALTHTIMES_PAGE_SHELL_FILE;
    else process.env.HEALTHTIMES_PAGE_SHELL_FILE = saved.pageShell;
    if (saved.media === undefined) delete process.env.HEALTHTIMES_MEDIA_BASE_URL;
    else process.env.HEALTHTIMES_MEDIA_BASE_URL = saved.media;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
