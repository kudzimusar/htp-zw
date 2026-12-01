#!/usr/bin/env node
// Narrow non-live scope classifier for HT-MVP-UIAT-01-R3-ICR05B on the unified
// reunification integration branch. Preserves the immutable protected G2
// execution allowlist in run-protected-staging-uat.mjs without wildcard bypasses
// or authorizing live staging execution.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const IMMUTABLE_G2_BRANCHES = Object.freeze([
  "release/ht-mvp-2.0-final",
  "fix/ht-g2-rbac-session-boundary"
]);

export const EXACT_UNIFIED_INTEGRATION_BRANCH =
  "integration/ht-mvp-reunification-release-close-01";

export const REQUIRED_UNIFIED_ANCESTORS = Object.freeze([
  {
    label: "G1 release/ht-mvp-2.0-final",
    sha: "48de82ebcaa7abba59725e2de7fe5d8616c13d61"
  },
  {
    label: "G2 accepted security PR #153",
    sha: "46f3b0bd0d7b3da7c929b723e673f7bf73fd424c"
  },
  {
    label: "G3 frozen preview PR #156",
    sha: "7434e70d632e122a1c3feb773d0a81d2921bc854"
  },
  {
    label: "PR #159 RV01/RV02 accepted source",
    sha: "49b82438c8f990a8b65c4172fd0ee51839c6e984"
  },
  {
    label: "PR #160 G2/G4/G6 closure pack",
    sha: "684734057b0dd3a04d69e85fc2d0ae7534dfc2f2"
  }
]);

function gitStdout(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"]
  }).trim();
}

function reject(reason, extra = {}) {
  return {
    ok: false,
    isUnifiedIntegrationCandidate: false,
    scope: "rejected-non-unified-branch",
    g2StagingUatCertified: false,
    g2LiveExecutionAuthorized: false,
    reason,
    ...extra
  };
}

/**
 * Accepts only the single unified reunification integration ref when checked
 * out at an exact 40-hex commit matching HEAD with all five accepted ancestors.
 */
export function classifyUnifiedIntegrationScope({
  ref,
  sha,
  cwd = process.cwd(),
  requiredAncestors = REQUIRED_UNIFIED_ANCESTORS
} = {}) {
  const normalizedRef = typeof ref === "string" ? ref.trim() : "";
  const normalizedSha = typeof sha === "string" ? sha.trim().toLowerCase() : "";

  if (!normalizedRef) {
    return reject("MISSING_CANDIDATE_REF");
  }
  if (IMMUTABLE_G2_BRANCHES.includes(normalizedRef)) {
    return reject("IMMUTABLE_G2_BRANCH_EXCLUDED", { candidateRef: normalizedRef });
  }
  if (normalizedRef !== EXACT_UNIFIED_INTEGRATION_BRANCH) {
    return reject("UNAPPROVED_BRANCH_REF", {
      candidateRef: normalizedRef,
      expectedRef: EXACT_UNIFIED_INTEGRATION_BRANCH
    });
  }
  if (!/^[0-9a-f]{40}$/.test(normalizedSha)) {
    return reject("INVALID_SHA_FORMAT", {
      candidateRef: normalizedRef,
      candidateSha: normalizedSha
    });
  }

  let actualHead;
  try {
    actualHead = gitStdout(cwd, ["rev-parse", "--verify", "HEAD"]).toLowerCase();
  } catch (error) {
    return reject("GIT_HEAD_UNAVAILABLE", {
      candidateRef: normalizedRef,
      candidateSha: normalizedSha,
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  if (actualHead !== normalizedSha) {
    return reject("HEAD_SHA_MISMATCH", {
      candidateRef: normalizedRef,
      candidateSha: normalizedSha,
      actualHeadSha: actualHead
    });
  }

  try {
    const objectType = gitStdout(cwd, ["cat-file", "-t", normalizedSha]);
    if (objectType !== "commit") {
      return reject("NON_COMMIT_OBJECT", { candidateRef: normalizedRef, candidateSha: normalizedSha });
    }
  } catch {
    return reject("UNKNOWN_COMMIT", { candidateRef: normalizedRef, candidateSha: normalizedSha });
  }

  const verifiedAncestors = [];
  for (const ancestor of requiredAncestors) {
    try {
      execFileSync("git", ["merge-base", "--is-ancestor", ancestor.sha, normalizedSha], {
        cwd,
        stdio: ["pipe", "pipe", "pipe"]
      });
      verifiedAncestors.push({ ...ancestor });
    } catch {
      return reject("MISSING_REQUIRED_ANCESTOR", {
        candidateRef: normalizedRef,
        candidateSha: normalizedSha,
        missingAncestor: ancestor
      });
    }
  }

  return {
    ok: true,
    isUnifiedIntegrationCandidate: true,
    scope: "unified-reunification-non-live-containment",
    candidateRef: normalizedRef,
    candidateSha: normalizedSha,
    verifiedAncestors,
    g2StagingUatCertified: false,
    g2LiveExecutionAuthorized: false
  };
}

function parseCliArgs(argv) {
  let ref = "";
  let sha = "";
  let cwd = process.cwd();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--ref") ref = argv[++i] ?? "";
    else if (arg === "--sha") sha = argv[++i] ?? "";
    else if (arg === "--cwd") cwd = argv[++i] ?? cwd;
  }
  return { ref, sha, cwd };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = classifyUnifiedIntegrationScope(parseCliArgs(process.argv.slice(2)));
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}
