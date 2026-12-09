# berzerg

A restrained skeuomorphic sidebar for Herdr. Everything that holds something is a recessed well in the
terminal's own color; agents show as small panel lamps; provider limits sit at the bottom as a row of
270° dials. Gruvbox colors, light and dark.

![berzerg](preview.png)

Dark: [preview-dark.png](preview-dark.png).

## What you see

Left to right: the sidebar (268 px), then the panes with 4 px around them and between them.

**Sidebar, top to bottom**
- A 30 px strip for the window buttons (`traffic_lights` at 12, 10).
- **Machine switcher** (35 px block): a full-width well with a monitor (or server) icon, "This computer"
  (or the machine's name) and a chevron. A red dot appears when an agent on another machine needs you.
  Click opens the machine menu.
- **Spaces** (the rest of the column): one card per space. The space's name is a small heading
  (10.5 px, the theme's `dim`; the open space in `accent`). Under it, its agents and plain terminals in one
  list, oldest first, so rows never jump. Each row: a 22 px status slot, the program icon, the name
  (up to two lines; idle agents in `muted`). No colored space labels.
- **Limits** (height follows its rows): one recessed plate per provider in two equal columns,
  8 px side margins, 5 px between columns, 4 px between rows; the plates take any extra width.
  A plate holds the provider in two lines (name, then the plan dimmed: `team`, `plus`, `starter`, or
  the account suffix of a multi-account label) and up to two dials: the 5 h window on the left, the
  week on the right, each with its reset time under it (`39m`, `5h`, `21h`, `4d`).

**Dials**: a 28 px 270° arc open at the bottom with ticks inside; the number in the middle is what is
left, 9.5 px semibold, `—` for an untouched window (never `100` or `00`, so every dial has one digit
size).
Arc color by what is left: under 20 `blocked`, under 70 `working`, under 100 `done`, untouched `idle`.

**Wells** (machine switcher, limit plates, selected row) share one recipe: background = the terminal's
background (`theme().background`), a 2 px dark edge on top (`#7c6f64` light, `#000000aa` dark) and a
1 px light lip below (`#ffffff` light, `#ffffff17` dark). The sidebar itself (`chrome`) is lighter than
the wells and the terminals in both themes, so everything that holds content sits lower.

**Panes**: corners 9 px, border `#00000040`, focus border `#00000070`, unfocused veil 0.37. The 32 px
header (berzerg-pane) shows the program icon flush with the first terminal column, the pane or program
name (the focused pane's in `accent`), then the folder and git branch dimmed; a 2 px dark edge along its
top makes the pane read as set into the window. A blocked agent adds a "Needs you" badge, a finished one
a small dot. No buttons appear on hover.

**Themes**: `berzerg-light` (gruvbox light with the terminal at `#ebdeb6`, one step below the sidebar
`#fbf1c7`; `dim` and ANSI 8 darkened to `#7c6f64` so they pass the minimum contrast of 3) and
`berzerg-dark` (gruvbox dark). Fonts are not part of the layout; the preview uses Maple Mono at zoom 140%.

## How it behaves

- **Lamps** (13 px PNG in the status slot, one set per theme lightness, made by
  `mods/berzerg-side/lamp/gen.py`): a matte lens set flush in a drilled hole, no bezel or gloss.
  - `idle`: unlit, the lens in the well color, shaded by the hole's lip.
  - `done`: lit, exactly the theme's `done`.
  - `working`: lit in `working`, a short glint arc (`glint.svg`) circles the lens (`.spin(1600)`, drawn
    over the cached view, so it costs no re-render).
  - `blocked`: lit red (`blocked`) and flickering in an uneven pattern, driven by a 220 ms timer that
    only runs while some agent is blocked.
- **Rows**: click focuses the pane. Hover draws a translucent well without the edge. The selected row is
  a full well. Every row carries the edge and lip (transparent when not selected), so selecting never
  moves anything.
- **Machine switcher**: click opens the machine list (add, connect, switch).
- **Limits**: refreshed once a minute while the window is visible; if usagebar fails, the last dials stay
  (with nothing shown yet, the block shows the error). Crossing 50, 20, 10 or 5 % left in a
  window posts one notification per threshold. In a folded (narrow) sidebar the block shows only the
  worst number per provider, in the dial color.
- **Notifications** (berzerg-toast): as Herdr's toast, and also sent to macOS Notification Center when
  the Herdr window is not active.
- The sidebar folds with the usual sidebar key (`layout.toggle:sidebar`).

## Built from

Clone of the shipped `main` layout (0.1.20). Root row: `sidebar` column and `work` column.
- `sidebar`: `sidebar-top` (berzerg-side, `part: "top"`, 30 px), `sidebar-machine` (berzerg-side,
  `part: "foot"`, 35 px), `sidebar-lists` column with `spaces` (berzerg-side, `part: "spaces"`,
  weight 1) and a hidden `agents` block, then `limits` (berzerg-limits; the id `limits` matters: the mod
  resizes that block with `layout.resize`).
- `work`: 4 px rows above and below, the shipped `sheet-tabs` block hidden, `sheet` row with the `main`
  tab block (pane header mod `berzerg-pane`, height 32, gap 4, corners 9), the shipped `files` /
  `changes` panel, and a 4 px right margin.
- `toast`: `berzerg-toast`.

Mods:
- `berzerg-side`: clone of the shipped `sheet-side` (sidebar parts by the `part` prop). Lamps,
  wells, space cards with agents and plain terminals, the machine switcher.
- `berzerg-pane`: clone of `sheet-pane` (pane header).
- `berzerg-toast`: clone of `toast`.
- `berzerg-limits`: new. `limits.js` holds the pure helpers (`node limits.check.mjs` checks them).

## What it touches outside its folder

- `berzerg-limits` runs **usagebar** (github.com/senna-lang/herdr-agent-usage, MIT, not included) once
  a minute: `$USAGEBAR_BIN`, `usagebar` on `PATH`, or the herdr plugin checkout
  `~/.config/herdr/plugins/github/usagebar-*/bin/run-usagebar.sh`. Without it the block says how to get it.
  Claude limits reach usagebar through its Claude Code status line bridge; see its README.
- `berzerg-side` runs `git` (worktree info for spaces) and `hc` (machines, pins), like `sheet-side`.
- `berzerg-toast` runs `osascript` to post macOS notifications.

## Notes

- Built and checked on Herdr 0.1.20 in a fresh `HERDR_APP_HOME`.
- Known: right after the system switches between light and dark, the lamps can take 10–15 s to appear
  (the other lightness's PNGs load late); the cause is not found yet.
- Always full screen? Hide `sidebar-top` (`"hidden": true`) and set `traffic_lights` to `[12, 4]`:
  the machine switcher then lines up with the top of the panes.
