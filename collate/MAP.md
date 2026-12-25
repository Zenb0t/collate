# The map of the whole domain

`docs/domain/map.html` is one self-contained page, no network, no install. Zoomed out it shows a block
per region with arrows where regions meet: solid is described, striped partly, dashed only named, so
what nobody has read yet is in plain view. Zoomed in it shows each thing's states, its events and its
words. A tap on anything opens its statements in the side panel, then the evidence.

Build it from the repository's root, and rebuild it whenever an area is described or updated:

```
node .claude/skills/collate/tools/map.mjs
node .claude/skills/collate/tools/page-check.mjs docs/domain/map.html
```

`map.mjs` reads `docs/domain/index.json`, every area file and `GLOSSARY.md`, and works out everything
itself: a region per area, links from the index's links, where each state sits, and which arrows to
draw. It needs nothing written by hand. `page-check.mjs` taps every region, thing, arrow, link and row
at phone and desktop width, and fails on a script error, a network request, a covered label, or a
panel that shows a value which failed to print.

## What you decide: `docs/domain/map.json`

Optional. It holds only what a person or the model decides; leave out any key to keep the automatic
one. Write it after the first build, to say what the build cannot know.

```json
{ "headline": "<the one sentence a person should take from the map>",
  "findings": [ { "text": "<worth a look: one line>", "why": "<one or two sentences>", "ids": ["orders:S1", "invoices:S2"] } ],
  "links":    [ { "from": "<region id>", "to": "<region id>", "text": "<two or three words>", "why": "<one sentence>", "ids": ["orders:S1"] } ],
  "wide":     ["<event id>"],
  "draw":     { "<Thing>": ["new>draft", "draft>sent"] },
  "places":   { "<Thing>": [560, 130, { "new": [24, 60], "draft": [150, 60] }] },
  "regions":  [ { "id": "sales", "name": "Orders", "area": "orders", "partial": "<what is described and what is not>" } ],
  "grid":     { "areas": "\"sales money\" \"people money\"", "columns": "960px 1200px" } }
```

- **`headline` and `findings`** are the reason to write this file. A finding is something no single
  area's file shows: two areas that state different outcomes for one event, a thing several areas meet at
  that none describes. Find them by reading the areas side by side at each link. Ids are
  `<area file name>:<statement id>`, and the build fails if one does not exist.
- **`links`** replace the automatic ones when you can say what passes and which statements cross.
  A region's id is its area's file name with only letters and digits; the build prints nothing else, so
  read them from the area file names (`unplaced` and `outside` are the two it adds).
- **`wide`** names catch-all events (a data load, an administrator's override, a script): their verb is
  left off arrow labels, where it would bury the ordinary one, and still shows on a tap.
- **`draw`** is the path worth drawing for a dense thing. Every other move becomes a button under the
  picture, grouped by event, so nothing is hidden. Without it, a thing with more than twelve arrows gets
  the path a walk from creation reaches first, and an arrow whose label would land on a state is listed
  below instead of drawn.
- **`places`** puts states by hand, `[width, height, { state: [x, y] }]`, when the automatic rows read
  badly. A thing placed by hand must place every state, `new` and `deleted` included.
- **`regions` and `grid`** rearrange the blocks. `partial` marks a region whose area is described only
  in part.

A thing two areas describe is drawn once, with both areas' moves, in the area that owns it fully
(`"owned": "partly"` in the other).

The page holds the repository's statements and file paths: treat it as you treat the code.
