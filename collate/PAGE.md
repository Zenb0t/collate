# The page to tap through

`page-template.html`, beside this file, is a single self-contained page: no network, no install. It
shows the signals, then on a tap the statements behind one, then the evidence behind a statement, with
a diagram of each thing's states where a tap on an arrow opens that move.

To make one, from the repository's root:

```
node .claude/skills/collate/tools/build.mjs docs/domain/changes/<to>-<area>.json --before <the area's file at FROM> --after docs/domain/<area>.json
node .claude/skills/collate/tools/page-check.mjs docs/domain/changes/<to>-<area>.html
```

`build.mjs` writes `counts` into the change file and the `.md` and `.html` beside it, and stops if a
changed id is in no signal or in two. Leave `--before` out for a first description; for an update, get
the file at FROM with `git show <from>:docs/domain/<area>.json`. `page-check.mjs` opens the page at
phone and desktop width and taps every signal and diagram label; it needs Playwright, and where that is
missing, say the page was not seen.

The page computes added, changed and removed from `before` and `after` itself, so it cannot disagree
with the files. `before` is the file as it stood at FROM, uncorrected: the change file's `corrections`
tell the page which differences are corrections. A thing with more than twelve arrows is drawn as the arrows the change touched plus one path from
creation; every other move is a button under the picture, grouped by verb, so nothing is hidden.

The page is dark when the system is, and a viewer can force either with `data-theme="dark"` or `"light"` on
the root element. It holds the repository's statements and file paths: treat it as you treat the code.
