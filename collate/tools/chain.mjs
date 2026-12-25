#!/usr/bin/env node
// Checks that the files under docs/domain connect: each change starts where the last ended, each area file is
// true of its last change, every thing is in the index with an owner. With --from and --to it also lists the
// changed files that no described area covers.
// Usage: node chain.mjs [--root <repository folder, default .>] [--from <commit> --to <commit>]
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { args, readJson } from "./lib.mjs";

const { named } = args(process.argv.slice(2));
const root = typeof named.root === "string" ? named.root : ".";
const dir = join(root, "docs", "domain");
if (!existsSync(dir)) { console.error(`no ${dir}`); process.exit(2); }
const jsonIn = (folder) => (existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".json")).sort() : []);
const areas = jsonIn(dir).filter((name) => name !== "index.json" && name !== "map.json").map((name) => ({ file: name.replace(/\.json$/, ""), ...readJson(join(dir, name)) }));
const changes = jsonIn(join(dir, "changes")).map((name) => ({ file: name, ...readJson(join(dir, "changes", name)) }));
const same = (a, b) => Boolean(a) && Boolean(b) && (String(a).startsWith(String(b)) || String(b).startsWith(String(a)));
const problems = [], notes = [];

/** The changes of one area in order, following each `to` to the change that starts from it. */
function ordered(own) {
  const starts = own.filter((change) => !own.some((other) => other !== change && same(other.to, change.from)));
  const chain = [];
  for (let next = starts[0]; next && !chain.includes(next); next = own.find((change) => same(change.from, next.to))) chain.push(next);
  return { chain, starts };
}

for (const area of areas) {
  const own = changes.filter((change) => change.area === area.area);
  if (own.length === 0) { notes.push(`${area.file}: no change file, so it was never checked`); continue; }
  const { chain, starts } = ordered(own);
  if (starts.length > 1) problems.push(`${area.file}: ${starts.length} changes start from nothing before them (${starts.map((c) => c.file).join(", ")})`);
  for (const change of own) if (!chain.includes(change) && starts.length <= 1) problems.push(`${area.file}: ${change.file} does not follow from another change`);
  const last = chain.at(-1);
  if (last && !same(last.to, area.commit)) problems.push(`${area.file}: the file is true of ${area.commit}, its last change ends at ${last.to}`);
  for (const change of own) if (!change.check || Object.keys(change.check).length === 0) notes.push(`${area.file}: ${change.file} has no check`);
}

const indexPath = join(dir, "index.json");
if (!existsSync(indexPath)) notes.push("no index.json: the whole domain is not listed");
else {
  const index = readJson(indexPath);
  const listed = new Map((index.things ?? []).map((thing) => [thing.name, thing]));
  for (const area of areas) for (const thing of area.things ?? []) {
    if (!listed.has(thing.name)) problems.push(`${thing.name} is in ${area.file} and not in the index`);
  }
  for (const thing of index.things ?? []) {
    const owner = areas.find((area) => area.file === thing.area);
    if (!thing.area) problems.push(`${thing.name} is in no area`);
    else if (!owner) notes.push(`${thing.name}: area ${thing.area} is not described yet`);
    else if (!(owner.things ?? []).some((own) => own.name === thing.name)) problems.push(`${thing.name}: the index puts it in ${thing.area}, which does not have it`);
    else if (thing.statesFrom !== "described") notes.push(`${thing.name}: its states in the index are still unconfirmed`);
    for (const link of thing.links ?? []) {
      if (!listed.has(link.to) && !(index.outside ?? []).some((system) => system.name === link.to)) problems.push(`${thing.name} links to ${link.to}, which the index does not name`);
    }
  }
}

if (typeof named.from === "string" && typeof named.to === "string") {
  const changed = execFileSync("git", ["-C", root, "diff", "--name-only", named.from, named.to], { encoding: "utf8" }).split("\n").filter(Boolean);
  const covered = areas.flatMap((area) => area.paths ?? []).map((path) => path.replace(/\/+$/, ""));
  const outside = changed.filter((file) => !file.startsWith("docs/domain/") && !covered.some((path) => file === path || file.startsWith(`${path}/`)));
  console.log(`${changed.length} files changed, ${outside.length} under no described area's paths:`);
  for (const file of outside) console.log(`  ${file}`);
}
for (const line of notes) console.log(`note: ${line}`);
for (const line of problems) console.log(`problem: ${line}`);
console.log(`${areas.length} areas, ${changes.length} changes, ${problems.length} problems`);
process.exit(problems.length > 0 ? 1 : 0);
