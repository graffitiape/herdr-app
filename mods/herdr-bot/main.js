import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, closeOverlay, home, knownAgents, layout, notify, openOverlay, props, run, setShared, shared, spaces, theme } from "herdr";

const providers = [
  { key: "codex", name: "Codex" },
  { key: "claude", name: "Claude Code" },
  { key: "copilot", name: "GitHub Copilot" },
];
const preference = "herdr-bot.provider";
const chrome = "mods/workspace-chrome";

function selectedProvider() {
  const selected = shared(preference);
  return providers.find(({ key }) => key === selected) ?? providers[0];
}

function tabTitle(provider) {
  return `Herdr Bot · ${provider.name}`;
}

function findSession(provider, allSpaces) {
  const title = tabTitle(provider);
  for (const space of allSpaces) {
    if (space.machine) continue;
    const tab = space.tabs.find(({ name }) => name === title);
    if (tab) return { space, tab };
  }
  return null;
}

function robotMark(t) {
  const ink = t.accent_foreground;
  return div().relative().size(28).rounded(8).flex_none().bg(t.accent)
    .child(div().absolute().left(7).top(10).w(14).h(11).rounded(4).border(1.5).border_color(ink))
    .child(div().absolute().left(13).top(6).w(2).h(4).rounded(1).bg(ink))
    .child(div().absolute().left(10).top(14).size(2).rounded(1).bg(ink))
    .child(div().absolute().left(16).top(14).size(2).rounded(1).bg(ink))
    .child(div().absolute().left(5).top(14).w(2).h(3).rounded(1).bg(ink))
    .child(div().absolute().left(21).top(14).w(2).h(3).rounded(1).bg(ink));
}

function showSettings() {
  openOverlay({ mod: "herdr-bot", kind: "dialog", width: 360, height: 243 });
}

export default class HerdrBot extends View {
  init(_props, cx) {
    if (checking() || !props()?.overlay) return;
    cx.spawn(async (cx) => {
      try {
        this.installed = new Set((await knownAgents({ on: null })).filter((agent) => agent.installed).map((agent) => agent.key));
      } catch {
        // The launcher will retry the availability check when the button is pressed.
      }
      cx.notify();
    });
  }

  open(provider, cx) {
    if (this.launching) return;
    const current = findSession(provider, spaces());
    if (current) {
      if (!current.space.active) run("space.select", { id: current.space.id });
      run("tab.select", { id: current.tab.id });
      return;
    }

    this.launching = provider;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const available = await knownAgents({ on: null });
        const agent = available.find(({ key }) => key === provider.key);
        if (!agent?.installed) {
          notify({
            title: `${provider.name} is unavailable`,
            body: "Install its CLI to use it with Herdr Bot.",
            level: "warning",
          });
          this.launching = null;
          cx.notify();
          return;
        }
        const local = spaces().filter(({ machine }) => !machine);
        const workspace = local.find(({ tabs }) => tabs.some(({ name }) => providers.some((choice) => name === tabTitle(choice))))
          ?? local.find(({ name }) => name === "Herdr Bot")
          ?? local.find(({ folder }) => folder === home());
        const folder = appHome();
        const title = tabTitle(provider);
        if (workspace) run("tab.new", { space: workspace.id, name: title, folder, argv: agent.run });
        else run("space.new", { name: "Herdr Bot", tab: title, machine: "", folder, argv: agent.run });
        cx.timer.after(3500, (cx) => {
          if (this.launching === provider) {
            this.launching = null;
            cx.notify();
          }
        });
      } catch {
        this.launching = null;
        notify({ title: "Couldn’t open Herdr Bot", body: "Herdr couldn’t check the local agent installation.", level: "error" });
        cx.notify();
      }
    });
  }

  settings(t, provider, overlay) {
    const folder = appHome();
    const userHome = home();
    const displayFolder = folder.startsWith(userHome + "/") ? "~" + folder.slice(userHome.length) : folder;

    return v_flex().size_full().p(15).gap(10).bg(t.popover).text_color(t.foreground)
      .child(h_flex().gap(9).items_center().flex_none()
        .child(robotMark(t))
        .child(div().flex_1().font_semibold().text_size(15).child("Herdr Bot settings"))
        .child(div().id("herdr-bot-close-settings").p(5).rounded(5).flex_none().cursor_pointer()
          .text_color(t.muted).hover((el) => el.bg(t.hover)).tooltip("Close settings")
          .on_click(() => closeOverlay(overlay))
          .child(svg(`${chrome}/x.svg`).size(15))))
      .child(v_flex().gap(5).flex_none().children(providers.map((choice) => {
        const selected = provider.key === choice.key;
        return h_flex().id(`herdr-bot-provider-${choice.key}`).h(34).px(9).gap(8).items_center().flex_none()
          .rounded(6).border(1).border_color(selected ? t.accent : t.border)
          .bg(selected ? t.selected : t.surface).cursor_pointer().hover((el) => el.bg(t.hover))
          .accessibility_label(choice.name)
          .on_click(() => {
            setShared(preference, choice.key);
            closeOverlay(overlay);
          })
          .child(div().size(15).flex_none().when(selected, (el) =>
            el.child(svg(`${chrome}/check.svg`).size(14).text_color(t.accent))))
          .child(div().flex_1().text_size(13).child(choice.name))
          .when(this.installed && !this.installed.has(choice.key), (el) =>
            el.child(div().text_size(10).text_color(t.dim).child("CLI needed")));
      })))
      .child(div().truncate().text_size(11).text_color(t.muted).tooltip(folder).id("herdr-bot-folder").child(displayFolder));
  }

  render() {
    const t = theme();
    const provider = selectedProvider();
    const overlay = props()?.overlay;
    if (overlay) return this.settings(t, provider, overlay);

    const allSpaces = spaces();
    const session = findSession(provider, allSpaces);
    if (this.launching && findSession(this.launching, allSpaces)) this.launching = null;
    const active = session?.space.active && session.tab.active;
    const status = session?.tab.status;
    const sidebar = layout()?.children?.find(({ id }) => id === "sidebar");
    const compact = (sidebar?.size?.px ?? 268) < 160;

    return h_flex().size_full().px(compact ? 4 : 8).py(5).bg(t.chrome)
      .child(h_flex().size_full().gap(2).px(compact ? 0 : 4).items_center().rounded(8).border(1)
        .bg(active ? t.selected : t.surface).border_color(active ? t.accent : t.border)
        .child(h_flex().id("herdr-bot-open").h_full().flex_1().min_w(0).px(compact ? 0 : 4).gap(8)
          .items_center().when(compact, (el) => el.justify_center()).rounded(6)
          .cursor_pointer().hover((el) => el.bg(t.hover))
          .accessibility_label(`Open Herdr Bot using ${provider.name}`)
          .tooltip(`Herdr Bot · ${provider.name}${compact ? " · Right-click for settings" : ""}`)
          .on_click((_event, cx) => this.open(provider, cx))
          .on_mouse_down("right", (_event, cx) => {
            cx.stop_propagation();
            showSettings();
          })
          .child(robotMark(t))
          .when(!compact, (el) => el.child(v_flex().flex_1().min_w(0).gap(1)
            .child(div().truncate().font_semibold().text_size(13).text_color(t.foreground).child("Herdr Bot"))
            .child(div().truncate().text_size(11).text_color(t.muted).child(this.launching ? "Opening…" : provider.name))))
          .when(!compact && Boolean(status), (el) => el.child(div().size(6).flex_none().rounded(3).bg(t[status] ?? t.dim))))
        .when(!compact, (el) => el.child(div().id("herdr-bot-settings").p(6).flex_none().rounded(5)
          .text_color(t.muted).cursor_pointer().hover((hover) => hover.bg(t.hover).text_color(t.foreground))
          .tooltip("Herdr Bot settings").accessibility_label("Herdr Bot settings")
          .on_click(showSettings)
          .child(svg(`${chrome}/settings.svg`).size(15)))));
  }
}
