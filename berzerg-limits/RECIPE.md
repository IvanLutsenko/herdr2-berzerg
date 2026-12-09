# berzerg-limits

Provider limits as a row of small dials: one recessed plate per provider, a 270° dial for the 5 h
window and one for the week, each with its reset time under it. Colors come from the theme. This is the
limits block of the `berzerg` layout on its own, for any sidebar.

![berzerg-limits](preview.png)

## What you see

Plates in two equal columns (8 px side margins, 5 px between columns, 4 px between rows); the plates
take any extra width. A plate holds the provider in two lines (11.5 px: the name, then the plan dimmed,
e.g. `plus`, `starter`, or the suffix of a multi-account label such as `claude-work` → `work`) and up to
two 28 px dials: the 5 h window on the left, the week on the right, the reset time under each
(`39m`, `5h`, `21h`, `4d`; hours rounded up).

A dial is an arc open at the bottom with ticks inside; the number in the middle is what is left
(9.5 px semibold), `—` when the window has not started. Arc color by what is left: under 20 `blocked`,
under 70 `working`, under 100 `done`, untouched `idle`.

A plate is a well: the terminal's background (`theme().background`), a 2 px dark edge on top
(`#7c6f64` on a light chrome, `#000000aa` on a dark one) and a 1 px light lip below.

In a narrow column (under 160 px: the width of the nearest column above the block that has a px size)
the block shows only the worst number per provider, in the dial color.

## How it behaves

- Refreshes once a minute while the window is visible.
- Posts one notification each time a window crosses 50, 20, 10 or 5 % left.
- Sizes its own block to its rows with `layout.resize`, so the block's id must be `limits`.
- If usagebar fails, the last dials stay; with nothing shown yet, the block shows the error.

## Adding it

Put `mods/berzerg-limits/` into your mods and add a block to your sidebar column:

```json
{ "id": "limits", "type": "block", "content": { "mod": "berzerg-limits" }, "size": { "px": 84 } }
```

## Built from

- `main.js`: the view (dials as two tinted SVG layers: `gauge/track.svg` with the ticks in `muted`,
  `gauge/arc-<0..100>.svg` in the band color).
- `limits.js`: pure helpers: windows sorted by length rather than slot, plan names shortened,
  thresholds for notifications. `node limits.check.mjs` checks them.

## What it touches outside its folder

It runs **usagebar** (github.com/senna-lang/herdr-agent-usage, MIT, not included) once a minute:
`$USAGEBAR_BIN`, `usagebar` on `PATH`, or the herdr plugin checkout
`~/.config/herdr/plugins/github/usagebar-*/bin/run-usagebar.sh`. Without it the block says how to get it.
Built and checked on Herdr 0.1.20.
