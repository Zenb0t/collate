// What git can tell about a described area. Every answer is null where there is no git, no history or no such
// commit, so a map can be built anywhere. Runs git locally and reads only.
import { execFileSync } from "node:child_process";

const isCommit = (text) => /^[0-9a-f]{4,40}$/i.test(text ?? "");

function git(root, ...command) {
  try {
    return execFileSync("git", command, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/** How many commits touched these paths since the commit the area was read at. */
export function commitsSince(root, commit, paths) {
  if (!isCommit(commit) || !paths?.length) return null;
  const count = git(root, "rev-list", "--count", `${commit}..HEAD`, "--", ...paths);
  return count === null ? null : Number(count);
}

/** The day a commit was made, as YYYY-MM-DD. */
export const dateOf = (root, commit) => (isCommit(commit) ? git(root, "log", "-1", "--format=%cs", commit) || null : null);
