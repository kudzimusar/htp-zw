import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Extracts the primary (first listed) worktree path from `git worktree list --porcelain`.
 */
export function parsePrimaryWorktreePath(porcelainOutput) {
  if (typeof porcelainOutput !== "string") return null;
  for (const line of porcelainOutput.split(/\r?\n/)) {
    if (line.startsWith("worktree ")) {
      const candidate = line.slice("worktree ".length).trim();
      if (candidate) return candidate;
    }
  }
  return null;
}

/**
 * Resolves the executing repository/worktree root dynamically and verifies:
 * 1. The executing worktree resolves to a valid git repository.
 * 2. When executing inside an isolated linked worktree distinct from the primary checkout,
 *    the primary checkout has zero tracked edits/deletions/staged changes (`git status --porcelain -uno`)
 *    and zero untracked files outside preserved Owner UAT artifacts (`docs/owner-uat/`).
 */
export function assertIsolatedWorktreeIntegrity(fromDir) {
  const executingRepo = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    cwd: fromDir,
    encoding: "utf8"
  }).trim();
  assert.ok(executingRepo && fs.existsSync(executingRepo), "Executing worktree root must exist");

  const porcelain = execFileSync("git", ["worktree", "list", "--porcelain"], {
    cwd: executingRepo,
    encoding: "utf8"
  });
  const primaryRepo = parsePrimaryWorktreePath(porcelain);
  if (!primaryRepo || !fs.existsSync(primaryRepo)) {
    return { executingRepo, primaryRepo: null };
  }

  if (path.resolve(primaryRepo) !== path.resolve(executingRepo)) {
    const trackedStatus = execFileSync("git", ["status", "--porcelain", "-uno"], {
      cwd: primaryRepo,
      encoding: "utf8"
    }).trim();
    assert.strictEqual(
      trackedStatus,
      "",
      `Primary repository at ${primaryRepo} must have zero tracked modifications when running inside ${executingRepo}. Found:\n${trackedStatus}`
    );

    const untrackedAll = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], {
      cwd: primaryRepo,
      encoding: "utf8"
    })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const unexpectedUntracked = untrackedAll.filter(
      (relPath) => !relPath.startsWith("docs/owner-uat/")
    );
    assert.deepStrictEqual(
      unexpectedUntracked,
      [],
      `Primary repository at ${primaryRepo} has unexpected untracked files outside preserved Owner UAT artifacts: ${unexpectedUntracked.join(", ")}`
    );
  }

  return { executingRepo, primaryRepo };
}
