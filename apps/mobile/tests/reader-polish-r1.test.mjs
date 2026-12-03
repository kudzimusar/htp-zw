import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(root, "..", "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const readRepo = (path) => readFileSync(join(repoRoot, path), "utf8");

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
    if (Object.prototype.hasOwnProperty.call(mocks, specifier)) {
      return mocks[specifier];
    }
    if (specifier === "react/jsx-runtime") {
      return { jsx: () => null, jsxs: () => null, Fragment: "Fragment" };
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
    react: { useEffect() {}, useMemo: (fn) => fn(), useState: (v) => [v, () => {}] },
    "react-native": { Pressable: {}, StyleSheet: { create: (x) => x }, Text: {}, View: {} },
    "expo-router": { useRouter: () => ({ push() {} }) },
    "../services": { services: {} },
    "../theme/AppearanceProvider": { useAppearance: () => ({ palette: {} }) },
    "../theme/tokens": { layout: { touchMin: 44 }, radius: { md: 8, sm: 4 }, spacing: { xs: 4, lg: 16, md: 12, sm: 8, xl: 24 } },
    "./ReaderDiscussion": { ReaderDiscussionPanel: () => null }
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
  const notFound = read("app/+not-found.tsx");
  assert.match(notFound, /<script type="application\/ld\+json">\{serializeJsonLd\(seo\.structuredData\)\}<\/script>/);
  assert.doesNotMatch(notFound, /dangerouslySetInnerHTML/, "CapabilityHead must not drop JSON-LD on hydration");
  const article = read("app/article/[id].tsx");
  assert.match(article, /\{!initialStory && <ArticleSeoHead story=\{story\} \/>\}/, "prevents duplicate JSON-LD with +not-found CapabilityHead");
  const vercel = JSON.parse(readRepo("vercel.json"));
  const articleRewrite = vercel.rewrites.find((r) => r.source === "/article/:id*");
  assert.equal(articleRewrite?.destination, "/api/public?kind=page&htpPath=/article/:id*");
});

function createHookHarness() {
  const jsxFactory = (type, props) => ({ type, props: props || {} });
  const slots = new Map();
  let currentPath = "root";
  let cursor = 0;
  let dirty = false;
  const pendingEffects = [];

  const getStore = (path) => {
    let store = slots.get(path);
    if (!store) {
      store = { states: [], memos: [], effects: [] };
      slots.set(path, store);
    }
    return store;
  };

  const hooks = {
    useState(initial) {
      const store = getStore(currentPath);
      const index = cursor++;
      if (index >= store.states.length) {
        store.states[index] = typeof initial === "function" ? initial() : initial;
      }
      const setState = (next) => {
        const value = typeof next === "function" ? next(store.states[index]) : next;
        if (!Object.is(store.states[index], value)) {
          store.states[index] = value;
          dirty = true;
        }
      };
      return [store.states[index], setState];
    },
    useMemo(factory, deps) {
      const store = getStore(currentPath);
      const index = cursor++;
      const prev = store.memos[index];
      const changed = !prev || !deps || deps.length !== prev.deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]));
      if (changed) {
        store.memos[index] = { value: factory(), deps: deps ? [...deps] : [] };
      }
      return store.memos[index].value;
    },
    useEffect(effect, deps) {
      const store = getStore(currentPath);
      const index = cursor++;
      const prev = store.effects[index];
      const changed = !prev || !deps || deps.length !== prev.deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]));
      if (changed) {
        pendingEffects.push({ store, index, effect, deps: deps ? [...deps] : [] });
      }
    }
  };

  function expand(node, path = "root") {
    if (node == null || typeof node === "boolean" || typeof node === "string" || typeof node === "number") {
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((child, i) => expand(child, path + "[" + i + "]"));
    }
    if (typeof node.type === "function") {
      const prevPath = currentPath;
      const prevCursor = cursor;
      currentPath = path;
      cursor = 0;
      const rendered = node.type(node.props);
      currentPath = prevPath;
      cursor = prevCursor;
      return expand(rendered, path + ">0");
    }
    const nextProps = { ...node.props };
    if ("children" in nextProps) {
      nextProps.children = expand(nextProps.children, path + ".c");
    }
    return { type: node.type, props: nextProps };
  }

  async function renderAndSettle(element) {
    let tree = null;
    for (let pass = 0; pass < 12; pass++) {
      dirty = false;
      pendingEffects.length = 0;
      tree = expand(element, "root");
      const batch = pendingEffects.splice(0);
      for (const item of batch) {
        const prev = item.store.effects[item.index];
        if (prev?.cleanup) prev.cleanup();
        const cleanup = item.effect();
        item.store.effects[item.index] = { deps: item.deps, cleanup: typeof cleanup === "function" ? cleanup : null };
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (!dirty) break;
    }
    return tree;
  }

  function flattenText(node, out = []) {
    if (node == null || typeof node === "boolean") return out;
    if (typeof node === "string" || typeof node === "number") {
      out.push(String(node));
      return out;
    }
    if (Array.isArray(node)) {
      for (const child of node) flattenText(child, out);
      return out;
    }
    if (node.props && "children" in node.props) flattenText(node.props.children, out);
    return out;
  }

  function findNodes(node, predicate, out = []) {
    if (!node || typeof node !== "object") return out;
    if (Array.isArray(node)) {
      for (const child of node) findNodes(child, predicate, out);
      return out;
    }
    if (predicate(node)) out.push(node);
    if (node.props && "children" in node.props) findNodes(node.props.children, predicate, out);
    return out;
  }

  return { jsxFactory, hooks, renderAndSettle, flattenText, findNodes };
}

test("F-02 rendered integration: anonymous, eligible, ineligible, expired/revoked, backend error, and non-canonical states coordinate cleanly", async () => {
  const palette = {
    border: "#ddd",
    paper: "#fff",
    paperMuted: "#f5f5f5",
    ink: "#111",
    inkMuted: "#555",
    blue: "#0055aa"
  };
  const tokens = {
    colors: { warning: "#b45309" },
    layout: { touchMin: 44 },
    radius: { md: 8, sm: 4 },
    spacing: { xs: 4, lg: 16, md: 12, sm: 8, xl: 24 }
  };
  const publishedComments = [
    {
      id: "c-1",
      storyId: CANONICAL_STORY_ID,
      parentCommentId: null,
      displayName: "Dr Tendai Moyo",
      body: "Important update on district clinic stocks.",
      edited: false,
      createdAt: "2026-10-30T10:00:00Z"
    },
    {
      id: "c-2",
      storyId: CANONICAL_STORY_ID,
      parentCommentId: "c-1",
      displayName: "Chipo Ndlovu",
      body: "Thank you for clarifying supply timelines.",
      edited: true,
      createdAt: "2026-10-30T10:05:00Z"
    }
  ];

  async function renderScenario({ session, rpcImpl, canonicalStoryId = CANONICAL_STORY_ID }) {
    const harness = createHookHarness();
    const jsxRuntime = {
      jsx: harness.jsxFactory,
      jsxs: harness.jsxFactory,
      Fragment: "Fragment"
    };
    const rn = {
      Pressable: "Pressable",
      StyleSheet: { create: (x) => x },
      Text: "Text",
      TextInput: "TextInput",
      View: "View"
    };
    const pushedRoutes = [];
    let currentClient = {
      auth: {
        getSession: async () => ({ data: { session }, error: null })
      },
      rpc: rpcImpl
    };
    const originalWarn = console.warn;
    console.warn = () => {};
    try {
      const comms = ts.transpileModule(read("src/services/communications.ts"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
      }).outputText;
      const commsMod = { exports: {} };
      new Function("module", "exports", "require", comms)(commsMod, commsMod.exports, (spec) => {
        if (spec === "../platform/supabase") return { getStagingSupabaseClient: () => currentClient };
        throw new Error("Unexpected comms require: " + spec);
      });

      const readerDiscussionService = {
        ...commsMod.exports.stagingReaderDiscussionService,
        listPublic: async () => publishedComments
      };
      let eligibilityCalls = 0;
      const trackedService = {
        ...readerDiscussionService,
        getEligibility: async (storyId) => {
          eligibilityCalls += 1;
          return readerDiscussionService.getEligibility(storyId);
        }
      };

      const loadUi = (relPath, extra = {}) => {
        const output = ts.transpileModule(read(relPath), {
          compilerOptions: {
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2022,
            jsx: ts.JsxEmit.ReactJSX
          }
        }).outputText;
        const mod = { exports: {} };
        new Function("module", "exports", "require", output)(mod, mod.exports, (spec) => {
          if (spec === "react/jsx-runtime") return jsxRuntime;
          if (spec === "react") return harness.hooks;
          if (spec === "react-native") return rn;
          if (spec === "expo-router") return { useRouter: () => ({ push: (r) => pushedRoutes.push(r) }) };
          if (spec === "../services") return { services: { readerDiscussion: trackedService } };
          if (spec === "../theme/AppearanceProvider") return { useAppearance: () => ({ palette }) };
          if (spec === "../theme/tokens") return tokens;
          if (Object.prototype.hasOwnProperty.call(extra, spec)) return extra[spec];
          throw new Error("Unexpected UI require: " + spec);
        });
        return mod.exports;
      };

      const { ReaderDiscussionPanel } = loadUi("src/ui/ReaderDiscussion.tsx");
      const { ReaderDiscussionSection } = loadUi("src/ui/ReaderDiscussionSignInPrompt.tsx", {
        "./ReaderDiscussion": { ReaderDiscussionPanel }
      });

      const tree = await harness.renderAndSettle({
        type: ReaderDiscussionSection,
        props: {
          canonicalStoryId,
          discussionService: trackedService,
          Panel: ReaderDiscussionPanel
        }
      });
      const text = harness.flattenText(tree).join(" ");
      const inputs = harness.findNodes(tree, (n) => n.type === "TextInput");
      const pressables = harness.findNodes(tree, (n) => n.type === "Pressable");
      const signInButton = pressables.find((n) => harness.flattenText(n).includes("Sign in"));
      return { tree, text, inputs, pressables, signInButton, pushedRoutes, eligibilityCalls };
    } finally {
      console.warn = originalWarn;
    }
  }

  // 1. Anonymous visitor: public comments visible, single sign-in prompt, NO duplicate blocked text, NO write inputs, 1 eligibility check
  const anon = await renderScenario({ session: null, rpcImpl: async () => { throw new Error("RPC must not run anonymously"); } });
  assert.match(anon.text, /Dr Tendai Moyo/);
  assert.match(anon.text, /Important update on district clinic stocks\./);
  assert.match(anon.text, /Sign in to join the discussion\./);
  assert.doesNotMatch(anon.text, /Commenting is currently unavailable for this account or story\./);
  assert.equal(anon.inputs.length, 0);
  assert.equal(anon.pressables.length, 1);
  assert.ok(anon.signInButton);
  anon.signInButton.props.onPress();
  assert.deepEqual(anon.pushedRoutes, ["/account-access"]);
  assert.equal(anon.eligibilityCalls, 1);

  // 2. Authenticated eligible visitor: renders composer via frozen ReaderDiscussionPanel without anonymous banner
  const eligible = await renderScenario({
    session: { user: { id: "reader-1" } },
    rpcImpl: async () => ({
      data: { status: "allowed", reason: "active_member", profile_id: "prof-1", published_comment_count: 2 },
      error: null
    })
  });
  assert.match(eligible.text, /Dr Tendai Moyo/);
  assert.match(eligible.text, /Add a comment/);
  assert.match(eligible.text, /Submit/);
  assert.doesNotMatch(eligible.text, /Sign in to join the discussion\./);
  assert.equal(eligible.inputs.length, 1);

  // 3. Authenticated ineligible visitor: delegates to frozen panel, zero anonymous sign-in CTA
  const ineligible = await renderScenario({
    session: { user: { id: "reader-2" } },
    rpcImpl: async () => ({
      data: { status: "blocked", reason: "comment_privilege_restricted", profile_id: "prof-2", published_comment_count: 0 },
      error: null
    })
  });
  assert.match(ineligible.text, /Commenting is currently unavailable for this account or story\./);
  assert.doesNotMatch(ineligible.text, /Sign in to join the discussion\./);
  assert.equal(ineligible.inputs.length, 0);

  // 4. Expired or revoked session (HTTP 401 / SQL 42501): degrades to single sign-in prompt with public reading
  const expired = await renderScenario({
    session: { user: { id: "expired-user" } },
    rpcImpl: async () => ({
      data: null,
      error: { code: "42501", status: 401, message: "permission denied for function reader_comment_eligibility" }
    })
  });
  assert.match(expired.text, /Important update on district clinic stocks\./);
  assert.match(expired.text, /Sign in to join the discussion\./);
  assert.doesNotMatch(expired.text, /Commenting is currently unavailable for this account or story\./);
  assert.doesNotMatch(expired.text, /permission denied|reader_comment_eligibility/i);
  assert.equal(expired.inputs.length, 0);
  assert.equal(expired.eligibilityCalls, 1);

  // 5. Unexpected backend error (HTTP 500): clean unavailable notice without SQL leaks or write controls
  const failed = await renderScenario({
    session: { user: { id: "reader-3" } },
    rpcImpl: async () => ({
      data: null,
      error: { code: "XX000", status: 500, message: "internal relation reader_comment_eligibility failure" }
    })
  });
  assert.match(failed.text, /Discussion is temporarily unavailable\./);
  assert.doesNotMatch(failed.text, /reader_comment_eligibility|internal relation|permission denied/i);
  assert.doesNotMatch(failed.text, /Sign in to join the discussion\./);
  assert.equal(failed.inputs.length, 0);
  assert.equal(failed.pressables.length, 0);

  // 6. Non-canonical article (null canonicalStoryId): preserves frozen unavailable state
  const nonCanonical = await renderScenario({
    session: null,
    canonicalStoryId: null,
    rpcImpl: async () => { throw new Error("RPC must not run"); }
  });
  assert.match(nonCanonical.text, /Discussion isn't available for this article yet\./);
  assert.doesNotMatch(nonCanonical.text, /Sign in to join the discussion\./);

  // 7. Article route uses coordinated ReaderDiscussionSection (no side-by-side duplicate siblings)
  const articleSrc = read("app/article/[id].tsx");
  assert.match(articleSrc, /<ReaderDiscussionSection canonicalStoryId=\{story\.canonicalStoryId\} Panel=\{ReaderDiscussionPanel\} \/>/);
  assert.doesNotMatch(articleSrc, /<ReaderDiscussionSignInPrompt\b/);
});
