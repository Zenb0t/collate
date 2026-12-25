# The Second reader

The **Second reader** has not seen the update being made. Run it as a subagent, or ask the person to
open a fresh session, and give it this file, STATEMENTS.md, the two versions of the repository, the
file before (OLD) and after (NEW), and where to write. Nothing else: no report from the update, no
summary of what changed. This file is all the reader needs; it points at no other.

The reader writes `{"check": {...}}` with exactly the keys named below. Run nothing.

## Order, which matters

1. Read OLD, to know the area.
2. Work out the real changes to the area's behaviour from the code and the documents alone, and **write
   them down before opening NEW**. To find them: compare the area's `paths`; compare every file OLD
   cites; then the other source files, schema, migrations and documents that differ and bear on the
   area's things, by name, by what calls what, and by shared rules that apply without naming the thing
   (validation, permissions, framework-wide settings). When a shared rule or setting changed, try it
   against each operation of the area in turn, with the inputs that operation really takes, and write
   down every one it now refuses or lets through. A real change is one a person using or running
   the product could notice: a different outcome, refusal, permission, record or message. Renames, moves
   and refactorings are not.
   `changes: [{ "n": 1, "what": "<domain words>", "code": "<file:lines>", "late": false }]`
   Anything added after opening NEW gets `"late": true`.
3. Open NEW. Add to each change `"verdict"`: `stated`, `partly` or `missed`; `"ids"`: the statements
   that say it; and for `partly`, `"missing"`: what is not said.
4. For each statement and move NEW added or reworded:
   `statements: [{ "id": "S97", "verdict": "true" | "false" | "no change", "path": "<where it fails>", "code": "<file:lines>" }]`
   `false` needs the path on which it fails. A general rule that holds on only some paths is false, and
   an exception stated in a neighbouring statement does not save it. `no change` is a rewording with the
   same meaning. For each removed statement: `removed: [{ "id": "S71", "verdict": "rightly" | "wrongly" }]`.
5. For each statement NEW left untouched that the change bears on: is it still true? A statement that
   describes something working which can no longer happen is stale, however intact its own rule.
   `stale: [{ "id": "S65", "path": "<where it now fails>", "code": "<file:lines>" }]`
6. For each thing: `moves: { "missing": [{ "thing", "from", "to", "code" }], "notMade": ["M3"] }`: every
   move the code can now make that NEW lacks, and every move NEW has that no path can make.
7. Everything NEW marks `contradicted` or `suspect`, among the statements the change added or reworded:
   trace it. `traced: [{ "id": "S111", "steps": "<the domain steps that produce it>", "guards": "<every guard looked for, in callers and the schema too>", "holds": true | false | "cannot tell", "settle": "<what would settle it>" }]`

Ignore changes of line numbers and file paths alone.

## After the check

The writer of the update fixes what the **Second reader** found: missed and partly stated changes are
written, false and stale statements are narrowed to what the code does, missing moves added, moves no
path can make removed. The verdicts stay as they were given, and the writer adds `"fixed": ["S97", …]`
to `check`: the ids rewritten or added because of it. A verdict the writer disagrees with is left
standing and reported to the person as a doubt.

## Re-reading the fixes

What is written while fixing is where the errors that remain come from: a missed change gets written
from the reader's one line, as a rule for every path, when the code applies it on some. So the fixes are
read once more, by a reader who did not write them (the **Second reader** again, or a fresh one), given
this file, the two versions, the fixed file and the ids in `fixed`. For each of those ids only:

- Find every place the code could apply the rule: every route, caller, older and newer screen, job and
  public interface that does the same act. Does the statement hold on each?
- An older screen or interface still in the product counts. A limit of operation that would stop
  anything (a quota, an outage) does not make a rule false.
- `reread: [{ "id": "S154", "verdict": "true" | "false", "path": "<where it fails>", "code": "<file:lines>" }]`,
  added to `check`.

The writer narrows each `false` one to the paths where it holds and names the ones where it does not.
That is the end: nothing is read a third time. The closing line of the signals says "n fixed after the
check, re-read: m narrowed again". Where no re-read was possible it says "n fixed after the check, not
re-read".

## A first description

There is no OLD. Take a sample: every statement marked `contradicted` or `suspect`, every move, and one
statement in five of the rest. Verdicts as in step 4, plus any event or state in the code that the file
lacks.
