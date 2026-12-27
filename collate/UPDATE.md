# Updating across one change

You are given the area's file, true of commit FROM, and a commit TO. You make the file true of TO,
touching as little as possible.

Get both versions side by side without disturbing the working tree: two folders you were given, or
`git worktree add <scratch>/from FROM` and the same for TO, removed when the change is written up.
Compare the folders. With folders and no history, a range cannot be taken merge by merge: update it in
one step and say so in the signals' closing line.

Start the change file now (its format is in SIGNALS.md): `area`, `from`, `to`, `title`, and
`corrections`, `notRead` and `counts` as you go. `decide`, `changed` and `check` are filled later.

## Find what changed

Nothing has been selected for you. In this order:

1. Compare the area's `paths`.
2. Compare every file a statement cites.
3. Find the other source files, schema, migrations and documents that differ and bear on the area's
   things: by their names; by what the area's code calls and what calls it; by shared rules that apply
   without naming the thing (validation, permissions, access checks, framework-wide settings). When a
   shared rule changed, try it against each event of the area in turn, with the inputs that event
   really takes: this is where a change breaks something it never mentions.
4. Compare what the sources in `docs/domain/sources.md` say.

## Rewrite

- **Behaviour the same**: leave the statement exactly as it is, but for `code.file` and `code.lines`,
  which follow the code to where it now is. A
  rename, a move or a refactoring is not a change in the domain. A change with no behaviour in it gives
  an empty **Domain diff**, and that is a correct result.
- **Behaviour changed**: rewrite `text`, and `status`, `document`, `code` and `note` with it, keeping
  the id. A note that the new text makes untrue is rewritten too.
- **Behaviour gone**: remove the statement.
- **Refused outright**: when an event can no longer happen at all, say so in one statement marked
  `suspect` if nothing shows it was meant, remove the moves it made, and rewrite every statement that
  describes it working. Rules that still stand behind the refusal but can no longer be reached are
  gathered into one statement that says so.
- **New behaviour**: new statements and moves, ids continuing the numbering.
- **Neighbours**: for each change, reread the statements beside it. A new exception often makes an
  untouched neighbour untrue.
- **Standing**: when a document now states what was code only, or stops stating it, change the status.
- **Corrections**: the update will show you things the file had wrong or lacked that were already so at
  FROM. Fix them, and list their ids as `corrections` in the change file (SIGNALS.md), so they are not
  read as changes. A new statement that is part old behaviour, part new, is a change. Old behaviour
  that the change did not touch but has left inconsistent with the new is a correction plus a
  `suspect` statement saying what no longer fits.
- **Ids**: a statement that moves to another event keeps its id. An id is never given a new meaning:
  remove the old statement and add a new one.
- **Scope**: a change elsewhere that alters what can happen to the area's things is a change to the area,
  even when none of the area's own code moved.
- Keep `moves` complete, keep `questions` true, set `commit` to TO. Edit so untouched statements stay
  byte for byte the same, code location apart. Line numbers belong in `code` only: a line number
  written into `text` or `note` goes stale and is not followed.
- An area that this update takes past a hundred statements is not split now: finish, and put the split
  to the person as a question.
- A new word goes into `GLOSSARY.md` as it is used. Rewrite `<area>.md` from the file.

## Then go round once more

Before handing over, make a second pass asking one question only: "what in the difference have I not
written down?" Go through the changed files again one by one and name, for each, the statement that
covers it or the reason it needs none. Large changes lose their small unrelated parts on the first pass.

Done when every changed file under steps 1 and 2, and every one found under step 3, is accounted for;
what you did not open goes in the change file as `notRead`, one line. Run `node <collate>/tools/lint.mjs` on the file
and `node <collate>/tools/diff.mjs` on the two files to see what you changed. Then: [CHECK.md](CHECK.md).

## What the change touched outside the area

Before you finish, run `node <collate>/tools/chain.mjs --from <from> --to <to>`. It lists
the changed files that no described area's `paths` cover, and the things in the index that no area
describes. Read the list: a file there that changes what a person could notice is a signal ("this
change also touched <thing>, which is not described"), and one that bears on this area's things, or on
a thing the index links to them, is yours to follow. It also checks that each change file starts where
the last one ended.

## A range or an open pull request

One merge at a time is the rule because a large difference hides its small parts. When the change is
a range, or a pull request of many commits:

- **Split where you can.** A range of merges is taken merge by merge, oldest first, each with its own
  change file. With more than about ten, group them by what they are about, a week at most to a group.
- **A pull request is one change** when it was written as one. Past about forty changed files that bear
  on the area, take it in parts along its own commits or along the area's things, updating the file
  after each part and checking once at the end. Tell the **Second reader** it is a range, so it works
  through the changed files in the same parts.
- **Group the signals more widely**, to the same limits, and set the change file's `closing` to say what
  was taken together: "a range of 14 merges" or "an open pull request of 72 commits".
- **An open pull request is not the product.** The file is then true of a branch. Keep it on that
  branch, set `"branch": "<name>"` in the area's file and the change file, and say in the closing line
  that it describes the branch as of `<to>`, not what is live. If the branch changes, update again
  from its new head.
