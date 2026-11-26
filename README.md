# Herdr Desktop setup

Personal Herdr Desktop configuration with Herdr Bot, Agent Board, Catppuccin Macchiato and Latte, themed Terminals and Retro layouts, and macOS shortcuts. Press **⌘⇧K** to switch between Herdr Workspace and Agent Board.

In **Herdr Workspace**, **Changes** opens Lazygit in a new tab at the current Git repository’s root. Install Lazygit on the machine where the project runs.

## Herdr Bot

Select **Herdr Workspace** in **Settings → Look** to see Herdr Bot as a dedicated space above the project list. Clicking it returns to its last selected tab. On first use it opens an agent in the active Herdr configuration directory, normally `~/.config/herdr-app`.

Use the gear to open Codex, Claude Code, or GitHub Copilot. Codex is the default, and each provider keeps its own tab. Install the chosen provider’s CLI locally.

## Install on a new Mac

Install Herdr Desktop and keep it closed until the configuration is in place. The installer sets up Herdr Core. [Herdr Desktop download](https://herdr.dev/download/)

With GitHub access to this repository, clone it directly into Herdr’s configuration directory if that directory is absent or empty.

```sh
mkdir -p "$HOME/.config"
git clone https://github.com/graffitiape/herdr-app.git "$HOME/.config/herdr-app"
```

Open Herdr. To pull future updates when the checkout is clean, run:

```sh
git -C "$HOME/.config/herdr-app" pull --ff-only
```

## Import into an existing setup

Quit Herdr and back up your configuration first. Run these commands from a directory where you want to keep a separate checkout. The archive replaces matching settings, layouts, themes, and mods in Herdr’s configuration directory.

```sh
git clone https://github.com/graffitiape/herdr-app.git herdr-setup
git -C herdr-setup archive HEAD keys.json settings.json layouts mods themes |
  tar -x -C "$HOME/.config/herdr-app"
```

To access live sessions on the original machine, add it over SSH in **Settings → Machines**. To start agents locally, install their CLIs and sign in on the new machine. [Herdr’s remote machine guide](https://github.com/herdrdev/herdr-app/#work-on-another-machine)

## Credits

The workspace sidebar and tab bar, themed terminal bar, pane header, and Retro mod are modified copies of Herdr’s bundled components. The upstream Apache 2.0 license is in `licenses/herdr-app.txt`, and the bundled font licenses are in `mods/themed-retro/fonts/`. [Herdr Desktop source](https://github.com/herdrdev/herdr-app)
