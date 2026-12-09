# herdr2-berzerg

A restrained skeuomorphic sidebar for [Herdr](https://herdr.dev): recessed wells, panel lamps for agent
status, provider limits as 270° dials. Gruvbox, light and dark.

![berzerg](berzerg/preview.png)

- [`berzerg/`](berzerg/RECIPE.md): the whole layout (sidebar, pane header, limits, themes).
- [`berzerg-limits/`](berzerg-limits/RECIPE.md): only the limits dials, for any sidebar.

To add one, give Herdr's agent this repo's link: it reads the `RECIPE.md`, copies the folder into
`~/.config/herdr-app` and switches to it. The limits need
[usagebar](https://github.com/senna-lang/herdr-agent-usage).

## Pairs well with

- [herdr2-move-menu](https://github.com/IvanLutsenko/herdr2-move-menu): a terminal menu that moves a
  terminal to a new space or into another space or tab. Add it with `"terminal_menu": "move-menu"`.

## Credits

- [Herdr](https://herdr.dev): `berzerg-side` and `berzerg-pane` start from the mods
  `sheet-side` and `sheet-pane` that ship with it (Apache-2.0), and the layout from its `main`.
- [gruvbox](https://github.com/morhetz/gruvbox) by Pavel Pertsev: the palette of both themes
  (`berzerg-light`, `berzerg-dark`).
- [usagebar / Agent Usage](https://github.com/senna-lang/herdr-agent-usage) by senna-lang: all the limit
  data the dials show comes from it.
- [Maple Mono](https://github.com/subframe7536/maple-font) by subframe7536: the font in the previews
  (not included; any monospace works).

## License

Apache-2.0, see `LICENSE` and `NOTICE`.
