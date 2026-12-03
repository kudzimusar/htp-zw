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
    react: {
      useCallback: (fn) => fn,
      useEffect() {},
      useMemo: (fn) => fn(),
      useRef: (v) => ({ current: v }),
      useState: (v) => [v, () => {}]
    },
    "react-native": {
      AppState: { addEventListener: () => ({ remove() {} }) },
      Pressable: {},
      StyleSheet: { create: (x) => x },
      Text: {},
      View: {}
    },
    "expo-router": { usePathname: () => "/article/test", useRouter: () => ({ push() {} }) },
    "../platform/config": { hasStagingConfig: false },
    "../platform/supabase": { getStagingSupabaseClient: () => { throw new Error("not configured"); } },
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
  let activePaths = new Set();
  let currentPath = "root";
  let cursor = 0;
  let dirty = false;
  let lastElement = null;
  const pendingEffects = [];

  const getStore = (path) => {
    let store = slots.get(path);
    if (!store) {
      store = { states: [], memos: [], refs: [], callbacks: [], effects: [] };
      slots.set(path, store);
    }
    return store;
  };

  const depsChanged = (prevDeps, nextDeps) =>
    !prevDeps ||
    !nextDeps ||
    nextDeps.length !== prevDeps.length ||
    nextDeps.some((d, i) => !Object.is(d, prevDeps[i]));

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
    useRef(initial) {
      const store = getStore(currentPath);
      const index = cursor++;
      if (index >= store.refs.length) {
        store.refs[index] = { current: initial };
      }
      return store.refs[index];
    },
    useMemo(factory, deps) {
      const store = getStore(currentPath);
      const index = cursor++;
      const prev = store.memos[index];
      if (!prev || depsChanged(prev.deps, deps)) {
        store.memos[index] = { value: factory(), deps: deps ? [...deps] : [] };
      }
      return store.memos[index].value;
    },
    useCallback(fn, deps) {
      const store = getStore(currentPath);
      const index = cursor++;
      const prev = store.callbacks[index];
      if (!prev || depsChanged(prev.deps, deps)) {
        store.callbacks[index] = { fn, deps: deps ? [...deps] : [] };
      }
      return store.callbacks[index].fn;
    },
    useEffect(effect, deps) {
      const store = getStore(currentPath);
      const index = cursor++;
      const prev = store.effects[index];
      if (!prev || depsChanged(prev.deps, deps)) {
        pendingEffects.push({ store, index, effect, deps: deps ? [...deps] : [] });
      }
    }
  };

  function expand(node, path = "root", nextActive) {
    if (node == null || typeof node === "boolean" || typeof node === "string" || typeof node === "number") {
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((child, i) => expand(child, path + "[" + i + "]", nextActive));
    }
    if (typeof node.type === "function") {
      nextActive.add(path);
      const prevPath = currentPath;
      const prevCursor = cursor;
      currentPath = path;
      cursor = 0;
      const rendered = node.type(node.props);
      currentPath = prevPath;
      cursor = prevCursor;
      return expand(rendered, path + ">0", nextActive);
    }
    const nextProps = { ...node.props };
    if ("children" in nextProps) {
      nextProps.children = expand(nextProps.children, path + ".c", nextActive);
    }
    return { type: node.type, props: nextProps };
  }

  function cleanupRemovedPaths(nextActive) {
    for (const oldPath of activePaths) {
      if (!nextActive.has(oldPath)) {
        const store = slots.get(oldPath);
        if (store) {
          for (const item of store.effects) {
            if (item?.cleanup) item.cleanup();
          }
          slots.delete(oldPath);
        }
      }
    }
    activePaths = nextActive;
  }

  function renderOnce(element) {
    lastElement = element;
    const nextActive = new Set();
    const tree = expand(element, "root", nextActive);
    cleanupRemovedPaths(nextActive);
    return tree;
  }

  function flushEffects() {
    const batch = pendingEffects.splice(0);
    for (const item of batch) {
      const prev = item.store.effects[item.index];
      if (prev?.cleanup) prev.cleanup();
      const cleanup = item.effect();
      item.store.effects[item.index] = {
        deps: item.deps,
        cleanup: typeof cleanup === "function" ? cleanup : null
      };
    }
  }

  async function renderAndSettle(element = lastElement) {
    let tree = null;
    for (let pass = 0; pass < 16; pass++) {
      dirty = false;
      pendingEffects.length = 0;
      tree = renderOnce(element);
      flushEffects();
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (!dirty) break;
    }
    return tree;
  }

  function snapshot(element = lastElement) {
    return renderOnce(element);
  }

  function unmount() {
    for (const store of slots.values()) {
      for (const item of store.effects) {
        if (item?.cleanup) item.cleanup();
      }
    }
    slots.clear();
    activePaths.clear();
    pendingEffects.length = 0;
    lastElement = null;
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

  return { jsxFactory, hooks, renderAndSettle, snapshot, unmount, flattenText, findNodes };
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
      AppState: { addEventListener: () => ({ remove() {} }) },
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
          if (spec === "expo-router") {
            return {
              usePathname: () => "/article/test",
              useRouter: () => ({ push: (r) => pushedRoutes.push(r) })
            };
          }
          if (spec === "../platform/config") return { hasStagingConfig: false };
          if (spec === "../platform/supabase") return { getStagingSupabaseClient: () => currentClient };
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

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMountedDriver({
  initialPath = "/article/story-a",
  stagingEnabled = true,
  useRealFocusSubscriber = false
} = {}) {
  const harness = createHookHarness();
  const jsxRuntime = { jsx: harness.jsxFactory, jsxs: harness.jsxFactory, Fragment: "Fragment" };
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

  let currentPathname = initialPath;
  let currentSession = null;
  let eligibilityCalls = 0;
  let rpcImpl = async () => ({ data: null, error: null });
  let listPublicImpl = async () => [];
  let authListeners = new Set();
  let subscribeAuthCalls = 0;
  let unsubscribeAuthCalls = 0;
  let focusListeners = new Set();
  let subscribeFocusCalls = 0;
  let unsubscribeFocusCalls = 0;
  const appStateListeners = new Set();
  const pushedRoutes = [];

  const mockSupabaseClient = {
    auth: {
      getSession: async () => ({ data: { session: currentSession }, error: null }),
      onAuthStateChange: (cb) => {
        subscribeAuthCalls += 1;
        authListeners.add(cb);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                unsubscribeAuthCalls += 1;
                authListeners.delete(cb);
              }
            }
          }
        };
      }
    },
    rpc: async (name, args) => rpcImpl(name, args)
  };

  const commsOut = ts.transpileModule(read("src/services/communications.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const commsMod = { exports: {} };
  new Function("module", "exports", "require", commsOut)(commsMod, commsMod.exports, (spec) => {
    if (spec === "../platform/supabase") return { getStagingSupabaseClient: () => mockSupabaseClient };
    throw new Error("Unexpected comms require: " + spec);
  });

  const service = {
    ...commsMod.exports.stagingReaderDiscussionService,
    getEligibility: async (storyId) => {
      eligibilityCalls += 1;
      return commsMod.exports.stagingReaderDiscussionService.getEligibility(storyId);
    },
    listPublic: async (storyId) => listPublicImpl(storyId)
  };

  const rn = {
    AppState: {
      addEventListener: (type, cb) => {
        if (type === "change") appStateListeners.add(cb);
        return {
          remove() {
            appStateListeners.delete(cb);
          }
        };
      }
    },
    Pressable: "Pressable",
    StyleSheet: { create: (x) => x },
    Text: "Text",
    TextInput: "TextInput",
    View: "View"
  };

  const loadUi = (relPath, extra = {}) => {
    const out = ts.transpileModule(read(relPath), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX
      }
    }).outputText;
    const mod = { exports: {} };
    new Function("module", "exports", "require", out)(mod, mod.exports, (spec) => {
      if (spec === "react/jsx-runtime") return jsxRuntime;
      if (spec === "react") return harness.hooks;
      if (spec === "react-native") return rn;
      if (spec === "expo-router") {
        return {
          usePathname: () => currentPathname,
          useRouter: () => ({ push: (r) => pushedRoutes.push(r) })
        };
      }
      if (spec === "../platform/config") return { hasStagingConfig: stagingEnabled };
      if (spec === "../platform/supabase") return { getStagingSupabaseClient: () => mockSupabaseClient };
      if (spec === "../services") return { services: { readerDiscussion: service } };
      if (spec === "../theme/AppearanceProvider") return { useAppearance: () => ({ palette }) };
      if (spec === "../theme/tokens") return tokens;
      if (Object.prototype.hasOwnProperty.call(extra, spec)) return extra[spec];
      throw new Error("Unexpected UI require: " + spec);
    });
    return mod.exports;
  };

  const { ReaderDiscussionPanel } = loadUi("src/ui/ReaderDiscussion.tsx");
  const { ReaderDiscussionSection, subscribeReaderFocus } = loadUi("src/ui/ReaderDiscussionSignInPrompt.tsx", {
    "./ReaderDiscussion": { ReaderDiscussionPanel }
  });

  const subscribeFocus = useRealFocusSubscriber
    ? (cb) => {
        subscribeFocusCalls += 1;
        const off = subscribeReaderFocus(cb);
        return () => {
          unsubscribeFocusCalls += 1;
          off();
        };
      }
    : (cb) => {
        subscribeFocusCalls += 1;
        focusListeners.add(cb);
        return () => {
          unsubscribeFocusCalls += 1;
          focusListeners.delete(cb);
        };
      };

  const elementFor = (storyId) => ({
    type: ReaderDiscussionSection,
    props: {
      canonicalStoryId: storyId,
      discussionService: service,
      Panel: ReaderDiscussionPanel,
      subscribeFocus
    }
  });

  const inspect = (tree) => {
    const text = harness.flattenText(tree).join(" ");
    const inputs = harness.findNodes(tree, (n) => n.type === "TextInput");
    const pressables = harness.findNodes(tree, (n) => n.type === "Pressable");
    return { tree, text, inputs, pressables };
  };

  return {
    harness,
    elementFor,
    inspect,
    mount: async (storyId = CANONICAL_STORY_ID) => inspect(await harness.renderAndSettle(elementFor(storyId))),
    rerender: async (storyId = CANONICAL_STORY_ID) => inspect(await harness.renderAndSettle(elementFor(storyId))),
    snapshot: (storyId = CANONICAL_STORY_ID) => inspect(harness.snapshot(elementFor(storyId))),
    unmount: () => harness.unmount(),
    setPathname: (nextPath) => {
      currentPathname = nextPath;
    },
    setSession: (nextSession) => {
      currentSession = nextSession;
    },
    setRpc: (fn) => {
      rpcImpl = fn;
    },
    setListPublic: (fn) => {
      listPublicImpl = fn;
    },
    emitAuth: (event, session) => {
      currentSession = session;
      for (const cb of [...authListeners]) cb(event, session);
    },
    emitFocus: () => {
      for (const cb of [...focusListeners]) cb();
    },
    emitAppState: (nextState) => {
      for (const cb of [...appStateListeners]) cb(nextState);
    },
    stats: () => ({
      eligibilityCalls,
      subscribeAuthCalls,
      unsubscribeAuthCalls,
      activeAuthListeners: authListeners.size,
      subscribeFocusCalls,
      unsubscribeFocusCalls,
      activeFocusListeners: focusListeners.size,
      activeAppStateListeners: appStateListeners.size,
      pushedRoutes
    })
  };
}

test("F-02-R3 mounted transitions: anonymous <-> authenticated, expired session, immediate composer hiding, race protection, focus return, errors, and unmount cleanup", async () => {
  const originalWarn = console.warn;
  console.warn = () => {};
  const STORY_A = "11111111-2222-4333-8444-555555555555";
  const STORY_B = "22222222-3333-4444-8555-666666666666";
  const SAMPLE_COMMENTS = [
    {
      id: "c-1",
      storyId: STORY_A,
      parentCommentId: null,
      displayName: "Dr Tendai Moyo",
      body: "Public clinical update.",
      edited: false,
      createdAt: "2026-10-30T10:00:00Z"
    }
  ];

  try {
    // Scenarios 1, 2 & 4: Anonymous -> Authenticated -> Sign-out while composer is visible (synchronous unmount before async fetch completes)
    {
      const d = createMountedDriver();
      d.setListPublic(async () => SAMPLE_COMMENTS);
      const initial = await d.mount(STORY_A);
      assert.match(initial.text, /Public clinical update\./);
      assert.match(initial.text, /Sign in to join the discussion\./);
      assert.equal(initial.inputs.length, 0);
      assert.equal(d.stats().eligibilityCalls, 1);

      // Emit INITIAL_SESSION on the same mounted instance -> must not re-query redundantly
      d.emitAuth("INITIAL_SESSION", null);
      await d.rerender(STORY_A);
      assert.equal(d.stats().eligibilityCalls, 1);

      // 1) Anonymous -> Authenticated while same component remains mounted
      d.setRpc(async () => ({
        data: { status: "allowed", reason: "active_member", profile_id: "prof-1", published_comment_count: 1 },
        error: null
      }));
      d.emitAuth("SIGNED_IN", { user: { id: "u-1" } });
      const signedIn = await d.rerender(STORY_A);
      assert.match(signedIn.text, /Add a comment/);
      assert.match(signedIn.text, /Submit/);
      assert.doesNotMatch(signedIn.text, /Sign in to join the discussion\./);
      assert.equal(signedIn.inputs.length, 1);

      // 4) Sign-out while comment composer is visible -> composer disappears SYNCHRONOUSLY while listPublic is still pending!
      const slowAnonComments = deferred();
      d.setListPublic(() => slowAnonComments.promise);
      d.emitAuth("SIGNED_OUT", null);
      const immediate = d.snapshot(STORY_A);
      assert.equal(immediate.inputs.length, 0, "composer TextInput must disappear immediately on sign-out");
      assert.doesNotMatch(immediate.text, /Add a comment|Submit/);
      assert.match(immediate.text, /Sign in to join the discussion\./);
      assert.doesNotMatch(immediate.text, /Commenting is currently unavailable for this account or story\./);

      // 2) After public comments settle, anonymous public reading is intact
      slowAnonComments.resolve(SAMPLE_COMMENTS);
      const afterSignOut = await d.rerender(STORY_A);
      assert.match(afterSignOut.text, /Public clinical update\./);
      assert.match(afterSignOut.text, /Sign in to join the discussion\./);
      assert.equal(afterSignOut.inputs.length, 0);
      d.unmount();
    }

    // Scenario 3: Eligible session -> expired/revoked session via focus / route return from /account-access
    {
      const d = createMountedDriver({ initialPath: "/article/story-a" });
      d.setSession({ user: { id: "u-2" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ({
        data: { status: "allowed", reason: "active_member", profile_id: "prof-2", published_comment_count: 1 },
        error: null
      }));
      const mountedAuth = await d.mount(STORY_A);
      assert.equal(mountedAuth.inputs.length, 1);

      // Simulate returning from /account-access (or focus regain) after server session expiry/revocation
      d.setPathname("/account-access");
      await d.rerender(STORY_A);
      d.setRpc(async () => ({
        data: null,
        error: { code: "42501", status: 401, message: "permission denied for function reader_comment_eligibility" }
      }));
      d.setPathname("/article/story-a");
      const afterReturn = await d.rerender(STORY_A);
      assert.equal(afterReturn.inputs.length, 0);
      assert.match(afterReturn.text, /Public clinical update\./);
      assert.match(afterReturn.text, /Sign in to join the discussion\./);
      assert.doesNotMatch(afterReturn.text, /permission denied|reader_comment_eligibility/i);

      // Also verify invalidated TOKEN_REFRESHED (session=null) transitions away from composer immediately
      d.setRpc(async () => ({
        data: { status: "allowed", reason: "active_member", profile_id: "prof-2", published_comment_count: 1 },
        error: null
      }));
      d.emitAuth("SIGNED_IN", { user: { id: "u-2" } });
      const reSigned = await d.rerender(STORY_A);
      assert.equal(reSigned.inputs.length, 1);
      d.emitAuth("TOKEN_REFRESHED", null);
      const tokenGone = d.snapshot(STORY_A);
      assert.equal(tokenGone.inputs.length, 0);
      assert.match(tokenGone.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 5: Delayed old authenticated response arriving AFTER sign-out cannot restore composer
    {
      const d = createMountedDriver();
      d.setListPublic(async () => SAMPLE_COMMENTS);
      await d.mount(STORY_A);

      const slowAuthCheck = deferred();
      d.setRpc(() => slowAuthCheck.promise);
      d.emitAuth("SIGNED_IN", { user: { id: "u-slow" } });

      // User signs out while slow auth check is still pending
      d.emitAuth("SIGNED_OUT", null);
      await d.rerender(STORY_A);

      // Now old slow authenticated response finally resolves as allowed -> MUST be ignored!
      slowAuthCheck.resolve({
        data: { status: "allowed", reason: "active_member", profile_id: "prof-slow", published_comment_count: 1 },
        error: null
      });
      const finalState = await d.rerender(STORY_A);
      assert.equal(finalState.inputs.length, 0, "stale authenticated response after sign-out must not restore composer");
      assert.match(finalState.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 6: Delayed old anonymous response arriving AFTER sign-in cannot downgrade authenticated state
    {
      const d = createMountedDriver();
      const slowAnonCheck = deferred();
      let useSlow = true;
      d.setSession({ user: { id: "u-race" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => {
        if (useSlow) {
          useSlow = false;
          return slowAnonCheck.promise;
        }
        return {
          data: { status: "allowed", reason: "active_member", profile_id: "prof-fast", published_comment_count: 1 },
          error: null
        };
      });

      // Kick off initial mount without awaiting the slow eligibility check
      d.harness.renderAndSettle(d.elementFor(STORY_A));
      await new Promise((r) => setTimeout(r, 0));

      // Sign-in happens and finishes quickly
      d.emitAuth("SIGNED_IN", { user: { id: "u-fast" } });
      const signedInState = await d.rerender(STORY_A);
      assert.equal(signedInState.inputs.length, 1);

      // Delayed old anonymous result arrives now -> MUST be ignored!
      slowAnonCheck.resolve({
        data: null,
        error: { code: "42501", status: 401, message: "JWT expired" }
      });
      const finalState = await d.rerender(STORY_A);
      assert.equal(finalState.inputs.length, 1, "delayed anonymous result must not hide newer authenticated composer");
      assert.doesNotMatch(finalState.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 7: Rapid story/session transitions drop stale Story A responses and keep final Story B state
    {
      const d = createMountedDriver();
      const storyAList = deferred();
      d.setListPublic(async (storyId) => {
        if (storyId === STORY_A) return storyAList.promise;
        return [
          {
            id: "c-b",
            storyId: STORY_B,
            parentCommentId: null,
            displayName: "Chipo Ndlovu",
            body: "Story B public observation.",
            edited: false,
            createdAt: "2026-10-30T11:00:00Z"
          }
        ];
      });
      d.harness.renderAndSettle(d.elementFor(STORY_A));
      await new Promise((r) => setTimeout(r, 0));

      // Rapidly switch to Story B + flip auth to signed-in -> signed-out
      await d.rerender(STORY_B);
      d.setRpc(async () => ({
        data: { status: "allowed", reason: "active_member", profile_id: "prof-b", published_comment_count: 1 },
        error: null
      }));
      d.emitAuth("SIGNED_IN", { user: { id: "u-b" } });
      d.emitAuth("SIGNED_OUT", null);

      // Late Story A public comments resolve after Story B became active
      storyAList.resolve(SAMPLE_COMMENTS);
      const finalB = await d.rerender(STORY_B);
      assert.match(finalB.text, /Story B public observation\./);
      assert.doesNotMatch(finalB.text, /Public clinical update\./);
      assert.equal(finalB.inputs.length, 0);
      d.unmount();
    }

    // Scenario 8: Unexpected backend error on mounted focus refresh hides composer safely with zero SQL leak
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-err" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ({
        data: { status: "allowed", reason: "active_member", profile_id: "prof-err", published_comment_count: 1 },
        error: null
      }));
      const okState = await d.mount(STORY_A);
      assert.equal(okState.inputs.length, 1);

      d.setRpc(async () => ({
        data: null,
        error: { code: "XX000", status: 500, message: "internal relation reader_comment_eligibility failure" }
      }));
      d.emitFocus();
      const errState = await d.rerender(STORY_A);
      assert.equal(errState.inputs.length, 0);
      assert.match(errState.text, /Discussion is temporarily unavailable\./);
      assert.doesNotMatch(errState.text, /reader_comment_eligibility|internal relation/i);
      d.unmount();
    }

    // Scenario 9: Unmount unsubscribes auth + focus listeners once cleanly and ignores late async settlements
    {
      const d = createMountedDriver();
      const pendingList = deferred();
      d.setListPublic(() => pendingList.promise);
      await d.mount(STORY_A);
      const beforeUnmount = d.stats();
      assert.equal(beforeUnmount.subscribeAuthCalls, 1);
      assert.equal(beforeUnmount.subscribeFocusCalls, 1);
      assert.equal(beforeUnmount.activeAuthListeners, 1);
      assert.equal(beforeUnmount.activeFocusListeners, 1);

      d.unmount();
      const afterUnmount = d.stats();
      assert.equal(afterUnmount.unsubscribeAuthCalls, 1);
      assert.equal(afterUnmount.unsubscribeFocusCalls, 1);
      assert.equal(afterUnmount.activeAuthListeners, 0);
      assert.equal(afterUnmount.activeFocusListeners, 0);

      // Resolve pending public comments AFTER unmount -> must not throw or leak
      pendingList.resolve(SAMPLE_COMMENTS);
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    console.warn = originalWarn;
  }
});

test("F-02-R5 pending revalidation fail-closed: unmounts stale write controls while authenticated eligibility is uncertain across all 11 mounted scenarios", async () => {
  const originalWarn = console.warn;
  console.warn = () => {};
  const STORY_A = "11111111-2222-4333-8444-555555555555";
  const STORY_B = "22222222-3333-4444-8555-666666666666";
  const ALLOWED_RPC = {
    data: { status: "allowed", reason: "active_member", profile_id: "prof-r5", published_comment_count: 1 },
    error: null
  };
  const SAMPLE_COMMENTS = [
    {
      id: "c-r5-1",
      storyId: STORY_A,
      parentCommentId: null,
      displayName: "Dr Tendai Moyo",
      body: "Public clinical update.",
      edited: false,
      createdAt: "2026-10-30T10:00:00Z"
    }
  ];

  const assertPendingCheckingWithoutComposer = (view, label) => {
    assert.equal(view.inputs.length, 0, `${label}: stale TextInput composer must unmount synchronously while eligibility is pending`);
    assert.doesNotMatch(view.text, /Add a comment|Submit/, `${label}: authenticated write controls must be hidden during pending revalidation`);
    assert.doesNotMatch(view.text, /Sign in to join the discussion\./, `${label}: must not flash anonymous sign-in CTA during pending revalidation`);
    assert.match(view.text, /Loading discussion…/, `${label}: must display truthful checking state`);
  };

  try {
    // Scenarios 1 & 5: Authenticated -> focus refresh hides composer synchronously before resolution -> valid response restores composer
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-focus" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      const mounted = await d.mount(STORY_A);
      assert.equal(mounted.inputs.length, 1);

      const pendingFocus = deferred();
      d.setRpc(() => pendingFocus.promise);
      d.emitFocus();

      const pendingView = d.snapshot(STORY_A);
      assertPendingCheckingWithoutComposer(pendingView, "1-focus-refresh");

      pendingFocus.resolve(ALLOWED_RPC);
      const restored = await d.rerender(STORY_A);
      assert.equal(restored.inputs.length, 1, "5-valid-eligible: composer restores after verified eligible response");
      assert.match(restored.text, /Add a comment/);
      d.unmount();
    }

    // Scenario 2: Authenticated -> real visibilitychange (document.visibilityState -> "visible") via subscribeReaderFocus hides composer while pending
    {
      const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
      const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, "document");
      const prevWindow = globalThis.window;
      const prevDocument = globalThis.document;
      const winListeners = new Map();
      const docListeners = new Map();

      globalThis.window = {
        addEventListener(type, fn) {
          if (!winListeners.has(type)) winListeners.set(type, new Set());
          winListeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
          winListeners.get(type)?.delete(fn);
        }
      };
      globalThis.document = {
        visibilityState: "hidden",
        addEventListener(type, fn) {
          if (!docListeners.has(type)) docListeners.set(type, new Set());
          docListeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
          docListeners.get(type)?.delete(fn);
        }
      };

      try {
        const d = createMountedDriver({ useRealFocusSubscriber: true });
        d.setSession({ user: { id: "u-r5-vis" } });
        d.setListPublic(async () => SAMPLE_COMMENTS);
        d.setRpc(async () => ALLOWED_RPC);
        const mounted = await d.mount(STORY_A);
        assert.equal(mounted.inputs.length, 1);
        const callsBefore = d.stats().eligibilityCalls;

        // Visibility change while still hidden must not trigger revalidation
        for (const fn of docListeners.get("visibilitychange") || []) fn();
        assert.equal(d.stats().eligibilityCalls, callsBefore);
        assert.equal(d.snapshot(STORY_A).inputs.length, 1);

        // Now tab becomes visible while eligibility RPC is deferred
        const pendingVis = deferred();
        d.setRpc(() => pendingVis.promise);
        globalThis.document.visibilityState = "visible";
        for (const fn of docListeners.get("visibilitychange") || []) fn();

        const pendingView = d.snapshot(STORY_A);
        assertPendingCheckingWithoutComposer(pendingView, "2-visibilitychange");

        pendingVis.resolve(ALLOWED_RPC);
        const restored = await d.rerender(STORY_A);
        assert.equal(restored.inputs.length, 1);
        d.unmount();
        assert.equal(winListeners.get("focus")?.size ?? 0, 0);
        assert.equal(docListeners.get("visibilitychange")?.size ?? 0, 0);
      } finally {
        if (hadWindow) globalThis.window = prevWindow;
        else delete globalThis.window;
        if (hadDocument) globalThis.document = prevDocument;
        else delete globalThis.document;
      }

      // Scenario 2b: Native foreground return (AppState "active") via subscribeReaderFocus also hides composer while pending
      {
        const d = createMountedDriver({ useRealFocusSubscriber: true });
        d.setSession({ user: { id: "u-r5-appstate" } });
        d.setListPublic(async () => SAMPLE_COMMENTS);
        d.setRpc(async () => ALLOWED_RPC);
        const mounted = await d.mount(STORY_A);
        assert.equal(mounted.inputs.length, 1);
        assert.equal(d.stats().activeAppStateListeners, 1);

        const callsBefore = d.stats().eligibilityCalls;
        d.emitAppState("background");
        assert.equal(d.stats().eligibilityCalls, callsBefore);
        assert.equal(d.snapshot(STORY_A).inputs.length, 1);

        const pendingForeground = deferred();
        d.setRpc(() => pendingForeground.promise);
        d.emitAppState("active");
        assertPendingCheckingWithoutComposer(d.snapshot(STORY_A), "2b-native-foreground");

        pendingForeground.resolve(ALLOWED_RPC);
        const restored = await d.rerender(STORY_A);
        assert.equal(restored.inputs.length, 1);
        d.unmount();
        assert.equal(d.stats().activeAppStateListeners, 0);
      }
    }

    // Scenario 3 & 6 (401/403): Authenticated -> route return from /account-access hides composer while pending -> 403/401 keeps hidden with single CTA
    for (const status of [401, 403]) {
      const d = createMountedDriver({ initialPath: "/article/story-a" });
      d.setSession({ user: { id: `u-r5-route-${status}` } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      const mounted = await d.mount(STORY_A);
      assert.equal(mounted.inputs.length, 1);

      d.setPathname("/account-access");
      await d.rerender(STORY_A);

      const pendingRoute = deferred();
      d.setRpc(() => pendingRoute.promise);
      d.setPathname("/article/story-a");
      const pendingView = await d.rerender(STORY_A);
      assertPendingCheckingWithoutComposer(pendingView, `3-route-return-${status}`);

      pendingRoute.resolve({
        data: null,
        error: { code: "42501", status, message: "permission denied for function reader_comment_eligibility" }
      });
      const revoked = await d.rerender(STORY_A);
      assert.equal(revoked.inputs.length, 0, `6-revoked-${status}: composer must remain hidden`);
      assert.match(revoked.text, /Public clinical update\./);
      assert.match(revoked.text, /Sign in to join the discussion\./);
      assert.doesNotMatch(revoked.text, /permission denied|reader_comment_eligibility/i);
      d.unmount();
    }

    // Scenario 4 & 7: Token refresh hides composer while pending -> network/server error shows sanitized unavailable notice without write controls
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-token" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      const mounted = await d.mount(STORY_A);
      assert.equal(mounted.inputs.length, 1);

      const pendingToken = deferred();
      d.setRpc(() => pendingToken.promise);
      d.emitAuth("TOKEN_REFRESHED", { user: { id: "u-r5-token" } });

      const pendingView = d.snapshot(STORY_A);
      assertPendingCheckingWithoutComposer(pendingView, "4-token-refresh");

      pendingToken.reject(new Error("ECONNRESET internal relation reader_comment_eligibility"));
      const errored = await d.rerender(STORY_A);
      assert.equal(errored.inputs.length, 0, "7a-network-error: no write controls allowed after error");
      assert.match(errored.text, /Discussion is temporarily unavailable\./);
      assert.doesNotMatch(errored.text, /ECONNRESET|reader_comment_eligibility|Sign in to join the discussion\./i);

      // Recover via focus refresh -> eligible, then verify HTTP 500 server error path similarly fails closed cleanly
      d.setRpc(async () => ALLOWED_RPC);
      d.emitFocus();
      const recovered = await d.rerender(STORY_A);
      assert.equal(recovered.inputs.length, 1);

      const pending500 = deferred();
      d.setRpc(() => pending500.promise);
      d.emitAuth("TOKEN_REFRESHED", { user: { id: "u-r5-token" } });
      assertPendingCheckingWithoutComposer(d.snapshot(STORY_A), "4b-token-refresh-before-500");

      pending500.resolve({
        data: null,
        error: { code: "XX000", status: 500, message: "internal relation reader_comment_eligibility failure" }
      });
      const serverErrored = await d.rerender(STORY_A);
      assert.equal(serverErrored.inputs.length, 0, "7b-server-500: no write controls allowed after server error");
      assert.match(serverErrored.text, /Discussion is temporarily unavailable\./);
      assert.doesNotMatch(serverErrored.text, /reader_comment_eligibility|internal relation|Sign in to join the discussion\./i);
      d.unmount();
    }

    // Scenario 8: Two concurrent refreshes — old response cannot restore stale permission (neither over newer denial nor while newer check is pending)
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-concurrent" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      const mounted = await d.mount(STORY_A);
      assert.equal(mounted.inputs.length, 1);

      // Start first pending refresh (focus)
      const refresh1 = deferred();
      d.setRpc(() => refresh1.promise);
      d.emitFocus();
      assertPendingCheckingWithoutComposer(d.snapshot(STORY_A), "8a-concurrent-first");

      // Trigger second concurrent forced refresh (TOKEN_REFRESHED) before refresh1 resolves
      const refresh2 = deferred();
      d.setRpc(() => refresh2.promise);
      d.emitAuth("TOKEN_REFRESHED", { user: { id: "u-r5-concurrent" } });
      assertPendingCheckingWithoutComposer(d.snapshot(STORY_A), "8b-concurrent-second");

      // Newer refresh2 settles as 401/revoked first -> old refresh1 later resolves as allowed -> MUST NOT restore composer
      refresh2.resolve({
        data: null,
        error: { code: "42501", status: 401, message: "JWT expired" }
      });
      const afterNewerDenial = await d.rerender(STORY_A);
      assert.equal(afterNewerDenial.inputs.length, 0);
      assert.match(afterNewerDenial.text, /Sign in to join the discussion\./);

      refresh1.resolve(ALLOWED_RPC);
      const afterStaleAllow = await d.rerender(STORY_A);
      assert.equal(afterStaleAllow.inputs.length, 0, "8-concurrent: older allowed response must never restore stale permission");
      assert.match(afterStaleAllow.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 8b: Older concurrent refresh resolves allowed BEFORE newer refresh settles -> still hidden while newer is pending
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-concurrent-order2" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      await d.mount(STORY_A);

      const refresh1 = deferred();
      d.setRpc(() => refresh1.promise);
      d.emitFocus();

      const refresh2 = deferred();
      d.setRpc(() => refresh2.promise);
      d.emitAuth("TOKEN_REFRESHED", { user: { id: "u-r5-concurrent-order2" } });

      refresh1.resolve(ALLOWED_RPC);
      const whileNewerPending = await d.rerender(STORY_A);
      assertPendingCheckingWithoutComposer(whileNewerPending, "8c-stale-early-allow-while-newer-pending");

      refresh2.resolve({
        data: null,
        error: { code: "42501", status: 403, message: "Forbidden" }
      });
      const finalDenied = await d.rerender(STORY_A);
      assert.equal(finalDenied.inputs.length, 0);
      assert.match(finalDenied.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 9: Sign-out during pending revalidation transitions immediately to read-only anonymous panel and ignores late resolve
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-signout" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      const mounted = await d.mount(STORY_A);
      assert.equal(mounted.inputs.length, 1);

      const pendingCheck = deferred();
      d.setRpc(() => pendingCheck.promise);
      d.emitFocus();
      assertPendingCheckingWithoutComposer(d.snapshot(STORY_A), "9-pre-signout-pending");

      const pendingList = deferred();
      d.setListPublic(() => pendingList.promise);
      d.emitAuth("SIGNED_OUT", null);
      const immediateSignOut = d.snapshot(STORY_A);
      assert.equal(immediateSignOut.inputs.length, 0);
      assert.match(immediateSignOut.text, /Sign in to join the discussion\./);

      pendingCheck.resolve(ALLOWED_RPC);
      pendingList.resolve(SAMPLE_COMMENTS);
      const finalAnon = await d.rerender(STORY_A);
      assert.equal(finalAnon.inputs.length, 0, "9-signout-pending: late allow cannot restore composer after sign-out");
      assert.match(finalAnon.text, /Public clinical update\./);
      assert.match(finalAnon.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 10: Article identity changes from STORY_A (authenticated) to STORY_B -> STORY_A eligibility cannot be reused even during initial render or pending check
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-story-switch" } });
      d.setListPublic(async () => []);
      d.setRpc(async (_name, args) => {
        if (args?.p_story_id === STORY_A) return ALLOWED_RPC;
        return { data: null, error: { code: "42501", status: 403, message: "Forbidden for story B" } };
      });
      const storyAView = await d.mount(STORY_A);
      assert.equal(storyAView.inputs.length, 1);

      const pendingStoryB = deferred();
      d.setRpc(() => pendingStoryB.promise);

      // Even on synchronous first render frame before useEffect runs, STORY_B must fail closed and never reuse STORY_A permission
      const immediateStoryB = d.snapshot(STORY_B);
      assertPendingCheckingWithoutComposer(immediateStoryB, "10a-article-switch-first-frame");

      const pendingStoryBEffect = await d.rerender(STORY_B);
      assertPendingCheckingWithoutComposer(pendingStoryBEffect, "10b-article-switch-pending");

      pendingStoryB.resolve({
        data: null,
        error: { code: "42501", status: 403, message: "Forbidden" }
      });
      const finalStoryB = await d.rerender(STORY_B);
      assert.equal(finalStoryB.inputs.length, 0);
      assert.match(finalStoryB.text, /Sign in to join the discussion\./);
      d.unmount();
    }

    // Scenario 11: Component unmount during pending revalidation cleans up subscriptions and ignores late settlement
    {
      const d = createMountedDriver();
      d.setSession({ user: { id: "u-r5-unmount" } });
      d.setListPublic(async () => SAMPLE_COMMENTS);
      d.setRpc(async () => ALLOWED_RPC);
      const mounted = await d.mount(STORY_A);
      assert.equal(mounted.inputs.length, 1);

      const pendingUnmount = deferred();
      d.setRpc(() => pendingUnmount.promise);
      d.emitFocus();
      assertPendingCheckingWithoutComposer(d.snapshot(STORY_A), "11-pending-before-unmount");

      d.unmount();
      const stats = d.stats();
      assert.equal(stats.activeAuthListeners, 0);
      assert.equal(stats.activeFocusListeners, 0);
      assert.equal(stats.unsubscribeAuthCalls, 1);
      assert.equal(stats.unsubscribeFocusCalls, 1);

      pendingUnmount.resolve(ALLOWED_RPC);
      await new Promise((r) => setTimeout(r, 0));
    }

    // Anonymous preservation: anonymous reader background refresh keeps public comments & sign-in prompt visible without flashing Loading discussion…
    {
      const d = createMountedDriver();
      d.setListPublic(async () => SAMPLE_COMMENTS);
      const anonInitial = await d.mount(STORY_A);
      assert.match(anonInitial.text, /Public clinical update\./);
      assert.match(anonInitial.text, /Sign in to join the discussion\./);
      assert.equal(anonInitial.inputs.length, 0);

      const slowAnonFocus = deferred();
      d.setSession({ user: { id: "slow" } });
      d.setRpc(() => slowAnonFocus.promise);
      d.emitFocus();
      const duringAnonRefresh = d.snapshot(STORY_A);
      assert.equal(duringAnonRefresh.inputs.length, 0);
      assert.match(duringAnonRefresh.text, /Public clinical update\./);
      assert.match(duringAnonRefresh.text, /Sign in to join the discussion\./);
      assert.doesNotMatch(duringAnonRefresh.text, /Loading discussion…/);

      slowAnonFocus.resolve({ data: null, error: { code: "42501", status: 401, message: "No session" } });
      const afterAnonRefresh = await d.rerender(STORY_A);
      assert.match(afterAnonRefresh.text, /Public clinical update\./);
      assert.match(afterAnonRefresh.text, /Sign in to join the discussion\./);
      d.unmount();
    }
  } finally {
    console.warn = originalWarn;
  }
});
