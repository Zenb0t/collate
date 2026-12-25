# The page to tap through

`page-template.html`, beside this file, is a single self-contained page: no network, no install. It
shows the signals, then on a tap the statements behind one, then the evidence behind a statement, with
a diagram of each thing's states where a tap on an arrow opens that move.

To make one:

1. Copy `page-template.html` to `docs/domain/changes/<to>-<area>.html`.
2. Replace the line `const DATA = null;` with `const DATA = <json>;` where the JSON is
   `{ "change": <the change file>, "before": <the area's file at FROM, or null for a first description>, "after": <the area's file at TO> }`.
   Escape `</` as `<\/` inside the JSON.
3. Open it in a browser and check that every signal with `ids` opens to at least one statement and each
   label on a diagram can be tapped. With no browser, run the page's script against a stub document and
   say the page was not seen.

The page computes added, changed and removed from `before` and `after` itself, so it cannot disagree
with the files. `before` is the file as it stood at FROM, uncorrected: the change file's `corrections`
tell the page which differences are corrections. It holds the repository's statements and file paths: treat it as you treat the code.
