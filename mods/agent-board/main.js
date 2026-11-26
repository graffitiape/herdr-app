import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, layout, run, setAgentOrder, settings, spaces, theme } from "herdr";

const columns = [
  { id: "blocked", title: "Needs you", icon: "attention", empty: "Nothing needs your attention" },
  { id: "working", title: "Working", icon: "clock", empty: "No agents working" },
  { id: "done", title: "Done", icon: "circle-check", empty: "No finished or idle agents" },
];

const workspaceIcons = "mods/workspace-chrome";
const terminalBlock = "agent-board-terminal";
const columnGap = 10;
const placementsKey = "manual-placements";

function reportedLane(agent) {
  // Herdr changes done to idle after viewing. Both belong in Done.
  return agent.status === "idle" ? "done" : agent.status;
}

function dropLane(event, zoom) {
  const { local_position: point, bounds } = event;
  if (!point || !bounds || point.x < 0 || point.x >= bounds.width || point.y < 0 || point.y >= bounds.height) return null;
  const gap = columnGap * zoom;
  const width = (bounds.width - gap * (columns.length - 1)) / columns.length;
  const offset = width + gap;
  const index = Math.floor(point.x / offset);
  return point.x - index * offset < width ? columns[index]?.id ?? null : null;
}

function cardTitle(agent, tab) {
  const title = agent.title?.replace(/^(?:(?:\[ [!.] \]|[✦✻✽✳•●✋⏳\u2800-\u28ff])\uFE0F?\s*(?:[-–]\s*)?)+/u, "").trim();
  const liveTitle = title && !/^(?:[~/]|[A-Za-z]:\\)/.test(title) && title !== agent.address;
  const namedTab = tab?.named && tab.name !== agent.program.name ? tab.name : null;
  return agent.pane_name || namedTab || (liveTitle ? title : agent.program.name);
}

function programTile(program, t) {
  const icon = program.icon;
  return h_flex().size(32).rounded(8).flex_none().items_center().justify_center()
    .bg(program.tile || t.raised)
    .child(!icon
      ? svg(`${workspaceIcons}/terminal.svg`).size(16).text_color(t.muted)
      : program.tint
        ? svg(icon).size(17).text_color(program.color || t.foreground)
        : image(icon).w(17).h(17));
}

function card(board, agent, tab, machine, terminalOpen, t, preview) {
  const title = cardTitle(agent, tab);
  const location = [agent.space_name, machine].filter(Boolean).join(" · ");
  const detail = [location, title !== agent.program.name && agent.program.name].filter(Boolean).join(" · ");
  const selected = terminalOpen && agent.focused;
  const dragging = board.drag?.active && board.drag.pane === agent.pane;
  const manual = board.placements.has(agent.pane);

  const frame = h_flex().min_w(0).min_h(65).flex_none()
    .gap(9).px(10).py(9).items_center().rounded(9).border(1)
    .bg(selected && !preview ? t.selected : t.raised).border_color(selected || preview ? t.accent : t.border);

  if (preview) {
    frame.id("agent-card-drag-preview").absolute().left(preview.x).top(preview.y)
      .w(preview.width).h(preview.height).shadow_lg().cursor_grabbing();
  } else {
    frame.id(`agent-card-${agent.address}`).w_full().cursor_grab()
      .when(!board.drag?.active, (el) => el.hover((hover) => hover.border_color(t.accent))
        .tooltip([title, detail].filter(Boolean).join(" · ")))
      .when(dragging, (el) => el.opacity(0.22).cursor_grabbing())
      .accessibility_label(`Open ${title}${detail ? `, ${detail}` : ""}`)
      .on_mouse_down("left", (event) => board.startDrag(agent, tab, machine, event))
      .on_click(() => {
        if (board.drag?.active || board.draggedPane === agent.pane) return;
        if (!terminalOpen) run("layout.show", { id: terminalBlock });
        run("pane.focus", { pane: agent.pane });
      });
  }

  return frame
    .child(programTile(agent.program, t))
    .child(v_flex().min_w(0).flex_1().gap(3)
      .child(div().truncate().text_size(13).font_semibold().text_color(t.foreground).child(title))
      .when(Boolean(detail), (el) => el.child(div().truncate().text_size(11).text_color(t.muted).child(detail))))
    .when(agent.pinned, (el) => el.child(svg(`${workspaceIcons}/pin.svg`).size(12).flex_none().text_color(t.muted)))
    .when(agent.status === "idle" && !manual, (el) => el.child(div().text_size(10).flex_none().text_color(t.muted).child("Idle")))
    .when(manual, (el) => el.child(div().flex_none().px(5).py(3).rounded(4)
      .bg(t.surface).text_size(10).text_color(t.foreground)
      .when(!preview, (badge) => badge.id(`restore-status-${agent.pane}`).cursor_pointer()
        .hover((button) => button.bg(t.selected))
        .tooltip(`Use live status (${columns.find((spec) => spec.id === reportedLane(agent))?.title})`)
        .accessibility_label(`Use live status for ${title}`)
        .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
        .on_click((_event, cx) => {
          cx.stop_propagation();
          board.setPlacement(agent.pane, null, cx);
        }))
      .child("Manual ↶")));
}

function column(spec, cards, dropTarget, t) {
  const color = t[spec.id];
  const icon = spec.icon === "attention"
    ? div().size(16).rounded(8).flex_none().flex().items_center().justify_center()
      .border(1).border_color(color).text_color(color).font_bold().text_size(10).child("!")
    : svg(`${workspaceIcons}/${spec.icon}.svg`).size(16).flex_none().text_color(color);

  return v_flex().flex_1().min_w(0).min_h(0).rounded(12).border(1).bg(t.surface).border_color(t.border)
    .when(dropTarget, (el) => el.border_color(t.accent).cursor_grabbing())
    .child(h_flex().h(48).px(12).gap(8).flex_none().items_center().border_b(1).border_color(t.border)
      .when(dropTarget, (el) => el.bg(t.selected).border_color(t.accent))
      .child(icon)
      .child(div().flex_1().min_w(0).truncate().text_size(14).font_semibold().text_color(t.foreground).child(spec.title))
      .child(div().flex_none().min_w(22).px(5).py(2).rounded(5).bg(t.raised).text_center()
        .text_size(11).font_semibold().text_color(color).child(String(cards.length))))
    .child(v_flex().id(`agent-column-${spec.id}`).min_h(0).flex_1().p(9).gap(8).overflow_y_scrollbar()
      .children(cards.length ? cards : [
        div().px(8).py(13).text_size(12).text_center().text_color(t.muted).child(spec.empty),
      ]));
}

export default class AgentBoard extends View {
  init() {
    try {
      this.placements = new Map(JSON.parse(localStorage.getItem(placementsKey) ?? "[]"));
    } catch {
      this.placements = new Map();
    }
    this.drag = null;
    this.draggedPane = null;
  }

  savePlacements() {
    localStorage.setItem(placementsKey, JSON.stringify([...this.placements]));
  }

  setPlacement(pane, placement, cx) {
    if (placement) this.placements.set(pane, placement);
    else this.placements.delete(pane);
    this.savePlacements();
    cx.notify();
  }

  startDrag(agent, tab, machine, event) {
    this.draggedPane = null;
    const { local_position: grab, bounds, position: origin } = event;
    if (!grab || !bounds) return;
    this.drag = { pane: agent.pane, agent, tab, machine, origin, grab, bounds, active: false };
  }

  moveDrag(event, zoom, cx) {
    const drag = this.drag;
    if (!drag) return;
    if (event.pressed_button !== "left") {
      this.drag = null;
      if (drag.active) cx.notify();
      return;
    }
    const distance = Math.hypot(event.position.x - drag.origin.x, event.position.y - drag.origin.y);
    if (!drag.active && distance < 5 * zoom) return;

    const pointer = event.local_position;
    if (!pointer) return;
    drag.active = true;
    drag.over = dropLane(event, zoom);
    // Mouse positions are in window pixels. The card styles use unscaled pixels.
    drag.preview = {
      x: (pointer.x - drag.grab.x) / zoom,
      y: (pointer.y - drag.grab.y) / zoom,
      width: drag.bounds.width / zoom,
      height: drag.bounds.height / zoom,
    };
    this.draggedPane = drag.pane;
    cx.notify();
  }

  endDrag(event, zoom, cx) {
    const drag = this.drag;
    this.drag = null;
    if (!drag?.active) return;

    const destination = dropLane(event, zoom);
    const agent = destination && agents().find((entry) => entry.pane === drag.pane);
    if (!agent) {
      cx.notify();
      return;
    }
    const from = reportedLane(agent);
    this.setPlacement(drag.pane, from === destination ? null : { from, to: destination }, cx);
  }

  render() {
    const t = theme();
    const zoom = settings().zoom ?? 1;
    const drag = this.drag;
    const terminalOpen = layout()?.children?.some((node) => node.id === terminalBlock && !node.hidden);
    const allSpaces = spaces();
    const machines = new Map(allSpaces.map((space) => [space.id, space.machine]));
    const tabs = new Map(allSpaces.flatMap((space) => space.tabs.map((tab) => [tab.id, tab])));
    const lanes = { blocked: [], working: [], done: [] };
    let placementsChanged = false;
    for (const agent of agents()) {
      const liveStatus = reportedLane(agent);
      const placement = this.placements.get(agent.pane);
      if (placement && placement.from === liveStatus && Object.hasOwn(lanes, placement.to)) {
        lanes[placement.to].push(agent);
      } else {
        if (this.placements.delete(agent.pane)) placementsChanged = true;
        lanes[liveStatus].push(agent);
      }
    }
    if (placementsChanged) this.savePlacements();
    for (const lane of Object.values(lanes)) {
      lane.sort((a, b) => Number(b.pinned) - Number(a.pinned)
        || Number(a.status === "idle") - Number(b.status === "idle") || b.seq - a.seq);
    }
    setAgentOrder(columns.flatMap(({ id }) => lanes[id].map((agent) => agent.address)));

    return v_flex().size_full().min_h(0).px(16).pb(12).bg(t.canvas)
      .child(h_flex().h(55).gap(10).items_center().flex_none()
        .child(div().flex_1().min_w(0).truncate().text_size(22).font_semibold().text_color(t.foreground).child("Agent Board"))
        .child(h_flex().id("agent-board-open-workspace").flex_none().h(28).px(8).gap(6).items_center()
          .rounded(7).border(1).border_color(t.border).bg(t.surface)
          .text_size(12).text_color(t.foreground).cursor_pointer().hover((el) => el.bg(t.raised))
          .tooltip("Switch to the Herdr workspace (⌘⇧K)")
          .on_click(() => run("layout.switch", { name: "herdr-workspace" }))
          .child(svg(`${workspaceIcons}/panel-left.svg`).size(13).text_color(t.muted))
          .child("Workspace"))
        .child(h_flex().id("agent-board-toggle-terminal").flex_none().h(28).px(8).gap(6).items_center()
          .rounded(7).border(1).border_color(t.border).bg(terminalOpen ? t.selected : t.surface)
          .text_size(12).text_color(t.foreground).cursor_pointer().hover((el) => el.bg(t.raised))
          .on_click(() => run("layout.toggle", { id: terminalBlock }))
          .child(svg(`${workspaceIcons}/terminal.svg`).size(13).text_color(t.muted))
          .child(terminalOpen ? "Hide terminal" : "Show terminal")))
      .child(h_flex().id("agent-board-columns").relative().min_h(0).flex_1().gap(columnGap).items_stretch()
        .on_window_mouse_move((event, cx) => this.moveDrag(event, zoom, cx))
        .on_window_mouse_up("left", (event, cx) => this.endDrag(event, zoom, cx))
        .children(columns.map((spec) => column(
          spec,
          lanes[spec.id].map((agent) => card(this, agent, tabs.get(agent.tab), machines.get(agent.space), terminalOpen, t)),
          drag?.active && drag.over === spec.id,
          t,
        )))
        .when(drag?.active, (el) => el.child(card(this, drag.agent, drag.tab, drag.machine, terminalOpen, t, drag.preview))));
  }
}
