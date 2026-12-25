# Describing an area for the first time

You are given an area and the commit to describe. You write `docs/domain/<area>.json` (STATEMENTS.md).

1. **Read the documents** in `docs/domain/sources.md` for this area and note what they say should
   happen. Where there are few, most statements will be code only: that is a finding, not a fault.
2. **Read the code**: every operation a person or the system can perform on the area's things, what
   each refuses and why, what each writes, every state and every move between states, what keeps the
   records right. Follow the code out of the area's folders as far as it decides what happens to the
   thing: who may act, what other parts do to it, shared checks and framework-wide settings that apply
   to it (input validation, permissions, access by origin).
3. **Write statements** in glossary words. A word you need and the glossary lacks goes to the person
   (SETUP.md, step 3) before you use it.
4. **Decide how each is known** (STATEMENTS.md). A disagreement between a document and the code gets
   both sides in `note`, without choosing a winner.
5. **Write `<area>.md`** from the file.

Done when every event in the area has its requirements, outcomes and moves, every state in the code is
in `states`, and every quotation and line range has been checked against its file (a short script that
looks each one up is the quick way; read at least the first and last line of each range). Prefer fifty sound
statements to a hundred thin ones.

Then have it checked ([CHECK.md](CHECK.md), "A first description"), and give the person the signals for
a first description ([SIGNALS.md](SIGNALS.md)): what the area does in five lines, the diagram, and the
disagreements.
