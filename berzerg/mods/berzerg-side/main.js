import { View, div, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { agents, checking, keys, layout, openOverlay, props, run, settings, spaces, theme, updates, window } from "herdr";
import { AgentList, groupedBySpace, onMachine, skeuo } from "./agents.js";
import { SidebarMenu, icon } from "./menus.js";
import { SpaceList } from "./spaces.js";
import { SIDEBAR, DEFAULT_SIDEBAR_WIDTH, expanded, findNode, sidebarMode, rememberWidth, toggleSidebar } from "./sidebar.js";

export default class SheetSide extends View {
  init(_props, cx) {
    const options = props();
    if (options?.menu) { this.menu = new SidebarMenu(options, cx); return; }
    this.part = options?.part ?? "spaces";
    const persist = !checking();
    if (this.part === "spaces") {
      this.spaces = new SpaceList(cx, persist);
      this.agents = new AgentList(cx, persist); // berzerg: agents inside the space cards
      this.scroll = ScrollHandle.new();
    } else if (this.part === "agents") {
      this.agents = new AgentList(cx, persist);
    }
  }

  button(t, id, glyph, label, action) {
    return h_flex().id(id).size(26).flex_none().items_center().justify_center().rounded(7)
      .text_color(t.dim).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip(label)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(icon(glyph, 15));
  }

  top(t, narrow, mac, width) {
    const label = narrow ? "Expand sidebar" : sidebarMode() === "hide" ? "Hide sidebar" : "Fold sidebar";
    const toggle = this.button(t, "sheet-sidebar-toggle", "sidebar", label,
      toggleSidebar);
    const hasLights = mac && !window()?.fullscreen;
    if (narrow) {
      // The bottom expand button stays clear of the native title bar at any zoom.
      const rail = h_flex().size_full().justify_center();
      return hasLights && window()?.titlebar === "none" ? rail : rail.pt(11).items_center().child(toggle);
    }

    // The window buttons take this row's left side, so the search field sits under them.
    // pt(11): the row's middle meets the tab labels' (46 - 35/2), one line across the top.
    // berzerg: no search or toggle in the expanded sidebar; palette and collapse are on hotkeys (cmd-b)
    return div().size_full();
  }

  // "Agents 12": the window has no status row to count them. Grouped by space, no
  // "Needs you" group says how many need you, so the heading does.
  agentsTitle(t) {
    const list = agents().filter(a => onMachine(a));
    const needs = groupedBySpace() ? list.filter(a => a.status === "blocked").length : 0;
    return h_flex().gap(6).items_center().child("Agents")
      .when(list.length > 0, el => el.child(div().text_color(t.dim).opacity(0.8).child(String(list.length))))
      .when(needs > 0, el => el.child(div().text_color(t.blocked).child(`${needs} ${needs === 1 ? "needs" : "need"} you`)));
  }

  heading(t, title) {
    return h_flex().h(30).flex_none().px(8).items_center().justify_between()
      .text_size(11.5).font_medium().text_color(t.dim).child(title);
  }

  footer(t, narrow) {
    const machine = spaces().find(s => s.active)?.machine ?? null;
    const label = machine ?? "This computer";
    // berzerg: agents of other machines are hidden; their "Needs you" shows as a dot on the machines button
    const away = agents().some(a => a.status === "blocked" && !onMachine(a, machine));
    const openMachines = () => openOverlay({ mod: "berzerg-side", kind: "popup", width: 220, height: 320,
      props: { menu: "machines" } });
    // berzerg: no "+" or gear (space.new and settings are in the palette)
    if (narrow) return h_flex().size_full().items_center().justify_center()
      .child(this.button(t, "sheet-machines", machine ? "server" : "monitor", label, openMachines).w(22)
        .relative().when(away, el => el.child(div().absolute().top(3).right(3).size(6).rounded_full().bg(t.blocked))));

    // A hairline like the one over Agents: a long list ends here instead of running into the footer.
    return h_flex().size_full().px(8).pt(4).gap(4).items_start().justify_between() // berzerg: block is now above the list, recess flush with the top of the panes
      // berzerg: machine switcher is a recessed well, like dashboard gauges
      .child(div().flex_1().min_w(0).rounded(8).bg(skeuo(t).hi).pb(1).child(h_flex().id("sheet-machines").h(26).min_w(0).px(8).gap(9).items_center().rounded(7)
        .bg(skeuo(t).well).border_t(2).border_color(skeuo(t).shade)
        .text_size(12.5).text_color(t.muted).hover(s => s.text_color(t.foreground)).cursor_pointer().on_click(openMachines)
        .child(icon(machine ? "server" : "monitor", 15))
        .child(div().flex_1().min_w(0).truncate().child(label))
        .when(away, el => el.child(div().flex_none().size(6).rounded_full().bg(t.blocked)))
        .child(icon("chevron-down", 13))));
  }

  revealSpace() {
    if (this.spaces.activeAt >= 0) this.scroll.scroll_to_item(this.spaces.activeAt);
  }

  cancelSpaceDrag(cx) {
    if (this.spaces.pressed === null) return;
    this.spaces.pressed = this.spaces.over = null;
    cx.notify();
  }

  // berzerg: spaces block sized to its content. outer − scroller = header (search, title),
  // + row heights = how much the block needs. Agents (weight) takes the rest of the column.
  // ponytail: ceiling is the "max" of the spaces node in layouts/berzerg.json; beyond that the list scrolls
  fitSpaces() {
    return; // berzerg: space cards with agents fill the whole column (weight); the block is not fitted
    const { outer, scroller, content } = this.fit ?? {};
    if (!outer || !scroller || content === undefined) return;
    const want = Math.ceil(outer - scroller + content);
    // on_size_change — reports pixels with zoom applied, layout.resize is at zoom 1
    const zoom = Number(settings().zoom) || 1;
    if (Math.abs(want - outer) > 1) run("layout.resize", { id: "spaces", px: Math.ceil(want / zoom) });
  }

  measure(key) {
    return (size, cx) => {
      if (this.fit?.[key] === size.height) return;
      this.fit = { ...this.fit, [key]: size.height };
      this.fitSpaces();
      if (key === "scroller" && this.spaces.activeAt >= 0) { this.revealSpace(); cx.notify(); }
    };
  }

  measureRows(rows) {
    this.rowH = (this.rowH ?? []).slice(0, rows.length);
    const sum = () => {
      if (this.rowH.length < rows.length || this.rowH.includes(undefined)) return;
      this.fit = { ...this.fit, content: this.rowH.reduce((a, b) => a + b, 0) };
      this.fitSpaces();
    };
    sum(); // fewer rows now: recompute from the remaining ones
    return rows.map((row, i) => row.on_size_change(size => { this.rowH[i] = size.height; sum(); }));
  }

  spaceList(t, narrow, mac, width) {
    const allSpaces = spaces();
    const spaceRows = this.spaces.rows(t, narrow, allSpaces, narrow ? null : this.agents.rows(t, false, true));
    const active = allSpaces.find(s => s.active)?.id;
    if (active !== this.revealed || this.spaces.activeAt !== this.revealedAt || this.narrow !== narrow) {
      this.revealed = active;
      this.revealedAt = this.spaces.activeAt;
      this.narrow = narrow;
      this.revealSpace();
    }
    return v_flex().id("spaces-outer").size_full().min_h(0).text_size(11.5) // berzerg: same as the limits block
      .on_size_change(this.measure("outer"))
      .on_window_mouse_move((e, cx) => {
        if (e.pressed_button !== "left") this.cancelSpaceDrag(cx);
      })
      // berzerg: Spaces title exists only for the "+"; in the expanded sidebar the "+" is in the footer, the title only in the narrow one
      .when(narrow, el => el.child(this.heading(t, narrow ? "" : "Spaces").mt(1).mx(narrow ? 0 : 8)
        .when(narrow, el => el.justify_center().px(0))
        .child(this.button(t, "sheet-new-space", "plus", "New space", () => run("space.new")))))
      .child(v_flex().id("sheet-spaces").flex_1().min_h(0).px(narrow ? 0 : 8)
        .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .on_size_change(this.measure("scroller"))
        .on_mouse_up("left", (_e, cx) => this.cancelSpaceDrag(cx))
        // rows are direct children of the scroll (scroll_to_item relies on this), so each one is measured
        .children(this.measureRows(spaceRows)));
  }

  agentList(t, narrow) {
    const grouped = groupedBySpace();
    const sort = this.button(t, "sheet-agent-sort", grouped ? "layers" : "clock",
      `Sort agents: ${grouped ? "Grouped by space" : "Priority"}`,
      () => openOverlay({ mod: "agents", kind: "popup", width: 200, height: 140, props: { sortMenu: true } }));
    return v_flex().size_full().min_h(0).text_size(11.5) // berzerg: same as the limits block
      .when(!narrow, el => el.child(this.heading(t, this.agentsTitle(t)).mx(8).mt(6).child(sort)))
      .when(!narrow && !agents().some(a => onMachine(a)), el => el.child(div().px(16).text_size(12).line_height("18px").text_color(t.dim)
        .tooltip("Older versions and agents inside tmux may not report it.")
        .child("Agents show up here once they report their status.")))
      .child(v_flex().id("sheet-agents").flex_1().min_h(0).px(narrow ? 0 : 8)
        .overflow_y_scrollbar().mode("hover").children(this.agents.rows(t, narrow)))
      .when(narrow, el => el.child(h_flex().h(28).flex_none().items_center().justify_center()
        .child(div().id("sheet-agents-expand").text_color(t.dim).hover(s => s.text_color(t.foreground)).tooltip("Expand sidebar")
          .on_click(toggleSidebar).child("»"))));
  }

  render() {
    const t = theme();
    if (this.menu) return this.menu.render(t);
    const root = layout();
    const node = findNode(root, SIDEBAR.id);
    const width = node?.size?.px ?? DEFAULT_SIDEBAR_WIDTH;
    const narrow = !expanded(width);
    if (this.part === "top") rememberWidth(root, node);
    switch (this.part) {
      case "top": return this.top(t, narrow, window()?.platform === "macos", width);
      case "foot": return this.footer(t, narrow);
      case "agents": return this.agents ? this.agentList(t, narrow) : div().size_full();
      default: return this.spaces ? this.spaceList(t, narrow, window()?.platform === "macos", width) : div().size_full();
    }
  }
}
