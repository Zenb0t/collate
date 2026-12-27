#!/usr/bin/env node
// Completes a change file and writes its two pages. It fails unless every changed id is in exactly one signal.
// A `changed` signal left without a text gets the wording of the one statement behind it, and the pages say it once.
// Usage: node build.mjs docs/domain/changes/<to>-<area>.json --after <area.json> [--before <area.json at FROM>]
// Leave --before out for a first description. Writes `counts` into the change file, and <name>.md and <name>.html beside it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LABELS, args, compare, countsOf, flatten, readJson, withText, wording } from "./lib.mjs";

const { positional, named } = args(process.argv.slice(2));
if (positional.length !== 1 || typeof named.after !== "string") {
  console.error("usage: node build.mjs <change.json> --after <area.json> [--before <area.json>]");
  process.exit(2);
}
const changePath = positional[0];
const change = readJson(changePath);
const afterArea = readJson(named.after);
const beforeArea = typeof named.before === "string" ? readJson(named.before) : null;
const before = flatten(beforeArea), after = flatten(afterArea);
const corrections = change.corrections ?? [];
const check = change.check ?? {};
const problems = [];
const known = (id) => after.get(id) ?? before.get(id);
change.changed = (change.changed ?? []).map((signal) => {
  const complete = withText(signal, before, after);
  if (!complete) problems.push(`a changed signal has no text, which only one with a single known statement can do: ${(signal.ids ?? []).join(", ") || "no ids"}`);
  return complete ?? signal;
});
const signals = [...(change.decide ?? []), ...change.changed];

// Every id the change added, reworded or removed sits in exactly one signal; corrections sit in none.
const diff = compare(beforeArea, afterArea, corrections);
const changedIds = beforeArea ? [...diff.added, ...diff.reworded, ...diff.removed] : [];
const uses = new Map();
for (const signal of signals) for (const id of signal.ids ?? []) uses.set(id, (uses.get(id) ?? 0) + 1);
for (const id of changedIds) {
  if (!uses.has(id)) problems.push(`${id} changed and is in no signal`);
  else if (uses.get(id) > 1) problems.push(`${id} is in ${uses.get(id)} signals`);
}
for (const signal of signals) {
  const ids = signal.ids ?? [], repeated = ids.length > 1 && ids.find((id) => known(id) && wording(known(id)) === signal.text);
  if (repeated) problems.push(`a signal repeats ${repeated} word for word: say what its statements mean together`);
}
for (const id of uses.keys()) {
  if (corrections.includes(id)) problems.push(`${id} is a correction and is in a signal's ids: name it in "see"`);
  else if (!before.has(id) && !after.has(id)) problems.push(`${id} is in a signal and in neither file`);
}
const limit = change.closing ? 7 : 4;
if ((change.decide ?? []).length > limit) problems.push(`${change.decide.length} decisions: the limit is ${limit}`);
if ((change.changed ?? []).length > 7) problems.push(`${change.changed.length} changed signals: the limit is 7`);
if (problems.length > 0) { for (const line of problems) console.error(`problem: ${line}`); process.exit(1); }

change.counts = countsOf(beforeArea, afterArea, corrections);
writeFileSync(changePath, `${JSON.stringify(change, null, 2)}\n`);

// The closing line: what the Second reader found missing, never a share stated.
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const c = change.counts;
const foot = [`Documents and code: ${c.nowAgree} now agree · ${c.disagree} still disagree · ${c.suspect} look unintended.`];
const found = (check.changes ?? []).filter((x) => x.verdict !== "stated").length;
if ((check.changes ?? []).length > 0) {
  foot.push(found > 0 ? `Second reader found ${plural(found, "change", "changes")} the update had missed or half-stated, written since;` : "Second reader found no change the update had missed;");
} else if (check.statements) {
  const wrong = check.statements.filter((x) => x.verdict === "false").length;
  foot.push(`Second reader found ${wrong} of ${check.statements.length} ${check.sampled === false ? "" : "sampled "}statements false, rewritten since;`);
} else foot.push("Not checked by a Second reader;");
const fixed = (check.fixed ?? []).length, again = (check.reread ?? []).filter((x) => x.verdict === "false").length;
foot.push(fixed > 0 ? `${fixed} fixed after the check, ${check.reread ? `re-read: ${again} narrowed again` : "not re-read"}.` : "nothing to fix.");
if (corrections.length > 0) foot.push(`${plural(corrections.length, "correction", "corrections")} to the description.`);
foot.push("Read from code, not run.");
if (change.closing) foot.push(change.closing);

// Markdown: signals on top, everything else folded.
/** How the change touched one id: added, reworded, removed, or null. */
function diffKind(id) {
  if (diff.added.includes(id)) return "added";
  if (diff.reworded.includes(id)) return "reworded";
  if (diff.removed.includes(id)) return "removed";
  return null;
}
const TAGS = { added: "New", reworded: "Changed", removed: "Removed" };
const tagOf = (id) => (corrections.includes(id) ? "Correction" : beforeArea ? TAGS[diffKind(id)] ?? "Unchanged" : "Described");
const placeOf = (place) => (place.looked ? `looked in ${place.looked.join(", ")}` : `\`${place.file}:${place.lines ?? ""}\``);
/** One statement with how it is known. `said` leaves out its wording, for a signal whose text is that wording. */
function line(id, said = false) {
  const entry = known(id);
  if (!entry) return `- ${id}: not in either file`;
  const { item } = entry;
  const evidence = [...[item.code ?? []].flat().map(placeOf), ...[item.document ?? []].flat().map((d) => `${d.file}${d.where ? `, "${d.where}"` : ""}`)].join(" · ");
  const flags = [LABELS[item.status] ?? item.status, item.suspect ? "looks unintended" : null].filter(Boolean).join(", ");
  return `- **${tagOf(id)}** ${id} · ${flags}${said ? "" : `: ${wording(entry)}`}${evidence ? `\n  <details><summary>evidence</summary>${evidence}${item.note ? ` · ${item.note}` : ""}</details>` : ""}`;
}
const safe = (state) => state.replace(/[^A-Za-z0-9_]/g, "_");
function diagrams() {
  const out = [];
  for (const thing of afterArea.things ?? []) {
    const moves = [...after.values(), ...[...before.values()].filter((e) => !after.has(e.item.id))].filter((e) => e.kind === "move" && e.item.thing === thing.name);
    if (moves.length === 0) continue;
    const touched = !beforeArea || moves.some((e) => diffKind(e.item.id));
    const rows = moves.map((e) => {
      const mark = diffKind(e.item.id) === "added" && beforeArea ? " (added)" : diffKind(e.item.id) === "removed" ? " (removed)" : "";
      const from = e.item.from === "new" ? "[*]" : safe(e.item.from), to = e.item.to === "deleted" ? "[*]" : safe(e.item.to);
      return `    ${from} --> ${to}: ${e.event?.verb ?? ""}${mark}`;
    });
    out[touched ? "unshift" : "push"](`**${thing.name}${touched ? "" : " · unchanged"}**\n\n\`\`\`mermaid\nstateDiagram-v2\n${[...new Set(rows)].join("\n")}\n\`\`\``);
  }
  return out;
}
function fold(signal) {
  const ids = [...(signal.ids ?? []), ...(signal.see ?? [])];
  const lines = ids.map((id) => line(id, known(id) !== undefined && wording(known(id)) === signal.text));
  return `<details><summary>${signal.text} (${ids.length})</summary>\n\n${lines.join("\n")}\n\n</details>`;
}
const list = (title, items) => (items.length === 0 ? [] : [`**${title} (${items.length})**`, ...items.map((s) => `- ${s.text}${s.why ? ` ${s.why}` : ""}${s.link ? ` → ${s.link}` : ""}`), ""]);
const empty = beforeArea && changedIds.length === 0 && corrections.length === 0;
const md = [
  `# ${change.area}: ${change.title ?? change.to}`, "",
  ...(empty ? [`No change to what ${change.area} does.`, ""] : [...list("Needs a decision", change.decide ?? []), ...list(beforeArea ? "What changed" : "What it does", change.changed ?? [])]),
  foot.join(" "), "",
  ...diagrams().flatMap((d) => [d, ""]),
  ...signals.filter((s) => [...(s.ids ?? []), ...(s.see ?? [])].length > 0).flatMap((s) => [fold(s), ""]),
].join("\n");
const base = changePath.replace(/\.json$/, "");
writeFileSync(`${base}.md`, md);

// The page: the template with the data put in.
const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "page-template.html"), "utf8");
const marker = "const DATA = null;";
if (template.split(marker).length !== 2) { console.error("problem: the template's data marker is missing or repeated"); process.exit(1); }
const hasMap = existsSync(join(dirname(changePath), "..", "map.html"));
const map = hasMap ? `../map.html#region/${basename(named.after, ".json").toLowerCase().replace(/[^a-z0-9]+/g, "").replace(/^(\d)/, "r$1")}` : null;
const data = JSON.stringify({ change, before: beforeArea, after: afterArea, map }).replace(/<\//g, "<\\/");
writeFileSync(`${base}.html`, template.replace(marker, () => `const DATA = ${data};`));
console.log(`${base}.json counts written · ${base}.md · ${base}.html`);
console.log(`${c.added} added, ${c.reworded} reworded, ${c.removed} removed, ${corrections.length} corrections`);
