import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

function loadTs(path, mocks = {}) {
  const source = read(path);
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX
    }
  }).outputText;
  const module = { exports: {} };
  const customRequire = (specifier) => {
    if (specifier === "react/jsx-runtime") {
      return { jsx: () => null, jsxs: () => null, Fragment: "Fragment" };
    }
    if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
      return mocks[specifier];
    }
    throw new Error("Unexpected require: " + specifier);
  };
  new Function("module", "exports", "require", output)(
    module,
    module.exports,
    customRequire
  );
  return module.exports;
}

const CANONICAL_STORY_ID = "11111111-2222-4333-8444-555555555555";

test("REM-06: anonymous reader receives friendly auth_required without invoking RPC or exposing SQL errors", async () => {
  let rpcCalls = 0;
  const { stagingReaderDiscussionService } = loadTs("src/services/communications.ts", {
    "../platform/supabase": {
      getStagingSupabaseClient: () => ({
        auth: {
          getSession: async () => ({ data: { session: null }, error: null })
        },
        rpc: async () => {
          rpcCalls += 1;
          return {
            data: null,
            error: { code: "42501", message: "permission denied for function reader_comment_eligibility" }
          };
        }
      })
    }
  });

  const eligibility = await stagingReaderDiscussionService.getEligibility(CANONICAL_STORY_ID);
  assert.deepEqual(eligibility, {
    status: "blocked",
    reason: "authentication_required",
    profileId: null,
    publishedCommentCount: 0
  });
  assert.equal(rpcCalls, 0, "unauthenticated reader must not invoke authenticated RPC");

  const { discussionSignInPromptState } = loadTs("src/ui/ReaderDiscussionSignInPrompt.tsx", {
    react: { useEffect() {}, useState: (v) => [v, () => {}] },
    "react-native": { Pressable: {}, StyleSheet: { create: (x) => x }, Text: {}, View: {} },
    "expo-router": { useRouter: () => ({ push() {} }) },
    "../services": { services: {} },
    "../theme/AppearanceProvider": { useAppearance: () => ({ palette: {} }) },
    "../theme/tokens": { radius: { md: 8, sm: 4 }, spacing: { lg: 16, md: 12, sm: 8 } }
  });
  assert.equal(discussionSignInPromptState(eligibility.reason), true);
  assert.equal(discussionSignInPromptState("comment_profile_required"), false);

  const promptSource = read("src/ui/ReaderDiscussionSignInPrompt.tsx");
  assert.match(promptSource, /Sign in to join the discussion\./);
  assert.match(promptSource, /\/account-access/);
});

test("REM-06: authenticated eligible, ineligible, expired/revoked session, and unexpected failures behave safely", async () => {
  const scenarios = [
    {
      name: "eligible",
      rpcResult: { data: { status: "allowed", reason: "active_member", profile_id: "prof-1", published_comment_count: 3 }, error: null },
      expected: { status: "allowed", reason: "active_member", profileId: "prof-1", publishedCommentCount: 3 }
    },
    {
      name: "ineligible",
      rpcResult: { data: { status: "blocked", reason: "comment_privilege_restricted", profile_id: "prof-2", published_comment_count: 0 }, error: null },
      expected: { status: "blocked", reason: "comment_privilege_restricted", profileId: "prof-2", publishedCommentCount: 0 }
    },
    {
      name: "expired_or_revoked",
      rpcResult: { data: null, error: { code: "42501", status: 401, message: "permission denied for function reader_comment_eligibility" } },
      expected: { status: "blocked", reason: "authentication_required", profileId: null, publishedCommentCount: 0 }
    }
  ];

  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args);
  try {
    for (const scenario of scenarios) {
      const { stagingReaderDiscussionService } = loadTs("src/services/communications.ts", {
        "../platform/supabase": {
          getStagingSupabaseClient: () => ({
            auth: {
              getSession: async () => ({ data: { session: { user: { id: "u1" } } }, error: null })
            },
            rpc: async () => scenario.rpcResult
          })
        }
      });
      const res = await stagingReaderDiscussionService.getEligibility(CANONICAL_STORY_ID);
      assert.deepEqual(res, scenario.expected, scenario.name);
    }

    const { stagingReaderDiscussionService: failingService } = loadTs("src/services/communications.ts", {
      "../platform/supabase": {
        getStagingSupabaseClient: () => ({
          auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1" } } }, error: null })
          },
          rpc: async () => ({
            data: null,
            error: { code: "XX000", status: 500, message: "internal relation reader_comment_eligibility failure" }
          })
        })
      }
    });
    await assert.rejects(
      () => failingService.getEligibility(CANONICAL_STORY_ID),
      (err) => {
        assert.equal(err.message, "Discussion is temporarily unavailable.");
        assert.doesNotMatch(err.message, /reader_comment_eligibility|permission denied|relation|sql/i);
        return true;
      }
    );
    assert.ok(warnings.length >= 2, "diagnostics recorded in restricted console.warn without leaking SQL to UI");
    for (const entry of warnings) {
      assert.doesNotMatch(JSON.stringify(entry), /reader_comment_eligibility/);
    }
  } finally {
    console.warn = originalWarn;
  }
});

test("REM-06 invariant: frozen CA-01 discussion blobs remain byte-identical", () => {
  const sha = (rel) =>
    createHash("sha1")
      .update(Buffer.concat([Buffer.from("blob " + readFileSync(join(root, rel)).length + "\0"), readFileSync(join(root, rel))]))
      .digest("hex");
  assert.equal(sha("src/ui/ReaderDiscussion.tsx"), "f7ac3671f81b89170aaf1a4892e6095d280fd839");
  assert.equal(sha("tests/ca01-communications.test.mjs"), "fbd2f7b403f5d85c4b78a5f52176a2eaed32750d");
});

test("REM-07: unwrapped WordPress inline spans and anchors stay continuous in one paragraph without word/line splits", () => {
  const { parseArticleContent } = loadTs("src/reader/article-content.ts");
  const realMigratedSample =
    '<span style="color: #808080;"><strong>The</strong></span> ' +
    '<a href="https://healthtimes.co.zw/2023/04/20/zim-global-fund-indaba-spotlights-triple-threat-of-hivtb-and-ncds/">Global Fund</a> ' +
    "currently has three active investments in Zimbabwe, including one malaria grant of up to US$63 million. " +
    "This f" +
    '<a href="https://healthtimes.co.zw/2022/06/23/governments-announce-increased-financial-support-to-the-global-aids-response/">unding is allocated for 2021-2023</a> ' +
    "and supports Zimbabwe’s continued progress. " +
    '<blockquote><span style="color: #666699;">“Quoted guidance,” said Global Fund.</span></blockquote>' +
    "Closing paragraph.";

  const blocks = parseArticleContent(realMigratedSample, "https://healthtimes.co.zw/2023/04/26/global-fund/");
  assert.deepEqual(
    blocks.map((b) => b.kind),
    ["paragraph", "blockquote", "paragraph"],
    "top-level inline spans/anchors must stay in one paragraph before/after blockquote"
  );
  const firstText = blocks[0].inlines.map((i) => i.text).join("");
  assert.match(firstText, /^The Global Fund currently has three active investments/);
  assert.match(firstText, /This funding is allocated for 2021-2023 and supports/);
  assert.equal(blocks[0].inlines.find((i) => i.text === "The")?.strong, true);
  assert.equal(
    blocks[0].inlines.find((i) => i.text === "Global Fund")?.href,
    "https://healthtimes.co.zw/2023/04/20/zim-global-fund-indaba-spotlights-triple-threat-of-hivtb-and-ncds/"
  );
  assert.equal(
    blocks[0].inlines.find((i) => i.text === "unding is allocated for 2021-2023")?.href,
    "https://healthtimes.co.zw/2022/06/23/governments-announce-increased-financial-support-to-the-global-aids-response/"
  );

  // Span/anchor wrapping an image must still promote cleanly to a figure block and block unsafe schemes.
  const imgBlocks = parseArticleContent(
    '<span><a href="/photo/"><img src="/wp-content/uploads/pic.jpg" alt="Malaria map"></a></span>' +
      '<a href="javascript:alert(1)">bad</a>',
    "https://healthtimes.co.zw/"
  );
  assert.equal(imgBlocks[0].kind, "figure");
  assert.equal(imgBlocks[0].href, "https://healthtimes.co.zw/photo/");
  assert.equal(imgBlocks[1].kind, "paragraph");
  assert.equal(imgBlocks[1].inlines[0].href, null);
});

test("REM-08: articleStructuredData builds safe unique NewsArticle JSON-LD without premium body leaks", () => {
  const seo = loadTs("src/seo/route-metadata.ts");
  const graph = seo.articleStructuredData({
    title: "Global Fund Allocates US$63 million To Fight Malaria In Zimbabwe",
    standfirst: "Up to US$63 million allocated for malaria elimination.",
    canonicalUrl: "https://healthtimes.co.zw/2023/04/26/global-fund-allocates-us63-million-to-fight-malaria-in-zimbabwe/",
    publishedAt: "2023-04-26T16:17:00Z",
    modifiedAt: "2023-04-26T17:00:00Z",
    author: { displayName: "Michael Gwarisa", slug: "michael-gwarisa" },
    primarySection: { name: "Public Health", slug: "public-health" },
    heroMedia: { publicUrl: "https://healthtimes-media.pages.dev/wordpress/2018/01/87953765_c0093043-feeding_mosquito-spl.jpg" },
    bodyHtml: "<p>SECRET_PREMIUM_BODY_MUST_NEVER_LEAK</p>"
  });

  assert.equal(graph["@context"], "https://schema.org");
  const newsArticle = graph["@graph"].find((n) => n["@type"] === "NewsArticle");
  assert.ok(newsArticle);
  assert.equal(newsArticle.headline, "Global Fund Allocates US$63 million To Fight Malaria In Zimbabwe");
  assert.deepEqual(newsArticle.image, [
    "https://healthtimes-media.pages.dev/wordpress/2018/01/87953765_c0093043-feeding_mosquito-spl.jpg"
  ]);
  assert.equal(newsArticle.articleSection, "Public Health");
  assert.doesNotMatch(JSON.stringify(graph), /SECRET_PREMIUM_BODY_MUST_NEVER_LEAK/);

  assert.equal(seo.articleStructuredData({ title: "Fixture", canonicalUrl: null }), null);
  assert.equal(seo.articleStructuredData({ title: "Unsafe", canonicalUrl: "http://healthtimes.co.zw/foo/" }), null);
  assert.doesNotMatch(seo.serializeJsonLd({ x: "</script><script>alert(1)</script>" }), /<\/script>/i);

  const head = read("src/seo/RouteSeoHead.tsx");
  assert.match(head, /<script type="application\/ld\+json">\{serializeJsonLd\(structuredData\)\}<\/script>/);
  assert.doesNotMatch(head, /dangerouslySetInnerHTML/, "react-helmet-async drops dangerouslySetInnerHTML inside Head");
  const article = read("app/article/[id].tsx");
  assert.match(article, /\{!initialStory && <ArticleSeoHead story=\{story\} \/>\}/, "prevents duplicate JSON-LD with +not-found CapabilityHead");
});
