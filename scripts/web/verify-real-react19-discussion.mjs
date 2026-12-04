#!/usr/bin/env node
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";

function argValue(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const ROOT = path.resolve(argValue("--repo", process.cwd()));
const OUT_DIR = path.resolve(ROOT, argValue("--out", "r4-prejs-evidence/real-react19"));

const rootRequire = createRequire(path.join(ROOT, "package.json"));
const mobileRequire = createRequire(path.join(ROOT, "apps/mobile/package.json"));

const ts = mobileRequire("typescript");
let chromium;
try {
  ({ chromium } = rootRequire("@playwright/test"));
} catch {
  ({ chromium } = rootRequire("playwright"));
}

const reactDir = path.dirname(mobileRequire.resolve("react/package.json"));
const reactDomDir = path.dirname(mobileRequire.resolve("react-dom/package.json"));
const schedulerDir = path.dirname(mobileRequire.resolve("scheduler/package.json"));

fs.mkdirSync(OUT_DIR, { recursive: true });

function readFile(p) {
  return fs.readFileSync(p, "utf8");
}

function transpileTs(relPath) {
  const src = readFile(path.join(ROOT, relPath));
  return ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX
    }
  }).outputText;
}

const modules = {
  reactCjs: readFile(path.join(reactDir, "cjs/react.development.js")),
  reactJsxRuntimeCjs: readFile(path.join(reactDir, "cjs/react-jsx-runtime.development.js")),
  schedulerCjs: readFile(path.join(schedulerDir, "cjs/scheduler.development.js")),
  reactDomCjs: readFile(path.join(reactDomDir, "cjs/react-dom.development.js")),
  reactDomClientCjs: readFile(path.join(reactDomDir, "cjs/react-dom-client.development.js")),
  communicationsCjs: transpileTs("apps/mobile/src/services/communications.ts"),
  readerDiscussionCjs: transpileTs("apps/mobile/src/ui/ReaderDiscussion.tsx"),
  readerDiscussionPromptCjs: transpileTs("apps/mobile/src/ui/ReaderDiscussionSignInPrompt.tsx")
};

const htmlPage = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>HealthTimes Real React 19 Runtime Verification</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; margin: 24px; background: #f8fafc; color: #0f172a; }
    #app { max-width: 760px; margin: 0 auto; }
  </style>
</head>
<body>
  <div id="status-banner" style="max-width:760px;margin:0 auto 12px;font-size:12px;color:#475569;"></div>
  <div id="app"></div>
  <script>
    window.process = { env: { NODE_ENV: "development" } };
    window.IS_REACT_ACT_ENVIRONMENT = false;

    const __factories = {};
    const __cache = {};
    function __define(id, fn) { __factories[id] = fn; }
    function __require(id) {
      if (__cache[id]) return __cache[id].exports;
      const fn = __factories[id];
      if (!fn) throw new Error("Missing module: " + id);
      const module = { exports: {} };
      __cache[id] = module;
      fn(module, module.exports, __require);
      return module.exports;
    }

    __define("react", new Function("module", "exports", "require", ${JSON.stringify(modules.reactCjs)}));
    __define("react/jsx-runtime", new Function("module", "exports", "require", ${JSON.stringify(modules.reactJsxRuntimeCjs)}));
    __define("scheduler", new Function("module", "exports", "require", ${JSON.stringify(modules.schedulerCjs)}));
    __define("react-dom", new Function("module", "exports", "require", ${JSON.stringify(modules.reactDomCjs)}));
    __define("react-dom/client", new Function("module", "exports", "require", ${JSON.stringify(modules.reactDomClientCjs)}));

    // Real DOM-backed React Native primitives + controlled routing/auth/service bridge
    const React = __require("react");
    const ReactDOMClient = __require("react-dom/client");
    const { jsx, jsxs } = __require("react/jsx-runtime");

    function flattenStyle(style) {
      if (!style) return {};
      if (Array.isArray(style)) {
        return Object.assign({}, ...style.map(flattenStyle));
      }
      const css = {};
      for (const [k, v] of Object.entries(style)) {
        if (v == null) continue;
        if (typeof v === "number" && !["fontWeight", "opacity", "zIndex", "flexShrink", "flex"].includes(k)) {
          css[k] = v + "px";
        } else {
          css[k] = v;
        }
      }
      if ("paddingHorizontal" in css) { css.paddingLeft = css.paddingHorizontal; css.paddingRight = css.paddingHorizontal; delete css.paddingHorizontal; }
      if ("paddingVertical" in css) { css.paddingTop = css.paddingVertical; css.paddingBottom = css.paddingVertical; delete css.paddingVertical; }
      if (css.flexDirection) { css.display = "flex"; }
      return css;
    }

    const __harness = {
      pathname: "/article/story-a",
      pushedRoutes: [],
      session: null,
      authListeners: new Set(),
      subscribeAuthCalls: 0,
      unsubscribeAuthCalls: 0,
      eligibilityCalls: 0,
      rpcMode: "immediate",
      rpcImpl: async () => ({ data: null, error: null }),
      listPublicImpl: async () => [],
      root: null,
      storyId: "11111111-2222-4333-8444-555555555555",
      setHostState: null
    };

    const appStateListeners = new Set();

    __define("react-native", (module) => {
      module.exports = {
        AppState: {
          addEventListener(type, cb) {
            if (type === "change") appStateListeners.add(cb);
            return { remove() { appStateListeners.delete(cb); } };
          }
        },
        StyleSheet: { create: (obj) => obj },
        View: ({ testID, style, children }) =>
          jsx("div", {
            "data-testid": testID || undefined,
            style: flattenStyle(style),
            children
          }),
        Text: ({ testID, style, children }) =>
          jsx("span", {
            "data-testid": testID || undefined,
            style: Object.assign({ display: "block" }, flattenStyle(style)),
            children
          }),
        Pressable: ({ testID, accessibilityRole, style, onPress, children }) =>
          jsx("button", {
            type: "button",
            role: accessibilityRole || "button",
            "data-testid": testID || undefined,
            style: Object.assign({ cursor: "pointer", background: "#fff" }, flattenStyle(style)),
            onClick: onPress,
            children
          }),
        TextInput: ({ testID, value, onChangeText, placeholder, style }) =>
          jsx("input", {
            "data-testid": testID || "comment-composer-input",
            value: value || "",
            placeholder: placeholder || "",
            style: Object.assign({ padding: "8px", border: "1px solid #cbd5e1", width: "100%" }, flattenStyle(style)),
            onChange: (e) => onChangeText && onChangeText(e.target.value)
          })
      };
    });

    __define("expo-router", (module) => {
      module.exports = {
        usePathname: () => __harness.pathname,
        useRouter: () => ({ push: (r) => __harness.pushedRoutes.push(r) })
      };
    });

    __define("../platform/config", (module) => {
      module.exports = { hasStagingConfig: true };
    });

    const mockSupabaseClient = {
      auth: {
        getSession: async () => ({ data: { session: __harness.session }, error: null }),
        onAuthStateChange(cb) {
          __harness.subscribeAuthCalls += 1;
          __harness.authListeners.add(cb);
          return {
            data: {
              subscription: {
                unsubscribe() {
                  __harness.unsubscribeAuthCalls += 1;
                  __harness.authListeners.delete(cb);
                }
              }
            }
          };
        }
      },
      rpc: (name, args) => __harness.rpcImpl(name, args)
    };

    __define("../platform/supabase", (module) => {
      module.exports = { getStagingSupabaseClient: () => mockSupabaseClient };
    });

    __define("./communications", new Function("module", "exports", "require", ${JSON.stringify(modules.communicationsCjs)}));
    const comms = __require("./communications");

    const trackedDiscussionService = {
      ...comms.stagingReaderDiscussionService,
      getEligibility: async (storyId) => {
        __harness.eligibilityCalls += 1;
        return comms.stagingReaderDiscussionService.getEligibility(storyId);
      },
      listPublic: async (storyId) => __harness.listPublicImpl(storyId)
    };

    __define("../services", (module) => {
      module.exports = { services: { readerDiscussion: trackedDiscussionService } };
    });

    __define("../theme/AppearanceProvider", (module) => {
      module.exports = {
        useAppearance: () => ({
          palette: {
            border: "#cbd5e1",
            paper: "#ffffff",
            paperMuted: "#f1f5f9",
            ink: "#0f172a",
            inkMuted: "#475569",
            blue: "#0284c7"
          }
        })
      };
    });

    __define("../theme/tokens", (module) => {
      module.exports = {
        colors: { warning: "#b45309" },
        layout: { touchMin: 44 },
        radius: { md: 8, sm: 4 },
        spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 }
      };
    });

    __define("./ReaderDiscussion", new Function("module", "exports", "require", ${JSON.stringify(modules.readerDiscussionCjs)}));
    const { ReaderDiscussionPanel } = __require("./ReaderDiscussion");

    __define("./ReaderDiscussionSignInPrompt", new Function("module", "exports", "require", ${JSON.stringify(modules.readerDiscussionPromptCjs)}));
    const { ReaderDiscussionSection, subscribeReaderFocus } = __require("./ReaderDiscussionSignInPrompt");

    function Host() {
      const [renderState, setRenderState] = React.useState({
        mounted: true,
        storyId: __harness.storyId,
        pathname: __harness.pathname,
        tick: 0
      });
      __harness.setHostState = (updater) => setRenderState((prev) => ({ ...prev, ...updater(prev), tick: prev.tick + 1 }));
      if (!renderState.mounted) return null;
      return jsx(ReaderDiscussionSection, {
        canonicalStoryId: renderState.storyId,
        discussionService: trackedDiscussionService,
        Panel: ReaderDiscussionPanel
      });
    }

    const deferredMap = new Map();
    let seqId = 0;

    window.__reactRuntime = {
      reactVersion: React.version,
      mountFresh({ storyId, pathname = "/article/story-a", session = null, comments = [] } = {}) {
        if (__harness.root) {
          __harness.root.unmount();
          __harness.root = null;
        }
        deferredMap.clear();
        __harness.storyId = storyId;
        __harness.pathname = pathname;
        __harness.session = session;
        __harness.eligibilityCalls = 0;
        __harness.subscribeAuthCalls = 0;
        __harness.unsubscribeAuthCalls = 0;
        __harness.pushedRoutes = [];
        __harness.listPublicImpl = async () => comments;
        const container = document.getElementById("app");
        container.innerHTML = "";
        __harness.root = ReactDOMClient.createRoot(container);
        __harness.root.render(jsx(Host, {}));
      },
      unmountRoot() {
        if (__harness.root) {
          __harness.root.unmount();
          __harness.root = null;
        }
      },
      setSession(session) {
        __harness.session = session;
      },
      setListPublicDeferred() {
        const id = ++seqId;
        let resolve, reject;
        const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
        deferredMap.set(id, { resolve, reject, promise });
        __harness.listPublicImpl = () => promise;
        return id;
      },
      setRpcResult(result) {
        __harness.rpcImpl = async () => result;
      },
      setRpcDeferred() {
        const id = ++seqId;
        let resolve, reject;
        const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
        deferredMap.set(id, { resolve, reject, promise });
        __harness.rpcImpl = () => promise;
        return id;
      },
      resolveDeferred(id, val) {
        const entry = deferredMap.get(id);
        if (!entry) throw new Error("Missing deferred " + id);
        deferredMap.delete(id);
        entry.resolve(val);
      },
      rejectDeferred(id, msg) {
        const entry = deferredMap.get(id);
        if (!entry) throw new Error("Missing deferred " + id);
        deferredMap.delete(id);
        entry.reject(new Error(msg));
      },
      emitAuth(event, session) {
        __harness.session = session;
        for (const cb of [...__harness.authListeners]) {
          cb(event, session);
        }
      },
      setPathname(nextPath) {
        __harness.pathname = nextPath;
        __harness.setHostState(() => ({ pathname: nextPath }));
      },
      setStoryId(nextStoryId) {
        __harness.storyId = nextStoryId;
        __harness.setHostState(() => ({ storyId: nextStoryId }));
      },
      dispatchWindowFocus() {
        window.dispatchEvent(new Event("focus"));
      },
      setVisibilityAndDispatch(state) {
        Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      },
      inspectDom() {
        const container = document.getElementById("app");
        const inputs = [...container.querySelectorAll("input")].map((el) => ({
          placeholder: el.getAttribute("placeholder") || "",
          testId: el.getAttribute("data-testid") || ""
        }));
        const buttons = [...container.querySelectorAll("button")].map((el) => el.textContent.trim());
        const loadingNode = container.querySelector('[data-testid="reader-discussion-loading"]');
        const errorNode = container.querySelector('[data-testid="reader-discussion-error"]');
        const anonPanel = container.querySelector('[data-testid="reader-discussion-anonymous-panel"]');
        const signInPrompt = container.querySelector('[data-testid="reader-discussion-signin-prompt"]');
        return {
          text: (container.innerText || "").replace(/\\s+/g, " ").trim(),
          inputCount: inputs.length,
          inputs,
          buttons,
          hasLoadingPanel: Boolean(loadingNode),
          hasErrorPanel: Boolean(errorNode),
          hasAnonPanel: Boolean(anonPanel),
          hasSignInPrompt: Boolean(signInPrompt),
          eligibilityCalls: __harness.eligibilityCalls,
          subscribeAuthCalls: __harness.subscribeAuthCalls,
          unsubscribeAuthCalls: __harness.unsubscribeAuthCalls,
          activeAuthListeners: __harness.authListeners.size,
          pushedRoutes: [...__harness.pushedRoutes]
        };
      },
      async settleFrame() {
        // Real React 19 concurrent/microtask commit settle WITHOUT act or timers overriding unresolved deferred promises
        await new Promise((r) => setTimeout(r, 25));
      }
    };
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(htmlPage);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const URL_BASE = `http://127.0.0.1:${port}/`;

const STORY_A = "11111111-2222-4333-8444-555555555555";
const STORY_B = "22222222-3333-4444-8555-666666666666";
const ALLOWED_RPC = {
  data: { status: "allowed", reason: "active_member", profile_id: "prof-react19", published_comment_count: 1 },
  error: null
};
const COMMENTS = [
  {
    id: "c-react-1",
    storyId: STORY_A,
    parentCommentId: null,
    displayName: "Dr Tendai Moyo",
    body: "Verified clinical bulletin.",
    edited: false,
    publishedAt: "2026-10-30T10:00:00Z"
  }
];

let headSha = "unknown";
try {
  headSha = execSync("git rev-parse HEAD", { cwd: ROOT, encoding: "utf8" }).trim();
} catch {
  headSha = process.env.GITHUB_SHA || "unknown";
}

const results = [];
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(URL_BASE, { waitUntil: "load" });
  const reactVersion = await page.evaluate(() => window.__reactRuntime.reactVersion);
  assert.equal(reactVersion, "19.2.3");

  const snap = async () => page.evaluate(() => window.__reactRuntime.inspectDom());

  // 1. Authenticated initialization -> real DOM input mounted
  await page.evaluate(async ({ storyId, allowed, comments }) => {
    window.__reactRuntime.setRpcResult(allowed);
    window.__reactRuntime.mountFresh({ storyId, session: { user: { id: "u-1" } }, comments });
    await window.__reactRuntime.settleFrame();
  }, { storyId: STORY_A, allowed: ALLOWED_RPC, comments: COMMENTS });
  const s1 = await snap();
  assert.equal(s1.inputCount, 1);
  assert.match(s1.text, /Add a comment/);
  await page.screenshot({ path: path.join(OUT_DIR, "real-react19-authenticated.png") });
  results.push({ id: "A2-01-auth-init", pass: true, dom: s1 });

  // 2. Real window "focus" event with deferred Promise -> DOM composer MUST unmount BEFORE promise resolves!
  const focusDeferredId = await page.evaluate(async () => {
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.dispatchWindowFocus();
    await window.__reactRuntime.settleFrame();
    return id;
  });
  const s2Pending = await snap();
  assert.equal(s2Pending.inputCount, 0, "Real DOM input must disappear on real window focus while pending");
  assert.equal(s2Pending.hasLoadingPanel, true);
  assert.equal(s2Pending.hasSignInPrompt, false);
  await page.screenshot({ path: path.join(OUT_DIR, "real-react19-pending-checking.png") });
  await page.evaluate(async ({ id, allowed }) => {
    window.__reactRuntime.resolveDeferred(id, allowed);
    await window.__reactRuntime.settleFrame();
  }, { id: focusDeferredId, allowed: ALLOWED_RPC });
  const s2Restored = await snap();
  assert.equal(s2Restored.inputCount, 1);
  results.push({ id: "A2-02-window-focus-deferred", pass: true, pendingDom: s2Pending, restoredDom: s2Restored });

  // 3. Real document "visibilitychange" ("hidden" ignored, "visible" fails closed while pending)
  const visDeferredId = await page.evaluate(async () => {
    const beforeCalls = window.__reactRuntime.inspectDom().eligibilityCalls;
    window.__reactRuntime.setVisibilityAndDispatch("hidden");
    await window.__reactRuntime.settleFrame();
    const afterHiddenCalls = window.__reactRuntime.inspectDom().eligibilityCalls;
    if (afterHiddenCalls !== beforeCalls) throw new Error("hidden triggered eligibility call");
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.setVisibilityAndDispatch("visible");
    await window.__reactRuntime.settleFrame();
    return id;
  });
  const s3Pending = await snap();
  assert.equal(s3Pending.inputCount, 0);
  assert.equal(s3Pending.hasLoadingPanel, true);
  assert.equal(s3Pending.hasSignInPrompt, false);
  await page.evaluate(async ({ id, allowed }) => {
    window.__reactRuntime.resolveDeferred(id, allowed);
    await window.__reactRuntime.settleFrame();
  }, { id: visDeferredId, allowed: ALLOWED_RPC });
  assert.equal((await snap()).inputCount, 1);
  results.push({ id: "A2-03-visibilitychange-deferred", pass: true, pendingDom: s3Pending });

  // 4. Token refresh (active session deferred) -> 403/401 revocation -> Anonymous public reading + single Sign in CTA
  const tokDeferredId = await page.evaluate(async () => {
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.emitAuth("TOKEN_REFRESHED", { user: { id: "u-1" } });
    await window.__reactRuntime.settleFrame();
    return id;
  });
  const s4Pending = await snap();
  assert.equal(s4Pending.inputCount, 0);
  assert.equal(s4Pending.hasLoadingPanel, true);
  await page.evaluate(async ({ id }) => {
    window.__reactRuntime.resolveDeferred(id, {
      data: null,
      error: { code: "42501", status: 403, message: "permission denied for function reader_comment_eligibility" }
    });
    await window.__reactRuntime.settleFrame();
  }, { id: tokDeferredId });
  const s4Revoked = await snap();
  assert.equal(s4Revoked.inputCount, 0);
  assert.equal(s4Revoked.hasAnonPanel, true);
  assert.equal(s4Revoked.hasSignInPrompt, true);
  assert.doesNotMatch(s4Revoked.text, /permission denied|reader_comment_eligibility/i);
  await page.screenshot({ path: path.join(OUT_DIR, "real-react19-anonymous-revoked.png") });
  results.push({ id: "A2-04-token-refresh-revoked-403", pass: true, pendingDom: s4Pending, revokedDom: s4Revoked });

  // 5. Anonymous -> Authenticated transition -> Route return (/account-access -> /article/story-a) deferred -> Authenticated
  await page.evaluate(async ({ allowed }) => {
    window.__reactRuntime.setRpcResult(allowed);
    window.__reactRuntime.emitAuth("SIGNED_IN", { user: { id: "u-2" } });
    await window.__reactRuntime.settleFrame();
  }, { allowed: ALLOWED_RPC });
  assert.equal((await snap()).inputCount, 1);

  const routeDeferredId = await page.evaluate(async () => {
    window.__reactRuntime.setPathname("/account-access");
    await window.__reactRuntime.settleFrame();
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.setPathname("/article/story-a");
    await window.__reactRuntime.settleFrame();
    return id;
  });
  const s5Pending = await snap();
  assert.equal(s5Pending.inputCount, 0);
  assert.equal(s5Pending.hasLoadingPanel, true);
  await page.evaluate(async ({ id, allowed }) => {
    window.__reactRuntime.resolveDeferred(id, allowed);
    await window.__reactRuntime.settleFrame();
  }, { id: routeDeferredId, allowed: ALLOWED_RPC });
  assert.equal((await snap()).inputCount, 1);
  results.push({ id: "A2-05-anon-to-auth-and-route-return", pass: true, pendingDom: s5Pending });

  // 6. Two concurrent refreshes (stale allowed resolves after newer 401 denial -> DOM must stay hidden)
  const { id1, id2 } = await page.evaluate(async () => {
    const id1 = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.dispatchWindowFocus();
    await window.__reactRuntime.settleFrame();
    const id2 = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.emitAuth("TOKEN_REFRESHED", { user: { id: "u-2" } });
    await window.__reactRuntime.settleFrame();
    return { id1, id2 };
  });
  assert.equal((await snap()).inputCount, 0);
  await page.evaluate(async ({ id1, id2, allowed }) => {
    window.__reactRuntime.resolveDeferred(id2, { data: null, error: { code: "42501", status: 401, message: "JWT expired" } });
    await window.__reactRuntime.settleFrame();
    window.__reactRuntime.resolveDeferred(id1, allowed);
    await window.__reactRuntime.settleFrame();
  }, { id1, id2, allowed: ALLOWED_RPC });
  const s6Final = await snap();
  assert.equal(s6Final.inputCount, 0);
  assert.equal(s6Final.hasSignInPrompt, true);
  results.push({ id: "A2-06-concurrent-stale-allow-rejected", pass: true, dom: s6Final });

  // 7. Re-sign-in -> SIGNED_OUT during pending check & listPublic pending -> immediate anonymous panel + late allow ignored
  await page.evaluate(async ({ allowed }) => {
    window.__reactRuntime.setRpcResult(allowed);
    window.__reactRuntime.emitAuth("SIGNED_IN", { user: { id: "u-3" } });
    await window.__reactRuntime.settleFrame();
  }, { allowed: ALLOWED_RPC });
  assert.equal((await snap()).inputCount, 1);

  const signoutCheck = await page.evaluate(async () => {
    const pendingRpcId = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.dispatchWindowFocus();
    await window.__reactRuntime.settleFrame();
    const beforeSignOut = window.__reactRuntime.inspectDom();
    const pendingListId = window.__reactRuntime.setListPublicDeferred();
    window.__reactRuntime.emitAuth("SIGNED_OUT", null);
    await window.__reactRuntime.settleFrame();
    const immediateAfterSignOut = window.__reactRuntime.inspectDom();
    return { pendingRpcId, pendingListId, beforeSignOut, immediateAfterSignOut };
  });
  assert.equal(signoutCheck.beforeSignOut.inputCount, 0);
  assert.equal(signoutCheck.immediateAfterSignOut.inputCount, 0);
  assert.equal(signoutCheck.immediateAfterSignOut.hasSignInPrompt, true);
  await page.evaluate(async ({ ids, allowed, comments }) => {
    window.__reactRuntime.resolveDeferred(ids.pendingRpcId, allowed);
    window.__reactRuntime.resolveDeferred(ids.pendingListId, comments);
    await window.__reactRuntime.settleFrame();
  }, { ids: signoutCheck, allowed: ALLOWED_RPC, comments: COMMENTS });
  assert.equal((await snap()).inputCount, 0);
  results.push({ id: "A2-07-signout-during-pending", pass: true });

  // 8. Article switch STORY_A (authenticated) -> STORY_B (pending) -> zero composer inputs on STORY_B
  await page.evaluate(async ({ storyA, allowed, comments }) => {
    window.__reactRuntime.setRpcResult(allowed);
    window.__reactRuntime.mountFresh({ storyId: storyA, session: { user: { id: "u-4" } }, comments });
    await window.__reactRuntime.settleFrame();
  }, { storyA: STORY_A, allowed: ALLOWED_RPC, comments: COMMENTS });
  assert.equal((await snap()).inputCount, 1);

  const storyBDeferredId = await page.evaluate(async ({ storyB }) => {
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.setStoryId(storyB);
    await window.__reactRuntime.settleFrame();
    return id;
  }, { storyB: STORY_B });
  const s8Pending = await snap();
  assert.equal(s8Pending.inputCount, 0);
  assert.equal(s8Pending.hasLoadingPanel, true);
  await page.evaluate(async ({ id }) => {
    window.__reactRuntime.resolveDeferred(id, { data: null, error: { code: "42501", status: 403, message: "Forbidden" } });
    await window.__reactRuntime.settleFrame();
  }, { id: storyBDeferredId });
  assert.equal((await snap()).inputCount, 0);
  results.push({ id: "A2-08-article-switch-fail-closed", pass: true, pendingDom: s8Pending });

  // 9. Network / 500 server error fail closed cleanly + real root.unmount() listener cleanup
  await page.evaluate(async ({ storyA, allowed, comments }) => {
    window.__reactRuntime.setRpcResult(allowed);
    window.__reactRuntime.mountFresh({ storyId: storyA, session: { user: { id: "u-5" } }, comments });
    await window.__reactRuntime.settleFrame();
  }, { storyA: STORY_A, allowed: ALLOWED_RPC, comments: COMMENTS });
  assert.equal((await snap()).inputCount, 1);

  const errDeferredId = await page.evaluate(async () => {
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.emitAuth("TOKEN_REFRESHED", { user: { id: "u-5" } });
    await window.__reactRuntime.settleFrame();
    return id;
  });
  assert.equal((await snap()).inputCount, 0);
  await page.evaluate(async ({ id }) => {
    window.__reactRuntime.rejectDeferred(id, "ECONNRESET internal relation reader_comment_eligibility");
    await window.__reactRuntime.settleFrame();
  }, { id: errDeferredId });
  const s9Err = await snap();
  assert.equal(s9Err.inputCount, 0);
  assert.equal(s9Err.hasErrorPanel, true);
  assert.match(s9Err.text, /Discussion is temporarily unavailable\./);
  assert.doesNotMatch(s9Err.text, /reader_comment_eligibility|ECONNRESET/i);

  // Unmount during pending request
  const unmountStats = await page.evaluate(async ({ storyA, allowed }) => {
    window.__reactRuntime.setRpcResult(allowed);
    window.__reactRuntime.dispatchWindowFocus();
    await window.__reactRuntime.settleFrame();
    const id = window.__reactRuntime.setRpcDeferred();
    window.__reactRuntime.dispatchWindowFocus();
    await window.__reactRuntime.settleFrame();
    window.__reactRuntime.unmountRoot();
    await window.__reactRuntime.settleFrame();
    const afterUnmount = window.__reactRuntime.inspectDom();
    window.__reactRuntime.resolveDeferred(id, allowed);
    await window.__reactRuntime.settleFrame();
    return afterUnmount;
  }, { storyA: STORY_A, allowed: ALLOWED_RPC });
  assert.equal(unmountStats.activeAuthListeners, 0);
  assert.equal(unmountStats.unsubscribeAuthCalls, 1);
  results.push({ id: "A2-09-server-error-and-unmount-cleanup", pass: true, errorDom: s9Err, unmountStats });

  assert.equal(pageErrors.length, 0, "Chromium pageErrors: " + JSON.stringify(pageErrors));
  assert.equal(consoleErrors.length, 0, "Chromium consoleErrors: " + JSON.stringify(consoleErrors));

  const receipt = {
    scope: "real-react19-chromium-runtime",
    repo: "kudzimusar/htp-zw",
    headSha,
    reactVersion,
    environment: "Headless Chromium (Playwright) executing real react@19.2.3 + react-dom/client@19.2.3 createRoot fiber scheduler against transpiled ReaderDiscussionSignInPrompt.tsx, frozen ReaderDiscussion.tsx, and stagingReaderDiscussionService",
    pageErrors,
    consoleErrors,
    scenarios: results
  };
  fs.writeFileSync(path.join(OUT_DIR, "real-react19-receipt.json"), JSON.stringify(receipt, null, 2) + "\n", "utf8");
  console.log(JSON.stringify({
    scope: receipt.scope,
    repo: receipt.repo,
    headSha: receipt.headSha,
    reactVersion: receipt.reactVersion,
    passedScenarios: results.filter((r) => r.pass).length,
    totalScenarios: results.length,
    pageErrors: pageErrors.length,
    consoleErrors: consoleErrors.length
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
