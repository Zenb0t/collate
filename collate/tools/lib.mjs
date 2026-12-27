// Shared by the tools. Everything here is a pure function of the files it is given.
import { readFileSync } from "node:fs";

export const STATUSES = ["stated+observed", "observed", "stated", "contradicted", "inferred", "unknown", "unreached"];
export const LABELS = {
  "stated+observed": "agreed", observed: "code only", stated: "document only",
  contradicted: "disagree", inferred: "inferred", unknown: "unknown", unreached: "not in use",
};

export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/** Every statement and move of an area file, keyed by id, with the event it sits under. */
export function flatten(area) {
  const byId = new Map();
  if (!area) return byId;
  const put = (item, where, kind, event) => byId.set(item.id, { item, where, kind, event });
  for (const event of area.events ?? []) {
    for (const kind of ["requires", "produces"]) for (const s of event[kind] ?? []) put(s, event.when, kind, event);
    for (const move of event.moves ?? []) put(move, event.when, "move", event);
  }
  for (const s of area.invariants ?? []) put(s, "Always", "invariant", null);
  for (const s of area.crossCutting ?? []) put(s, "Across the area", "crossCutting", null);
  return byId;
}

export const wording = ({ item, kind }) => (kind === "move" ? `${item.thing}: ${item.from} → ${item.to}` : item.text);

/** A signal with its text: its own, or the wording of the one statement behind it. Null where neither gives one. */
export function withText(signal, before, after) {
  if (signal.text) return signal;
  const [id, ...others] = signal.ids ?? [];
  const entry = after.get(id) ?? before.get(id);
  return entry && others.length === 0 ? { text: wording(entry), ...signal } : null;
}

/** added, reworded, removed, or null. Reworded is a change of text or status; a note or a citation alone is not. */
export function difference(before, after, id) {
  const was = before.get(id), now = after.get(id);
  if (now && !was) return "added";
  if (was && !now) return "removed";
  if (!was || !now) return null;
  return wording(was) !== wording(now) || was.item.status !== now.item.status ? "reworded" : null;
}

/** What differs between two area files, with corrections kept apart from changes. */
export function compare(beforeArea, afterArea, corrections = []) {
  const before = flatten(beforeArea), after = flatten(afterArea);
  const result = { added: [], reworded: [], removed: [], corrections: [], touched: [], untouched: [] };
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const kind = difference(before, after, id);
    if (corrections.includes(id)) result.corrections.push(id);
    else if (kind) result[kind].push(id);
    else if (JSON.stringify(before.get(id).item) !== JSON.stringify(after.get(id).item)) result.touched.push(id);
    else result.untouched.push(id);
  }
  const names = (list, key) => new Set((list ?? []).map((x) => (typeof x === "string" ? x : x[key])));
  const sets = (key, field) => {
    const was = names(beforeArea?.[key], field), now = names(afterArea?.[key], field);
    return { added: [...now].filter((x) => !was.has(x)), removed: [...was].filter((x) => !now.has(x)) };
  };
  return { ...result, events: sets("events", "id"), things: sets("things", "name"), questions: sets("questions") };
}

/** The `counts` of a change file. */
export function countsOf(beforeArea, afterArea, corrections = []) {
  const diff = compare(beforeArea, afterArea, corrections);
  const before = flatten(beforeArea), after = flatten(afterArea);
  const statusOf = (map, id) => map.get(id)?.item.status;
  const both = [...after.keys()].filter((id) => before.has(id));
  const all = [...after.values()].map((entry) => entry.item);
  const size = ({ added, removed }) => ({ added: added.length, removed: removed.length });
  return {
    added: diff.added.length, reworded: diff.reworded.length, removed: diff.removed.length,
    untouched: diff.untouched.length + diff.touched.length,
    nowAgree: both.filter((id) => statusOf(before, id) === "contradicted" && statusOf(after, id) === "stated+observed").length,
    nowDisagree: [...after.keys()].filter((id) => statusOf(after, id) === "contradicted" && statusOf(before, id) !== "contradicted").length,
    nowDocumented: both.filter((id) => statusOf(before, id) === "observed" && statusOf(after, id) === "stated+observed").length,
    disagree: all.filter((item) => item.status === "contradicted").length,
    suspect: all.filter((item) => item.suspect).length,
    events: size(diff.events), things: size(diff.things), questions: size(diff.questions),
  };
}

/** Command-line arguments: positional ones, and `--name value` pairs. */
export function args(argv) {
  const positional = [], named = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) named[argv[i].slice(2)] = argv[i + 1]?.startsWith("--") || argv[i + 1] === undefined ? true : argv[++i];
    else positional.push(argv[i]);
  }
  return { positional, named };
}
