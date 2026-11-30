#!/usr/bin/env node
/**
 * HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01 — Reader + Newsroom OS + Fail-Closed Studio Verification Runner
 *
 * Usage (while Expo Web is serving http://localhost:8091):
 *   node docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01/scripts/verify-reader-newsroom-demo.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const BASE_URL = (process.env.UAT_BASE_URL || "http://localhost:8091").replace(/\/+$/, "");
const OUT_DIR = path.resolve("docs/delivery/HT-MVP-G3-CLIENT-INTEGRATED-PREVIEW-01");
const SCREENSHOT_DIR = path.resolve(process.env.DEMO_SCREENSHOT_DIR || path.join(OUT_DIR, "screenshots"));
const RESULTS_FILE = path.resolve(process.env.DEMO_RESULTS_FILE || path.join(OUT_DIR, "evidence/browser-demo-results.json"));

const WATERMARK = "OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED";

const VIEWPORTS = [
  { name: "390px", width: 390, height: 844, label: "mobile" },
  { name: "768px", width: 768, height: 1024, label: "tablet" },
  { name: "1280px", width: 1280, height: 800, label: "desktop" }
];

const CHECKS = [
  // Scene A: HealthTimes Public Reader (Mode: source-parity + Cloudflare media)
  {
    key: "reader-home",
    group: "reader",
    mode: "source-parity",
    path: "/",
    expectAnyText: ["Top Stories", "ARCHIVED REPORTING"],
    expectCloudflareImg: true
  },
  {
    key: "reader-explore",
    group: "reader",
    mode: "source-parity",
    path: "/explore",
    expectAnyText: ["Explore"]
  },
  {
    key: "reader-search",
    group: "reader",
    mode: "source-parity",
    path: "/search",
    expectAnyText: ["Search"]
  },
  {
    key: "reader-authors",
    group: "reader",
    mode: "source-parity",
    path: "/authors",
    expectAnyText: ["Michael Gwarisa"]
  },
  {
    key: "reader-author-profile",
    group: "reader",
    mode: "source-parity",
    path: "/author/michael-gwarisa",
    expectAnyText: ["Michael Gwarisa"]
  },
  {
    key: "reader-premium",
    group: "reader",
    mode: "source-parity",
    path: "/premium",
    expectAnyText: ["HEALTHTIMES PREMIUM"]
  },
  {
    key: "reader-saved",
    group: "reader",
    mode: "source-parity",
    path: "/saved",
    expectAnyText: ["Saved & Offline"]
  },
  {
    key: "reader-my",
    group: "reader",
    mode: "source-parity",
    path: "/my",
    expectAnyText: ["My HealthTimes"]
  },
  {
    key: "reader-about",
    group: "reader",
    mode: "source-parity",
    path: "/about",
    expectAnyText: ["HealthTimes", "About"]
  },
  {
    key: "reader-article-public",
    group: "reader",
    mode: "source-parity",
    path: "/article/source-ahf-urges-zimbabwe-to-join-borrowers-forum-amid-debt-crisis",
    expectAnyText: ["Zimbabwe urged to join Borrowers Forum"],
    expectCloudflareImg: true
  },
  {
    key: "reader-article-premium",
    group: "reader",
    mode: "source-parity",
    path: "/article/source-zimbabwe-strengthens-social-contracting-as-hiv-donor-funding-shrinks",
    expectAnyText: ["Continue reading with HealthTimes Premium"],
    expectCloudflareImg: true
  },

  // Mode 2: Authentic Staging Newsroom Negative-Path Fail-Closed Checks
  {
    key: "studio-auth-required",
    group: "authentic-studio-negative",
    mode: "fail-closed",
    path: "/studio",
    expectAnyText: ["Protected Newsroom Studio", "Staff authorization required"],
    forbidText: ["Publisher / Owner", "Sample Presentation Data"]
  },
  {
    key: "studio-stories-denied",
    group: "authentic-studio-negative",
    mode: "fail-closed",
    path: "/studio/stories",
    expectAnyText: ["SERVER AUTHORITY REQUIRED", "This Studio module is locked.", "This Studio communication module is locked."]
  },
  {
    key: "studio-staff-denied",
    group: "authentic-studio-negative",
    mode: "fail-closed",
    path: "/studio/staff-roles",
    expectAnyText: ["SERVER AUTHORITY REQUIRED", "This Studio module is locked.", "This Studio communication module is locked."]
  },
  {
    key: "studio-finance-denied",
    group: "authentic-studio-negative",
    mode: "fail-closed",
    path: "/studio/finance",
    expectAnyText: ["SERVER AUTHORITY REQUIRED", "This Studio module is locked.", "This Studio communication module is locked."]
  },

  // Mode 1: Owner Visual Preview (Scenes B, C, D, F + Negative Role Boundary)
  {
    key: "preview-owner-today",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio",
    expectWatermark: true,
    expectAnyText: ["Newsroom Today", "Publisher / Owner"]
  },
  {
    key: "preview-reporter-today",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio?persona=reporter",
    expectWatermark: true,
    expectAnyText: ["Rutendo Shumba", "Reporter / Journalist"]
  },
  {
    key: "preview-reporter-workspace",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/create-edit?persona=reporter",
    expectWatermark: true,
    expectAnyText: ["Story Workspace"]
  },
  {
    key: "preview-editor-review-queue",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/review-queue?persona=editor",
    expectWatermark: true,
    expectAnyText: ["Review Queue"]
  },
  {
    key: "preview-executive-homepage",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/homepage",
    expectWatermark: true,
    expectAnyText: ["Homepage"]
  },
  {
    key: "preview-audience-newsletters",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/newsletters",
    expectWatermark: true,
    expectAnyText: ["Newsletter"]
  },
  {
    key: "preview-commercial-advertising",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/advertising",
    expectWatermark: true,
    expectAnyText: ["Advertising"]
  },
  {
    key: "preview-commercial-premium",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/premium",
    expectWatermark: true,
    expectAnyText: ["Premium"]
  },
  {
    key: "preview-finance-overview",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/finance",
    expectWatermark: true,
    expectAnyText: ["Finance", "Financial"]
  },
  {
    key: "preview-admin-staff-roles",
    group: "owner-preview",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/staff-roles",
    expectWatermark: true,
    expectAnyText: ["Staff", "Roles"]
  },
  {
    key: "preview-reporter-finance-denied",
    group: "owner-preview-negative",
    mode: "SAMPLE_ONLY",
    path: "/owner-preview/studio/finance?persona=reporter",
    expectWatermark: true,
    expectAnyText: ["WORKSPACE RESTRICTED", "does not have Preview access"]
  }
];

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true });

  const probe = await fetch(BASE_URL);
  if (!probe.ok) {
    throw new Error(`Local server ${BASE_URL} returned HTTP ${probe.status}`);
  }

  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1
    });

    for (const check of CHECKS) {
      const page = await context.newPage();
      const pageErrors = [];
      const consoleErrors = [];
      const http402Urls = [];
      const failedRequests = [];
      const cspViolations = [];

      await page.addInitScript(() => {
        window.__demoCspViolations = [];
        window.addEventListener("securitypolicyviolation", (e) => {
          window.__demoCspViolations.push(`${e.violatedDirective}: ${e.blockedURI}`);
        });
      });

      page.on("pageerror", (e) => pageErrors.push(e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("response", (res) => {
        if (res.status() === 402) http402Urls.push(res.url());
      });
      page.on("requestfailed", (req) => {
        failedRequests.push(`${req.url()} (${req.failure()?.errorText || "failed"})`);
      });

      let httpStatus = null;
      let loadError = null;
      try {
        const resp = await page.goto(`${BASE_URL}${check.path}`, {
          waitUntil: "domcontentloaded",
          timeout: 30000
        });
        httpStatus = resp?.status() ?? null;
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1000);
      } catch (err) {
        loadError = String(err);
      }

      const audit = await page.evaluate((isStudioRoute) => {
        const bodyText = document.body?.innerText || "";
        const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
        const imgs = Array.from(document.images);
        const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0 || i.naturalHeight === 0).map((i) => i.src);
        const missingAltCount = imgs.filter((i) => !i.hasAttribute("alt")).length;
        const cloudflareImgs = imgs.filter(
          (i) => i.src.includes("healthtimes-media.pages.dev") && i.complete && i.naturalWidth > 0 && i.naturalHeight > 0
        ).length;
        const seo = {
          title: document.title || "",
          description: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
          robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") || ""
        };
        const headingCount = document.querySelectorAll('h1, h2, h3, h4, [role="heading"]').length;
        const h1Count = document.querySelectorAll('h1').length;
        const interactiveCount = document.querySelectorAll('a, button, [role="button"], input').length;

        // Check Studio top utility bar bounding-box collisions AND viewport right-edge clipping
        const headerOverlaps = [];
        const headerClippedRight = [];
        if (isStudioRoute) {
          const selectors = [
            '[aria-label="Toggle navigation sidebar"]',
            '[aria-label="Search or trigger command palette"]',
            '[aria-label="Create new record"]',
            '[aria-label="Open Notification Centre"]',
            '[aria-label="Open personal account menu"]'
          ];
          const boxes = selectors
            .map((sel) => {
              const el = document.querySelector(sel);
              if (!el) return null;
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) return null;
              return { sel, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
            })
            .filter(Boolean);

          for (const b of boxes) {
            if (b.right > window.innerWidth + 1 || b.left < -1) {
              headerClippedRight.push({ sel: b.sel, left: Math.round(b.left), right: Math.round(b.right), windowWidth: window.innerWidth });
            }
          }

          for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i];
              const b = boxes[j];
              const horiz = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const vert = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (horiz > 1 && vert > 1) {
                headerOverlaps.push({ a: a.sel, b: b.sel, overlapWidthPx: Math.round(horiz), overlapHeightPx: Math.round(vert) });
              }
            }
          }
        }

        return {
          bodyText,
          overflowPx,
          totalImgs: imgs.length,
          brokenImgs,
          missingAltCount,
          cloudflareImgs,
          seo,
          headingCount,
          h1Count,
          interactiveCount,
          headerOverlaps,
          headerClippedRight,
          cspViolations: window.__demoCspViolations || []
        };
      }, check.path.startsWith("/studio") || check.path.startsWith("/owner-preview"));

      // Keyboard Tab check for focusability on non-error load
      await page.keyboard.press("Tab").catch(() => {});
      const activeTag = await page.evaluate(() => document.activeElement?.tagName || "").catch(() => "");

      cspViolations.push(...audit.cspViolations);
      const lowerBody = audit.bodyText.toLowerCase();
      const hasExpectedText = check.expectAnyText.some((needle) =>
        lowerBody.includes(needle.toLowerCase())
      );
      const hasWatermark = !check.expectWatermark || lowerBody.includes(WATERMARK.toLowerCase());
      const forbiddenMatched = (check.forbidText || []).filter((needle) =>
        lowerBody.includes(needle.toLowerCase())
      );
      const cloudflareOk = !check.expectCloudflareImg || audit.cloudflareImgs > 0;
      const expectsSeoHead = check.group === "reader" && check.key !== "reader-author-profile";
      const seoOk = !expectsSeoHead || Boolean(audit.seo.title && audit.seo.title.length > 3);
      const headingOk = audit.headingCount >= 1 && audit.h1Count >= 1;
      const headerOverlapOk = audit.headerOverlaps.length === 0 && audit.headerClippedRight.length === 0;

      const screenshotRel = `${vp.name}-${check.key}.png`;
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, screenshotRel), fullPage: true });

      const passed =
        !loadError &&
        httpStatus === 200 &&
        hasExpectedText &&
        hasWatermark &&
        forbiddenMatched.length === 0 &&
        cloudflareOk &&
        seoOk &&
        headingOk &&
        headerOverlapOk &&
        audit.overflowPx <= 1 &&
        audit.brokenImgs.length === 0 &&
        pageErrors.length === 0 &&
        consoleErrors.length === 0 &&
        http402Urls.length === 0 &&
        cspViolations.length === 0;

      const row = {
        viewport: vp.name,
        width: vp.width,
        key: check.key,
        group: check.group,
        mode: check.mode,
        path: check.path,
        httpStatus,
        hasExpectedText,
        hasWatermark,
        forbiddenMatched,
        seo: audit.seo,
        seoOk,
        headingOk,
        headingCount: audit.headingCount,
        h1Count: audit.h1Count,
        interactiveCount: audit.interactiveCount,
        keyboardActiveTagAfterTab: activeTag,
        headerOverlaps: audit.headerOverlaps,
        headerClippedRight: audit.headerClippedRight,
        missingAltCount: audit.missingAltCount,
        overflowPx: audit.overflowPx,
        totalImgs: audit.totalImgs,
        cloudflareLoadedCount: audit.cloudflareImgs,
        brokenImgsCount: audit.brokenImgs.length,
        http402Count: http402Urls.length,
        cspViolationsCount: cspViolations.length,
        pageErrorsCount: pageErrors.length,
        consoleErrorsCount: consoleErrors.length,
        failedRequestsCount: failedRequests.length,
        screenshot: path.relative(process.cwd(), path.join(SCREENSHOT_DIR, screenshotRel)),
        result: passed ? "PASS" : "FAIL",
        diagnostics: {
          loadError,
          pageErrors,
          consoleErrors,
          http402Urls,
          cspViolations,
          brokenImgs: audit.brokenImgs,
          failedRequests,
          bodySnippet: audit.bodyText.replace(/\s+/g, " ").slice(0, 200)
        }
      };

      results.push(row);
      console.log(
        `[${row.result}] ${vp.name.padEnd(6)} ${check.key.padEnd(32)} overflow=${row.overflowPx}px overlap=${row.headerOverlaps.length} clip=${row.headerClippedRight.length} h1=${row.h1Count}/${row.headingCount} cf=${row.cloudflareLoadedCount} broken=${row.brokenImgsCount} errs=${row.pageErrorsCount}/${row.consoleErrorsCount}`
      );
      await page.close();
    }
    await context.close();
  }

  // Interactive R3 Flow: persona switching, refresh, back/forward, and /studio query immunity across desktop, tablet, mobile
  const interactiveChecks = [];
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    let passed = true;
    const steps = [];
    try {
      await page.goto(`${BASE_URL}/owner-preview/studio?persona=reporter`, {
        waitUntil: "domcontentloaded",
        timeout: 30000
      });
      await page.waitForTimeout(800);
      const initialText = await page.evaluate(() => document.body?.innerText || "");
      steps.push({
        step: "direct-entry-reporter",
        url: page.url(),
        hasWatermark: initialText.includes(WATERMARK),
        hasReporter: initialText.includes("Reporter / Journalist")
      });

      const editorPill = page.getByRole("button", { name: "Switch preview persona to Editor-in-Chief" });
      await editorPill.click();
      await page.waitForTimeout(400);
      const afterEditorText = await page.evaluate(() => document.body?.innerText || "");
      steps.push({
        step: "switch-to-editor",
        url: page.url(),
        hasWatermark: afterEditorText.includes(WATERMARK),
        hasEditor: afterEditorText.includes("Editor-in-Chief")
      });

      const reporterPill = page.getByRole("button", { name: "Switch preview persona to Reporter / Journalist" });
      await reporterPill.click();
      await page.waitForTimeout(400);

      await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(800);
      const afterReloadText = await page.evaluate(() => document.body?.innerText || "");
      steps.push({
        step: "reload-preserves-reporter",
        url: page.url(),
        hasWatermark: afterReloadText.includes(WATERMARK),
        hasReporter: afterReloadText.includes("Reporter / Journalist")
      });

      await page.goBack({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(400);
      const afterBackText = await page.evaluate(() => document.body?.innerText || "");
      steps.push({
        step: "back-to-editor",
        url: page.url(),
        hasEditor: afterBackText.includes("Editor-in-Chief")
      });

      await page.goForward({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(400);
      const afterForwardText = await page.evaluate(() => document.body?.innerText || "");
      steps.push({
        step: "forward-to-reporter",
        url: page.url(),
        hasReporter: afterForwardText.includes("Reporter / Journalist")
      });

      // Verify /studio remains completely independent of Preview query params
      await page.goto(`${BASE_URL}/studio/finance?persona=owner`, {
        waitUntil: "domcontentloaded",
        timeout: 30000
      });
      await page.waitForTimeout(800);
      const studioText = await page.evaluate(() => document.body?.innerText || "");
      steps.push({
        step: "studio-ignores-persona-param",
        url: page.url(),
        locked: studioText.includes("SERVER AUTHORITY REQUIRED"),
        noSampleLeak: !studioText.includes("Sample Presentation Data")
      });

      passed =
        pageErrors.length === 0 &&
        consoleErrors.length === 0 &&
        steps[0].hasWatermark &&
        steps[0].hasReporter &&
        steps[1].hasWatermark &&
        steps[1].hasEditor &&
        steps[1].url.includes("persona=editor") &&
        steps[2].hasWatermark &&
        steps[2].hasReporter &&
        steps[2].url.includes("persona=reporter") &&
        steps[3].hasEditor &&
        steps[3].url.includes("persona=editor") &&
        steps[4].hasReporter &&
        steps[4].url.includes("persona=reporter") &&
        steps[5].locked &&
        steps[5].noSampleLeak;
    } catch (err) {
      passed = false;
      steps.push({ step: "exception", error: String(err) });
    }

    interactiveChecks.push({
      viewport: vp.name,
      result: passed ? "PASS" : "FAIL",
      pageErrorsCount: pageErrors.length,
      consoleErrorsCount: consoleErrors.length,
      pageErrors,
      consoleErrors,
      steps
    });
    console.log(
      `[${passed ? "PASS" : "FAIL"}] ${vp.name.padEnd(6)} interactive-persona-hydration-nav errs=${pageErrors.length}/${consoleErrors.length}`
    );
    await page.close();
    await context.close();
  }

  await browser.close();

  const passCount = results.filter((r) => r.result === "PASS").length;
  const failCount = results.filter((r) => r.result === "FAIL").length;
  const interactivePassCount = interactiveChecks.filter((r) => r.result === "PASS").length;
  const interactiveFailCount = interactiveChecks.filter((r) => r.result === "FAIL").length;
  const summary = {
    executedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    totals: {
      pass: passCount,
      fail: failCount,
      total: results.length,
      interactivePass: interactivePassCount,
      interactiveFail: interactiveFailCount,
      interactiveTotal: interactiveChecks.length
    },
    results,
    interactiveChecks
  };

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(summary, null, 2) + "\n");
  console.log(
    `\nDemo browser verification: ${passCount}/${results.length} PASS (${failCount} FAIL) | Interactive persona suite: ${interactivePassCount}/${interactiveChecks.length} PASS`
  );
  if (failCount > 0 || interactiveFailCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Runner error:", err);
  process.exit(1);
});
