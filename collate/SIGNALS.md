# Signals

What the person reads. It fits one screen. A signal is one sentence in glossary words that a product
owner can agree or disagree with, and it points at the statements behind it.

## The change file

`docs/domain/changes/<to>-<area>.json`:

```json
{
  "area": "Invoices and commission", "from": "a1b2c3d", "to": "e4f5a6b", "title": "#412 correct invoices, payments and commission",
  "decide":  [ { "text": "<the question only the person can answer>", "ids": ["S111"], "see": [], "why": "<one line>", "link": "<issue, if opened>" } ],
  "changed": [ { "text": "<what is different in the domain now>", "ids": ["S95", "M17", "M18"] } ],
  "corrections": ["S30"],
  "notRead": "<what the update did not open>",
  "counts":  { "added": 25, "reworded": 21, "removed": 0, "untouched": 88,
               "nowAgree": 1, "nowDisagree": 0, "nowDocumented": 2, "disagree": 9, "suspect": 2,
               "events": { "added": 2, "removed": 0 }, "things": { "added": 0, "removed": 0 }, "questions": { "added": 1, "removed": 1 } },
  "check":   { "changes": [], "statements": [], "removed": [], "stale": [], "moves": {}, "traced": [], "fixed": [], "reread": [] },
  "closing": "<optional: one line for the page's foot, such as '5 more open questions in invoices.md' or 'a range of 40 commits, not one merge'>"
}
```

`from` is `null` for a first description. `title` is the merge's title, or one line of your own where there is none. `check` is what the **Second
reader** wrote (CHECK.md), with `fixed` and `reread` added. `counts` is written by `tools/build.mjs`, never by hand, so it cannot disagree with the page. It counts
statements and moves together. **Reworded** means the `text` or the `status` changed, or a move's
states: a change to only the note, the quotation or the citation leaves a statement untouched.
`added`, `reworded` and `removed` leave out the `corrections`. `disagree` and `suspect` count every such
statement in the file at TO; `nowDisagree` those the change added to them, `nowAgree` those it took
away, `nowDocumented` those that were code only and that a document now states. `events`, `things` and
`questions` give what was added and removed of each.

## Writing signals

- **Group, do not list.** Several statements about one thing the person would name become one signal:
  twelve statements about voiding are "An Invoice recorded by mistake can now be voided". Three to seven
  `changed` signals for a change; more means the change should have been split. A range that cannot be
  split keeps to seven by grouping more widely, and its closing line says it is a range.
- **Lead with consequence.** "An overpayment no longer earns commission", not "the Paid basis now uses
  the running total".
- **Never say it twice.** Opening a signal must tell the person something its text did not. The signal says
  what changed for someone; the statements give the exact rule, its limits and its exceptions: "A Member
  stops owing the price of a lost Copy once it turns up" opens to "A found Copy closes its Loan as returned
  and takes back the Fine for its price, not the daily Fines". Where one statement is all there is and it
  already says what matters, leave `text` out of the `changed` signal: `{ "ids": ["S12"] }`. `build.mjs`
  fills in the statement's wording and the page shows it once, with its source.
- **A decision asks; `why` says what is at stake.** "Should finding a lost Copy make a Hold ready?", with
  the two sides that disagree in `why`. Do not put the answer's evidence in the question.
- **`decide` is for the person only**: a document and the code disagree and someone must say which is
  right; a behaviour looks unintended; a term is unsettled. A thing you can settle by reading goes in
  `changed`.
- **Four decisions at most, seven for a range or a large pull request, and only ones this change raised
  or touched**, the most consequential first.
  The rest stay in the area's `questions`, and the page says "n more open questions" with a link to
  `<area>.md`. All the unsettled terms together are one decision, with no `ids`.
- Every statement and move the change added, reworded or removed belongs to exactly one signal's `ids`,
  in `decide` or in `changed`, not both. `corrections` belong to none. Statements written while fixing
  count as added or reworded by the change. A decision that rests on a correction names it in
  `"see": ["S30"]`: the page opens those too, and they still count as corrections.
- An empty **Domain diff** is one line: "No change to what <area> does."

## The page to read: `changes/<to>-<area>.md`

Layer 1 is visible. Layers 2 and 3 are folded inside `<details>`, so the page opens as one screen.

````md
# Invoices and commission: #412

**Needs a decision (1)**
- Reversing a Payment on a cancelled Invoice makes commission come back. → #431

**What changed (5)**
- An Invoice recorded by mistake can now be voided, from any state.
- ...

Documents and code: 1 now agree · 9 still disagree · 2 look unintended. Second reader found 4 changes
the update had missed or half-stated, written since; 6 fixed after the check, re-read: 1 narrowed again.
3 corrections to the description. Read from code, not run.

```mermaid
stateDiagram-v2
    ...
```

<details><summary>An Invoice recorded by mistake can now be voided (6)</summary>

- **New** S95 · agreed: Any Invoice not already voided can be voided, a cancelled one included.
  <details><summary>evidence</summary>`invoice.rules.ts:213-226` · docs/decisions.md, "Correcting Invoices"</details>

</details>
````

The closing line always carries what the **Second reader** found missing, never a share "stated": a
reader's count measures the update against what that reader noticed, and a weak reader makes a poor
update look complete. It carries "read from code, not run" unless something was reproduced. Decisions are folded the same way as changes. A move is shown as "Invoice:
invoiced → voided"; a removed statement by its old text.

## The diagram

One `stateDiagram-v2` per thing whose moves changed; for a first description, one per thing with states.

- States spelled as the code spells them.
- Each arrow is labelled with its event's verb: `invoiced --> voided: voided`. A move this change added
  adds "(added)", one it removed "(removed)": `invoiced --> voided: voided (added)`.
- More than twelve states or thirty moves: draw only the states a changed move touches, and say so under
  the diagram.
- A thing with no states gets no diagram.

## Documents against code

On request, or as the signals of a first description. From the area's file, the statements marked
`contradicted`, `stated` (document only) and the `questions`, grouped the same way into at most seven
signals, each one sentence saying what the document expects and what the code does, with the choice the
person has. Code-only statements are counted, not listed: "31 behaviours no document describes".
