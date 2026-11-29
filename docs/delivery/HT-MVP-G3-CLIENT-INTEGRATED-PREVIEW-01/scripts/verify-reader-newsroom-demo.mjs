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
const SCREENSHOT_DIR = path.join(OUT_DIR, "screenshots");
const RESULTS_FILE = path.join(OUT_DIR, "evidence/browser-demo-results.json");

const WATERMARK = "OWNER VISUAL PREVIEW · SAMPLE DATA · WRITES DISABLED";

const VIEWPORTS = [
  { name: "390px", width: 390, height: 844, label: "mobile" },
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

      const audit = await page.evaluate(() => {
        const bodyText = document.body?.innerText || "";
        const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
        const imgs = Array.from(document.images);
        const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
        const cloudflareImgs = imgs.filter(
          (i) => i.src.includes("healthtimes-media.pages.dev") && i.complete && i.naturalWidth > 0
        ).length;
        return {
          bodyText,
          overflowPx,
          totalImgs: imgs.length,
          brokenImgs,
          cloudflareImgs,
          cspViolations: window.__demoCspViolations || []
        };
      });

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

      const screenshotRel = `screenshots/${vp.name}-${check.key}.png`;
      await page.screenshot({ path: path.join(OUT_DIR, screenshotRel), fullPage: true });

      const passed =
        !loadError &&
        httpStatus === 200 &&
        hasExpectedText &&
        hasWatermark &&
        forbiddenMatched.length === 0 &&
        cloudflareOk &&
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
        overflowPx: audit.overflowPx,
        totalImgs: audit.totalImgs,
        cloudflareLoadedCount: audit.cloudflareImgs,
        brokenImgsCount: audit.brokenImgs.length,
        http402Count: http402Urls.length,
        cspViolationsCount: cspViolations.length,
        pageErrorsCount: pageErrors.length,
        consoleErrorsCount: consoleErrors.length,
        failedRequestsCount: failedRequests.length,
        screenshot: screenshotRel,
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
        `[${row.result}] ${vp.name.padEnd(6)} ${check.key.padEnd(32)} overflow=${row.overflowPx}px cf=${row.cloudflareLoadedCount} broken=${row.brokenImgsCount} 402=${row.http402Count} errs=${row.pageErrorsCount}/${row.consoleErrorsCount}`
      );
      await page.close();
    }
    await context.close();
  }

  await browser.close();

  const passCount = results.filter((r) => r.result === "PASS").length;
  const failCount = results.filter((r) => r.result === "FAIL").length;
  const summary = {
    executedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    totals: {
      pass: passCount,
      fail: failCount,
      total: results.length
    },
    results
  };

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(summary, null, 2) + "\n");
  console.log(`\nDemo browser verification: ${passCount}/${results.length} PASS (${failCount} FAIL)`);
  if (failCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Runner error:", err);
  process.exit(1);
});
