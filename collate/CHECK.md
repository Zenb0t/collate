# The Second reader

Two roles, named once in SKILL.md: the **writer** describes and updates; the **Second reader** checks
and has not seen the writer at work. Run the reader as a subagent or a fresh session, on the most
capable model you have, and give it:

- this file and STATEMENTS.md;
- `GLOSSARY.md` (the statements use its terms);
- the two versions of the repository, or the one version for a first description;
- the file before (OLD) and after (NEW), or the one file for a first description;
- where to write.

Nothing else: no report from the writer, no summary of what changed. This file points at no other.

The reader writes `{"check": {...}}` with exactly the keys named below, and runs nothing.

## Checking an update

Order matters.

1. Read OLD, to know the area.
2. Work out the real changes to the area's behaviour from the code and the documents alone, and **write
   them down before opening NEW**. To find them: compare the area's `paths`; compare every file OLD
   cites; then the other source files, schema, migrations and documents that differ and bear on the
   area's things, by name, by what calls what, and by shared rules that apply without naming the thing
   (validation, permissions, framework-wide settings). When a shared rule or setting changed, try it
   against each operation of the area in turn, with the inputs that operation really takes, and write
   down every one it now refuses or lets through. A real change is one a person using or running the
   product could notice: a different outcome, refusal, permission, record or message. Renames, moves
   and refactorings are not.
   `changes: [{ "n": 1, "what": "<domain words>", "code": "<file:lines>", "late": false }]`
   Anything added after opening NEW gets `"late": true`.
3. Open NEW. Add to each change `"verdict"`: `stated`, `partly` or `missed`; `"ids"`: the statements
   that say it; and for `partly`, `"missing"`: what is not said.
4. For each statement and move NEW added or reworded (text, status, or a move's states):
   `statements: [{ "id": "S97", "verdict": "true" | "false" | "no change" | "cannot tell", "path": "<where it fails>", "code": "<file:lines>", "evidence": "<optional>" }]`
   - `false` needs the path on which it fails. A general rule that holds on only some paths is false.
     An exception stated in a neighbouring statement does not save it, and neither does one tucked into
     its own `note`: the `text` must carry it.
   - `no change` is a rewording with the same meaning.
   - `cannot tell` says in `path` what would settle it.
   - `evidence` is for a statement that is true while its note, status, quotation or citation is wrong:
     say what is wrong. The verdict stays `true`.
   - For a `contradicted` statement, judge whether both sides are reported accurately: the code does
     what the statement says it does, and the document says what is quoted.

   For each removed statement: `removed: [{ "id": "S71", "verdict": "rightly" | "wrongly" }]`.
5. For each statement NEW left untouched that the change bears on: is it still true? A statement that
   describes something working which can no longer happen is stale, however intact its own rule.
   `stale: [{ "id": "S65", "path": "<where it now fails>", "code": "<file:lines>" }]`
6. For each thing: `moves: { "missing": [{ "thing", "from", "to", "code" }], "notMade": ["M3"] }`: every
   move the code can now make that NEW lacks, and every move NEW has that no path can make. And
   `missingEvents: [{ "when": "<what happens>", "code": "<file:lines>" }]`: anything a person or the
   system can do to the area's things that NEW has no event for.
7. Everything NEW marks `contradicted` or `suspect`, among the statements the change added or reworded:
   trace it. `traced: [{ "id": "S111", "steps": "<the domain steps that produce it>", "guards": "<every guard looked for, in callers and the schema too>", "holds": true | false | "cannot tell", "settle": "<what would settle it>" }]`
   `holds` judges the behaviour: do those steps produce that outcome. Wording belongs to step 4.

**Paths that count**: every route, job, screen and public interface the running product has. A one-off
script, an import or an operator's tool counts when it ships and can be run against live data; say so
in `path`.

**Older gaps.** A gap that was already there at FROM (a stale statement, a missing move or event that
this change did not cause) gets `"older": true` on its entry. It is fixed as a correction, not counted
as a change.

**Second thoughts.** A reader who finds an earlier entry of their own was wrong does not delete it:
`withdrawn: [{ "entry": "changes 7", "why": "<one line>" }]`, naming the key and the `n` or `id`.

Ignore changes of line numbers and file paths alone.

## Checking a first description

There is no OLD. This is where most false statements are found, so it is a full stage.

1. Without opening the file, list from the code every event (anything a person or the system can do to
   the area's things) and every state. Write them down.
2. Open the file. `missingEvents` and `moves.missing` as in step 6 above; a state the file lacks goes in
   `missingEvents` with the event that reaches it.
3. Take a sample: every statement marked `contradicted` or `suspect`, every move, and of the rest every
   fifth in file order starting from the first, so the choice is not the reader's. Verdicts as in
   step 4 above, in `statements`; traces as in step 7.
4. If more than one in ten of the sampled statements is `false`, check every statement and write
   `"sampled": false`. Otherwise `"sampled": true`.

## After a check: fix, then re-read

This holds for an update and for a first description alike.

**The writer fixes** what the reader found: missed and partly stated changes are written, false and
stale statements are narrowed to what the code does, missing moves and events added, moves no path can
make removed, wrong notes and citations corrected. The verdicts stay as they were given. The writer
adds `"fixed": ["S97", …]` to `check`: every id rewritten or added because of it. A verdict the writer
disagrees with is left standing and reported to the person as a doubt.

**The fixes are re-read once**, by a reader who did not write them (the same **Second reader**, or a
fresh one), given what the first reader was given, the fixed file and the ids in `fixed`. What is
written while fixing is where the errors that remain come from: a missed change gets written from the
reader's one line, as a rule for every path, when the code applies it on some. For each of those ids
only:

- Find every place the code could apply the rule: every route, caller, older and newer screen, job and
  public interface that does the same act. Does the statement hold on each?
- An older screen or interface still in the product counts. A limit of operation that would stop
  anything (a quota, an outage) does not make a rule false.
- `reread: [{ "id": "S154", "verdict": "true" | "false", "path": "<where it fails>", "code": "<file:lines>" }]`,
  added to `check`.

The writer narrows each `false` one to the paths where it holds and names the ones where it does not.
That is the end: nothing is read a third time.

**Where the results go.** `check`, with `fixed` and `reread`, is stored in the change file (SIGNALS.md):
`docs/domain/changes/<to>-<area>.json` for an update, and the same file with `"from": null` for a first
description. The closing line of the signals says "n fixed after the check, re-read: m narrowed again",
or "not re-read" where no re-read was possible.
