// Limits dashboard for the berzerg sidebar: one recessed plate per provider, a 270° gauge per limit window.
// Data comes from usagebar (github.com/senna-lang/herdr-agent-usage), which this mod runs once a minute.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { alerts, cells } from "./limits.js";
import { exec, theme, window, checking, layout, notify, run } from "herdr";

// usagebar, wherever it is: $USAGEBAR_BIN, `usagebar` on PATH, or the herdr plugin checkout (its runner
// script finds the binary built next to it). Exit 127 means none was found.
const COLLECT = `for c in "$USAGEBAR_BIN" "$(command -v usagebar)" ~/.config/herdr/plugins/github/usagebar-*/bin/run-usagebar.sh; do
  [ -n "$c" ] && [ -x "$c" ] && exec "$c" collect --all --quotas-only
done
exit 127`;

export default class Limits extends View {
  init(_props, cx) {
    this.rows = null;
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(60000, (cx) => { if (window()?.visible !== false) this.refresh(cx); });
  }

  // On a failed run the last good dials stay; with nothing to show yet, the block says what went wrong.
  failed(cx, why) {
    this.error = why;
    if (this.rows === null) this.rows = [];
    cx.notify();
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      let r;
      try { r = await exec("sh", ["-c", COLLECT], { timeout: 60000 }); }
      catch (e) { return this.failed(cx, `usagebar did not run: ${e}`); }
      this.missing = r.code === 127;
      if (this.missing) return this.failed(cx, null);
      if (r.code !== 0) return this.failed(cx, `usagebar exited ${r.code}: ${(r.stderr || "").trim().split("\n")[0]}`);
      let raw;
      try { raw = JSON.parse(r.stdout); }
      catch (e) { return this.failed(cx, `usagebar output is not JSON: ${e.message}`); }
      this.error = null;
      this.rows = cells(raw, Date.now() / 1000);
      let fired = {};
      try { fired = JSON.parse(localStorage.getItem("limits.fired") ?? "{}"); } catch {}
      for (const n of alerts(raw, Date.now() / 1000, fired)) notify(n);
      try { localStorage.setItem("limits.fired", JSON.stringify(fired)); } catch {}
      cx.notify();
    });
  }

  // Gauge color by what is LEFT: under 20 blocked, under 70 working, under 100 done, 100 (untouched) idle.
  band(t, left) { return left < 20 ? t.blocked : left < 70 ? t.working : left < 100 ? t.done : t.idle; }

  // A 270° arc open at the bottom, ticks inside. One digit size for all values: 100 shows as "—",
  // like the dash of a window that has not started ("00" would read as zero).
  gauge(t, r) {
    return div().relative().size(28).flex_none()
      .child(svg("mods/berzerg-limits/gauge/track.svg").absolute().top(0).left(0).size(28).text_color(t.muted))
      .child(svg(`mods/berzerg-limits/gauge/arc-${r.left}.svg`).absolute().top(0).left(0).size(28).text_color(this.band(t, r.left)))
      .child(h_flex().absolute().top(0).left(0).w(28).h(28).items_center().justify_center().font_semibold()
        .text_size(9.5).text_color(t.foreground).child(r.left === 100 ? "—" : String(r.left)));
  }

  // Name in two lines (provider, then the plan or account dimmed); the left gauge is always the 5 h window,
  // the right one the week, each with its reset time under it.
  cell(t, c) {
    const [head, ...rest] = c.name.split("-");
    const second = c.plan ?? (rest.length ? rest.join("-") : null);
    const dial = r => v_flex().w(28).items_center()
      .child(this.gauge(t, r))
      .child(div().h(11).text_size(9.5).line_height("11px").whitespace_nowrap().text_color(t.muted).child(r.reset ?? "—"));
    return h_flex().min_w(0).h(41).pl(3).pr(2).gap(2).items_center()
      .child(v_flex().id(`lim-name-${c.name}`).flex_1().min_w(0).text_size(11.5).line_height("14px").tooltip(c.name)
        .child(div().truncate().text_color(t.foreground).child(head))
        .when(Boolean(second), el => el.child(div().truncate().text_color(t.muted).child(second))))
      .child(h_flex().flex_none()
        .when(Boolean(c.five), el => el.child(dial(c.five)))
        .when(Boolean(c.week), el => el.child(dial(c.week))));
  }

  // A recessed plate: dark edge on top, light lip below (GPUI has no inset shadows)
  plate(t, c, sk) {
    return div().rounded(9).bg(sk.hi).pb(1)
      .child(div().rounded(8).bg(sk.well).border_t(2).border_color(sk.shade).py(1).child(this.cell(t, c)));
  }

  // The block's height follows the number of rows (layout px at zoom 1)
  fit(px) {
    if (this.px === px || checking()) return;
    this.px = px;
    run("layout.resize", { id: "limits", px });
  }

  render() {
    const t = theme();
    // width of the column holding this block: the nearest ancestor of "limits" with a px size
    const holder = (n, up) => n?.id === "limits" ? up : (n?.children ?? []).map(c => holder(c, n?.size?.px ? n : up)).find(Boolean);
    const narrow = (holder(layout(), null)?.size?.px ?? 268) < 160;
    if (this.rows === null || !this.rows.length) {
      this.fit(narrow ? 28 : 48);
      return div().size_full().px(narrow ? 4 : 16).py(6).text_size(11).text_color(t.dim)
        .child(this.rows === null ? "…" : narrow ? "—" : this.missing
          ? "Install usagebar (senna-lang/herdr-agent-usage) to see limits"
          : this.error ?? "No limits from usagebar yet");
    }
    if (narrow) {
      // narrow sidebar: the worst remaining share per provider, in the gauge's color
      this.fit(12 + this.rows.length * 16);
      return v_flex().size_full().py(6).items_center().text_size(11).font_semibold()
        .children(this.rows.map((c, i) => {
          const worst = Math.min(...[c.five, c.week].filter(Boolean).map(r => r.left));
          return div().id(`lim-${i}`).h(16).text_color(this.band(t, worst)).tooltip(c.name).child(String(worst));
        }));
    }
    const lines = [];
    for (let i = 0; i < this.rows.length; i += 2) lines.push(this.rows.slice(i, i + 2));
    const bg = parseInt((t.chrome ?? "#000000").slice(1, 7), 16);
    const light = ((bg >> 16) * 299 + ((bg >> 8) & 255) * 587 + (bg & 255) * 114) / 1000 > 128;
    // wells share the terminal's background; edge and lip are not theme tokens, so they are set per lightness
    const sk = light ? { well: t.background, shade: "#7c6f64", hi: "#ffffff" }
      : { well: t.background, shade: "#000000aa", hi: "#ffffff17" };
    // height: top 4 + rows of 46 (1 lip + 2 edge + 2 padding + 41) + gaps of 4 + bottom 4
    this.fit(4 + lines.length * 46 + (lines.length - 1) * 4 + 4);
    // side margins (8) and the gap between columns (5) are fixed; the plates take the extra width
    return h_flex().id("root").size_full().px(8).pt(4).pb(4).overflow_hidden().items_start().gap(5)
      .children([0, 1].map(col => v_flex().id(`lim-col-${col}`).flex_1().min_w(0).gap(4)
        .children(lines.filter(p => p[col]).map(p => this.plate(t, p[col], sk)))));
  }
}
