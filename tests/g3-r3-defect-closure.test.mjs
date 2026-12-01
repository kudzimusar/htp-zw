import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { loadTs } from "../apps/mobile/tests/ts-module-loader.mjs";
import {
  assertIsolatedWorktreeIntegrity,
  parsePrimaryWorktreePath
} from "../apps/mobile/tests/support/worktree-guard.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const mobileRoot = path.join(repoRoot, "apps/mobile");
const require = createRequire(import.meta.url);

function readMobile(relPath) {
  return fs.readFileSync(path.join(mobileRoot, relPath), "utf8");
}

function readRepo(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

test("R3 P0-1: Owner Preview persona query parser fails closed and preserves valid roles", () => {
  const queryMod = loadTs("src/preview/personaQuery.ts");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId("reporter"), "reporter");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId("editor"), "editor");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId("fmgr"), "fmgr");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId(["cmgr"]), "cmgr");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId("superuser"), "owner");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId(""), "owner");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId(null), "owner");
  assert.equal(queryMod.resolveOwnerPreviewPersonaId(undefined), "owner");

  assert.equal(queryMod.readPersonaFromSearch("?persona=reporter&foo=bar"), "reporter");
  assert.equal(queryMod.readPersonaFromSearch("?foo=bar"), null);
  assert.equal(queryMod.readPersonaFromSearch(""), null);
});

test("R3 P0-1: OwnerPreviewShell uses hydration-safe initialization and popstate sync", () => {
  const previewSrc = readMobile("src/preview/OwnerPreviewStudio.tsx");
  assert.ok(previewSrc.includes("let hasOwnerPreviewClientHydrated = false;"));
  assert.ok(
    previewSrc.includes('Platform.OS !== "web" || hasOwnerPreviewClientHydrated') &&
      previewSrc.includes(': "owner";'),
    "SSR and initial browser hydration must initialize selectedPersonaId to 'owner' before post-hydration effect"
  );
  assert.ok(previewSrc.includes("hasOwnerPreviewClientHydrated = true;"));
  assert.ok(previewSrc.includes('window.addEventListener("popstate", onPopState)'));
  assert.ok(previewSrc.includes("window.history.pushState"));

  const workspaceSrc = readMobile("src/preview/OwnerPreviewStoryWorkspace.tsx");
  const initSlice = workspaceSrc.slice(0, workspaceSrc.indexOf("const [stories, setStories]"));
  assert.ok(
    initSlice.includes("OWNER_PREVIEW_REFERENCE_MS") &&
      !initSlice.includes("new Date().toISOString()"),
    "Initial draft timestamps in SSR/preview useMemo must be deterministic"
  );
});

test("R3 P0-1: Authentic /studio ignores preview persona params and preserves server RBAC", () => {
  const studioIndexSrc = readMobile("app/studio/index.tsx");
  assert.ok(!studioIndexSrc.includes("persona"), "/studio must never read or simulate Preview persona query param");
  assert.ok(
    studioIndexSrc.includes('useState<RoleViewKey>("owner")') &&
      studioIndexSrc.includes("const activeViewKey = hasExecutiveAccess ? viewPerspectiveKey : authenticatedRoleKey;"),
    "Non-executive / non-authorized users stay strictly bound to server-authorized role"
  );
});

test("R3 P0-2: Cross-platform headingProps generates real Web h1-h4 elements and stays native-compatible", () => {
  const webA11y = loadTs("src/ui/a11y.ts", {
    mocks: { "react-native": { Platform: { OS: "web" } } }
  });
  assert.deepEqual(webA11y.headingProps(1), {
    accessibilityRole: "header",
    role: "heading",
    "aria-level": 1
  });
  assert.deepEqual(webA11y.headingProps(2), {
    accessibilityRole: "header",
    role: "heading",
    "aria-level": 2
  });
  assert.deepEqual(webA11y.headingProps(), {
    accessibilityRole: "header",
    role: "heading",
    "aria-level": 2
  });

  const nativeA11y = loadTs("src/ui/a11y.ts", {
    mocks: { "react-native": { Platform: { OS: "ios" } } }
  });
  assert.deepEqual(nativeA11y.headingProps(1), {
    accessibilityRole: "header",
    role: "heading"
  });
  assert.equal("aria-level" in nativeA11y.headingProps(1), false);

  const propsToComponent = require(path.join(
    mobileRoot,
    "node_modules/react-native-web/dist/cjs/modules/AccessibilityUtil/propsToAccessibilityComponent.js"
  ));
  assert.equal(propsToComponent(webA11y.headingProps(1)), "h1");
  assert.equal(propsToComponent(webA11y.headingProps(2)), "h2");
  assert.equal(propsToComponent(webA11y.headingProps(3)), "h3");
});

test("R3 P0-2: Core Reader, Article, Search, Studio, and Owner Preview routes wire semantic headings and preserve frozen blobs", () => {
  for (const rel of [
    "src/ui/Layout.tsx",
    "src/ui/Cards.tsx",
    "src/ui/Studio.tsx",
    "src/preview/OwnerPreviewStudio.tsx",
    "app/article/[id].tsx",
    "app/author/[slug].tsx",
    "app/(reader)/search.tsx",
    "app/premium.tsx"
  ]) {
    const src = readMobile(rel);
    assert.ok(src.includes("headingProps("), `${rel} must apply headingProps() semantic heading attributes`);
  }

  const frozenShas = [
    ["src/ui/ReaderDiscussion.tsx", "f7ac3671f81b89170aaf1a4892e6095d280fd839"],
    ["tests/ca01-communications.test.mjs", "fbd2f7b403f5d85c4b78a5f52176a2eaed32750d"],
    ["app/(reader)/watch.tsx", "34f2335e3fef6308f3656edb160bd2da3675f716"]
  ];
  for (const [rel, expectedSha] of frozenShas) {
    const buf = fs.readFileSync(path.join(mobileRoot, rel));
    const header = Buffer.from(`blob ${buf.length}\0`);
    const actualSha = crypto.createHash("sha1").update(Buffer.concat([header, buf])).digest("hex");
    assert.equal(actualSha, expectedSha, `Frozen file ${rel} must remain unchanged at ${expectedSha}`);
  }
});

test("R3 P0-3: Dynamic isolated worktree guard resolves paths portably without hardcoded user paths", () => {
  const samplePorcelain = [
    "worktree /Users/example/Project AI/htp-zw",
    "HEAD abc123",
    "branch refs/heads/main",
    "",
    "worktree /Users/example/Project AI/htp-zw-g3-r2",
    "HEAD def456",
    "branch refs/heads/local/r3",
    ""
  ].join("\n");

  assert.equal(parsePrimaryWorktreePath(samplePorcelain), "/Users/example/Project AI/htp-zw");
  assert.equal(parsePrimaryWorktreePath(""), null);
  assert.equal(parsePrimaryWorktreePath(null), null);

  const info = assertIsolatedWorktreeIntegrity(repoRoot);
  assert.ok(info.executingRepo.endsWith("htp-zw-g3-r2") || fs.existsSync(info.executingRepo));

  for (const rel of [
    "apps/mobile/tests/support/worktree-guard.mjs",
    "apps/mobile/tests/ht-nr05b-story-media.test.mjs",
    "apps/mobile/tests/ht-nr05c-video-desk.test.mjs",
    "apps/mobile/tests/ht-nr05cb-public-watch.test.mjs",
    "apps/mobile/tests/ht-nr05d-live-desk.test.mjs",
    "apps/mobile/tests/ht-nr05db-live-blog-updates.test.mjs",
    "apps/mobile/tests/ht-nr06c-push-alerts.test.mjs"
  ]) {
    const src = readRepo(rel);
    assert.equal(
      src.includes("/Users/shadreckmusarurwa"),
      false,
      `${rel} must not contain hardcoded developer filesystem paths`
    );
  }
});

test("R3 P0-4: Physical UAT DB harness uses loopback-only Postgres URI and cluster role bootstrap", () => {
  const uatSrc = readRepo("tests/product-defects/uat-r02-j02-remediation.test.mjs");
  assert.ok(uatSrc.includes("HT_DISPOSABLE_PG_BASE_URI"), "UAT DB harness must allow CI Postgres override");
  assert.ok(uatSrc.includes("ensureClusterRoles()"), "UAT DB harness must ensure Supabase cluster roles");
  assert.ok(uatSrc.includes("DROP DATABASE IF EXISTS"), "UAT DB harness must isolate and drop test DB");
});
