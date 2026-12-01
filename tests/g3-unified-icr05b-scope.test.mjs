import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import {
  EXACT_UNIFIED_INTEGRATION_BRANCH,
  IMMUTABLE_G2_BRANCHES,
  REQUIRED_UNIFIED_ANCESTORS,
  classifyUnifiedIntegrationScope
} from "../scripts/release/classify-icr05b-unified-scope.mjs";

const REPO_ROOT = process.cwd();
const WORKFLOW_PATH = path.join(REPO_ROOT, ".github/workflows/ht-mvp-uiat01-r3-icr05b-certification.yml");
const EXECUTOR_PATH = path.join(REPO_ROOT, "scripts/release/run-protected-staging-uat.mjs");
const PINNED_EXECUTOR_SHA256 =
  "862d39d0c4f571507e2737da15daa51b1eb02c66778b6d86f4638caedeb245c0";

function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"]
  }).trim();
}

test("unified scope classifier accepts exact integration branch at HEAD with all accepted ancestors and grants zero live G2 authority", () => {
  const currentHead = git(REPO_ROOT, ["rev-parse", "HEAD"]);
  const result = classifyUnifiedIntegrationScope({
    ref: EXACT_UNIFIED_INTEGRATION_BRANCH,
    sha: currentHead,
    cwd: REPO_ROOT
  });

  assert.equal(result.ok, true);
  assert.equal(result.isUnifiedIntegrationCandidate, true);
  assert.equal(result.scope, "unified-reunification-non-live-containment");
  assert.equal(result.candidateRef, EXACT_UNIFIED_INTEGRATION_BRANCH);
  assert.equal(result.candidateSha, currentHead);
  assert.equal(result.verifiedAncestors.length, REQUIRED_UNIFIED_ANCESTORS.length);
  assert.equal(result.g2StagingUatCertified, false);
  assert.equal(result.g2LiveExecutionAuthorized, false);
});

test("unified scope classifier fails closed on unapproved, wildcard-lookalike, and immutable G2 branch refs", () => {
  const currentHead = git(REPO_ROOT, ["rev-parse", "HEAD"]);
  const badRefs = [
    "",
    "HEAD",
    "main",
    "integration/evil",
    "integration/ht-mvp-reunification-release-close-02",
    "integration/ht-mvp-reunification-release-close-01-forged",
    "refs/heads/integration/ht-mvp-reunification-release-close-01",
    "feat/ht-g3-preview",
    "fix/ht-mvp-owner-uat-p0-launch-rc1"
  ];

  for (const badRef of badRefs) {
    const res = classifyUnifiedIntegrationScope({ ref: badRef, sha: currentHead, cwd: REPO_ROOT });
    assert.equal(res.ok, false, `must reject ref=${badRef}`);
    assert.equal(res.isUnifiedIntegrationCandidate, false);
    assert.equal(res.g2LiveExecutionAuthorized, false);
  }

  for (const g2Branch of IMMUTABLE_G2_BRANCHES) {
    const res = classifyUnifiedIntegrationScope({ ref: g2Branch, sha: currentHead, cwd: REPO_ROOT });
    assert.equal(res.ok, false);
    assert.equal(res.reason, "IMMUTABLE_G2_BRANCH_EXCLUDED");
  }
});

test("unified scope classifier fails closed on invalid or mismatched commit SHAs (including valid ancestor SHAs)", () => {
  const badShas = [
    "",
    "ab3fb118",
    "0000000000000000000000000000000000000000",
    "49b82438c8f990a8b65c4172fd0ee51839c6e984",
    "48de82ebcaa7abba59725e2de7fe5d8616c13d61"
  ];

  for (const badSha of badShas) {
    const res = classifyUnifiedIntegrationScope({
      ref: EXACT_UNIFIED_INTEGRATION_BRANCH,
      sha: badSha,
      cwd: REPO_ROOT
    });
    assert.equal(res.ok, false, `must reject sha=${badSha}`);
    assert.equal(res.isUnifiedIntegrationCandidate, false);
    assert.equal(res.g2StagingUatCertified, false);
  }
});

test("unified scope classifier fails closed when any required component ancestor is missing", () => {
  const currentHead = git(REPO_ROOT, ["rev-parse", "HEAD"]);

  // 1. Partial/wrong ancestor check against an unrelated commit existing in repo or synthetic missing hash
  const missingAncestorRes = classifyUnifiedIntegrationScope({
    ref: EXACT_UNIFIED_INTEGRATION_BRANCH,
    sha: currentHead,
    cwd: REPO_ROOT,
    requiredAncestors: [
      ...REQUIRED_UNIFIED_ANCESTORS,
      { label: "forged-missing-parent", sha: "1111111111111111111111111111111111111111" }
    ]
  });
  assert.equal(missingAncestorRes.ok, false);
  assert.equal(missingAncestorRes.reason, "MISSING_REQUIRED_ANCESTOR");

  // 2. Spoofed local git repository using exact branch name without the G1-G6 ancestry graph
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "ht-unified-wrong-ancestry-"));
  try {
    git(tmpRepo, ["init", "-q", "-b", EXACT_UNIFIED_INTEGRATION_BRANCH]);
    git(tmpRepo, ["config", "user.email", "test@healthtimes.test"]);
    git(tmpRepo, ["config", "user.name", "Test"]);
    fs.writeFileSync(path.join(tmpRepo, "README.md"), "spoof\n");
    git(tmpRepo, ["add", "README.md"]);
    git(tmpRepo, ["commit", "-q", "-m", "spoof branch root"]);
    const spoofHead = git(tmpRepo, ["rev-parse", "HEAD"]);

    const cliRun = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, "scripts/release/classify-icr05b-unified-scope.mjs"),
        "--ref",
        EXACT_UNIFIED_INTEGRATION_BRANCH,
        "--sha",
        spoofHead,
        "--cwd",
        tmpRepo
      ],
      { encoding: "utf8" }
    );
    assert.notEqual(cliRun.status, 0);
    const parsed = JSON.parse(cliRun.stdout);
    assert.equal(parsed.ok, false);
    assert.equal(parsed.reason, "MISSING_REQUIRED_ANCESTOR");
    assert.equal(parsed.g2LiveExecutionAuthorized, false);
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test("immutable G2 executor stays pinned and still rejects unified integration branch with UNAPPROVED_REF", () => {
  const digest = crypto.createHash("sha256").update(fs.readFileSync(EXECUTOR_PATH)).digest("hex");
  assert.equal(digest, PINNED_EXECUTOR_SHA256);

  // Use a clean cloned repo checked out on the unified branch so both uncommitted dev
  // trees and clean CI checkouts exercise the exact UNAPPROVED_REF branch gate directly.
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "ht-unified-g2-exec-check-"));
  try {
    git(tmpRepo, ["clone", "--quiet", "--no-hardlinks", REPO_ROOT, "."]);
    git(tmpRepo, ["checkout", "-B", EXACT_UNIFIED_INTEGRATION_BRANCH]);
    const execRes = spawnSync(
      process.execPath,
      [path.join(tmpRepo, "scripts/release/run-protected-staging-uat.mjs"), "--mode", "verify-route", "--expected-sha", git(tmpRepo, ["rev-parse", "HEAD"])],
      { cwd: tmpRepo, encoding: "utf8" }
    );
    assert.notEqual(execRes.status, 0);
    assert.match(`${execRes.stderr}\n${execRes.stdout}`, /UNAPPROVED_REF/);
  } finally {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});

test("ICR05B workflow enforces exact unified classifier without wildcard integration/* bypasses", () => {
  const workflowSrc = fs.readFileSync(WORKFLOW_PATH, "utf8");
  assert.doesNotMatch(workflowSrc, /integration\/\*/);
  assert.doesNotMatch(workflowSrc, /startsWith\([^)]*integration\//);
  const classifierCalls = workflowSrc.match(/scripts\/release\/classify-icr05b-unified-scope\.mjs/g) ?? [];
  assert.equal(classifierCalls.length, 2);
  assert.match(workflowSrc, /g2LiveExecutionAuthorized:\s*false/);
});
