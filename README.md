<div align="center">

# 🛩️ Cockpit

**Everything you go looking for in Claude Code, in one slim band above the prompt.**

Usage limits, context, cost, what Claude just changed, risky commands, and help writing
a better prompt before you send it.

[![Version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FKfir56%2Fcockpit%2Fmain%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=blue)](CHANGELOG.md)
[![Checks](https://github.com/Kfir56/cockpit/actions/workflows/checks.yml/badge.svg)](https://github.com/Kfir56/cockpit/actions/workflows/checks.yml)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-2.1.352%2B-d97757)](https://docs.anthropic.com/en/docs/claude-code)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
![Runs locally](https://img.shields.io/badge/data-stays%20on%20your%20computer-lightgrey)

[Install](#-install) · [Features](#-features) · [Chips](#-every-chip-in-one-sentence) · [Commands](#-commands) · [Settings](#-settings) · [FAQ](#-band-not-showing)

![The band in a terminal: context at 38%, the 5-hour limit at 64% in orange with its reset time, the weekly limit, the cache, git and the model](docs/screenshots/band.png)

*In a terminal*

![The band in the Claude desktop app with the model picker open: models and thinking levels, and below them context, the 5-hour and weekly limits, the model and git](docs/screenshots/app-band.png)

*In the Claude desktop app, with the model picker open*

</div>

## ✨ Why cockpit

The band answers three questions without you going to look:

| | Question | What the band shows |
| --- | --- | --- |
| 📊 | **Will I run out?** | Context, your 5-hour and weekly limits, the cache and the cost. |
| 🛡️ | **What did Claude just do, and is it safe?** | Files changed, risky commands, working agents, git and the timer. |
| 💡 | **Is my prompt good?** | Skill suggestions, tips for vague prompts, the right model, and a warning before a big job. |

Works in the **Claude desktop app**, the **terminal** and **VS Code**. Everything runs on your
computer. It uses a model only when you click **Improve prompt** or **Compact**, or turn on
automatic compacting.

## 🚀 Install

Install once and the band shows in every Claude Code session on your computer.

**At the prompt of a terminal session:**

```
/plugin install cockpit --marketplace Kfir56/cockpit
```

**From a shell:**

```
claude plugin install cockpit --marketplace Kfir56/cockpit --scope user
```

**In the desktop app**, if `/plugin` does not run there: use the shell command above, or click **+**
next to the prompt box, open **Plugins**, add the marketplace `Kfir56/cockpit`, and install cockpit
from it. Then start a new session.

**You need** Claude Code 2.1.352 or later. Git is optional (for the Git chip and line counts), and so
is [Node.js](https://nodejs.org) (for the Modes chip and for finding skills your setup already loads).

> [!TIP]
> Keep the default `--scope user`, which turns cockpit on in every folder. `--scope project` or
> `--scope local` turn it on in one folder only.

The first time it runs, a welcome card lets you try three looks: **Minimal**, **Balanced** and
**Everything**. Each click changes the band at once. **Ask me before risky commands** makes Claude
wait for your OK before it deletes a folder, force-pushes and similar. Press **Done** when you like
it. You can change anything afterwards.

**To update:** click the **↑ update** chip, then **Update now**, and restart Claude Code. Or run
`claude plugin update cockpit@cockpit` yourself. To get updates by
themselves, type `/plugin`, open **Marketplaces**, pick cockpit and turn on auto-update.

## 🧭 Features

**It helps before you send.** Type a prompt, and cockpit shows a skill that fits, a tip, a
sentence you can add with one click, and the model and thinking level that suit the job:

![In a terminal, the draft "debug why the cart total is wrong" gets two fitting skills and Improve prompt, on one line above the band](docs/screenshots/typing-help.png)

**+3 more** opens the rest:

![The same draft with the help open: skills, a thinking level, a tip and a sentence to add](docs/screenshots/typing-help-open.png)

**It warns when Claude does something risky.** Here Claude just threw away uncommitted changes:

![The band in a terminal with a red "discards changes" warning](docs/screenshots/terminal-risk.png)

<table>
<tr>
<td width="50%" valign="top">

### 📊 Meters at a glance
Context and your 5h and weekly limits as coloured meters: when each resets, whether you are
ahead of an even pace, and when one will run out. A **Compact** button shows from 80% context.

</td>
<td width="50%" valign="top">

### 🛡️ Risk warnings
A red chip when Claude force-pushes, throws away uncommitted changes, deletes folders or cloud
resources, deploys, publishes to npm, drops data, runs a script straight from the web, uses
`chmod 777`, skips commit checks or edits `.env`. Turn on **Ask me before these run** and Claude waits for your OK first.
While permissions are bypassed, the band offers this in one click.

</td>
</tr>
<tr>
<td valign="top">

### What Claude is doing
After Claude edits files: `Changed 3 files +120 −30`. Click it to see them and ask for a review or tests.
While helper agents work, `2 agents` opens the list of their tasks. A progress bar follows Claude's own task list.

</td>
<td valign="top">

### 💡 Help while you type
Skills and connectors that fit your prompt, tips when it is too vague, and the model and
thinking level that fit, with one click to switch, and a button that improves your prompt for them.

</td>
</tr>
<tr>
<td valign="top">

### 🎨 Presets, styles and themes
Minimal, Balanced or Everything, eight styles for the band (Flight path, Quiet, Dashboard, Instruments…), and five colour themes (Claude, Ocean, Teal, Grape, Mono)
that follow light and dark mode.

</td>
<td valign="top">

### 🗂️ Panes
Settings, insights, skills browser, saved prompts, session recap, last-turn changes, agents and updates,
each one `/band` command away.

</td>
</tr>
</table>

### Insights: where your usage goes

`/band insights`, or **Insights** in the details card, shows your last 7 days by day, project and
model, how much of it helper agents used, and the change from the week before. It also tells how much of the weekly limit you will have
used by its reset at your current pace. **Copy as text** turns it into a short report. It is counted
on your computer from the day you install cockpit (projects and models from version 0.30.0,
helper agents from 0.34.0), it sees only sessions cockpit ran in, and what helper agents cost also
counts under the session's own model.

![Insights: spending and hours of the last 7 days by day, project and model, with made-up numbers](docs/screenshots/insights.png)

### The details card

Click **▸** on the band for context history, limits, cache, session time and cost rate, today
and the last 7 days, streak and records. Your skills come right after the limits: the ones in
use and the pinned ones, each with a line on what it does. Connectors start with the ones used
in this session, and **Show all** opens the full list. In a
terminal it opens as a pane beside the chat, where all of it fits.

![The details pane in a terminal: room left in the context and limits, this session, today and the streak](docs/screenshots/details.png)

## 💬 Three things to try

1. **Get help with a prompt.** Type `debug why the cart total is wrong` and wait a second. Skills that fit, a tip and
   **Improve prompt** show above the band.
2. **See where your usage went.** Type `/band insights`.
3. **Get asked before something risky.** Type `/band settings risk`, turn on **Ask me before these run**, then ask
   Claude to `delete the build folder with rm -rf`. Claude Code asks you first.

## 🔎 Every chip, in one sentence

On the band, room-left chips sit on the left, then safety chips, then the rest. A chip with
nothing to say stays hidden. Chips that do not fit go to a second row, or behind `+N more`.
Every chip can be turned off with `/band off <chip>`.

| Chip | What it tells you |
| --- | --- |
| Context | How full the conversation is, measured against the size Claude Code compacts at (the same as `/context`). Before the first reply it is Claude Code's own estimate, marked `~`. The number is plain while all is well, orange from 60%, red from 85%. From 80% a Compact button appears: it shrinks the conversation to make room. |
| Limits (5h and week) | How much of your 5-hour and weekly usage is spent. Orange from 60%, red from 85%, when each resets, and a warning when you are ahead of an even pace or will run out (the weekly one from half used). A new session starts with the last limits seen and updates when Claude replies. The very first session shows – until then, and it stays – with an API key, which has no such limits. |
| Cache | Replies are cheaper and faster while it's warm. Orange means it's about to cool. Once cold, it shows how many tokens the next reply rereads. |
| Cost | What this session has cost so far, in dollars at API prices, and what the last prompt added. On a Pro or Max plan it is an estimate, not a bill. |
| Risk | A red warning when Claude does something hard to undo, like a force push or a recursive delete. Most warnings clear on your next prompt; "bypass permissions on" stays while that mode is on, checked at each prompt. The ✕ hides a warning until a new risky action (for bypass, until the mode changes). |
| Changes | The files Claude edited in its last turn, and how many uncommitted lines they hold. After a code change it also says `not tested`, `tests passed` or `tests failed`, read from the commands Claude ran and not from what it says. That stays until the next code change or test run. Click it to see them. |
| Agents | How many helper agents are working for Claude right now. Click it to see what each one does. |
| Git | The branch you are on and how many lines are uncommitted. Hidden outside a git folder. |
| Timer | "Working" counts up while Claude answers; "Last reply" is how long the last answer took. |
| Updates | Shows when a newer Claude Code or cockpit is out; click it to update with one button. The desktop app updates its own copy of Claude Code, so there only cockpit is counted. Red means Claude Code is too old for the band. |
| Model | The model and thinking level this session uses. Click it to switch. In a terminal, Claude Code also saves the pick as your default for new sessions; to switch only this one, type `/model` and press `s`. In the desktop app, the app's own label below the message box can keep the old name after a switch ([known Claude app bug](https://github.com/anthropics/claude-code/issues/103205)); the band shows the model that really runs. A switch asked for while Claude is working lands when the turn ends, and the chip follows. |
| Modes | Modes that plugins add (like caveman). A filled dot is on, an empty dot is off. Click one to switch it. |
| Time | "Session": how long this session has been open. |
| Counts | Prompts sent, tools Claude ran and files it touched in this session. A count shows once it is above zero. |
| Streak | How many days in a row you have used Claude. |
| Tasks | How far Claude is on its own task list, and what it does now. Click it to see the list. |
| Weather | The weather in a town you type in Settings, Extras. Off by default. |
| Pet | A small animal that shows how the session goes. It watches Claude work, asks when Claude waits for you, worries when something is red and sleeps when nothing happens. Off by default. |

<details>
<summary><b>While you type</b> (no model calls and no tokens, except when you click Improve)</summary>

The best suggestion shows on one line, with **Improve** beside it; **+N more** opens the rest. Turn off **One line at a time** in Settings to always see all of it.

- **💡 Suggestions**: skills and connectors that fit the prompt. Click one to put it in front of your text. Among skills that fit equally well, widely used ones come first.
- **Popular plugins**: when nothing you have fits the task and a widely used plugin does, one line offers it, with its number of installs. **Install** asks once more and then adds it from Anthropic's official list; **✕** stops offering it. The counts are a copy of [Anthropic's public install numbers](https://github.com/anthropics/claude-plugins-official/tree/stats/stats) from 18 December 2026.
- **Tips**: one short tip that fits the task (a bug, a new feature, tests, a review...), based on Anthropic's Claude Code guides, and a button that adds a ready sentence such as "Write a failing test that reproduces it, then fix it." Clear prompts get no tip. Tips are in English and Hebrew.
- **🧠 Model and thinking**: a fit for the prompt (Haiku for quick questions, Sonnet for everyday work and bug fixes, Opus for hard or long jobs), judged on the whole prompt, with a button that switches the session to it. It stays quiet on Fable, and in a long chat it does not offer a cheaper model. It reads English, Hebrew, Arabic, Russian, Spanish, French, German, Portuguese, Chinese, Japanese and Korean, skips pasted code and logs, and says nothing when it is unsure.
- **Improve prompt**: rewrites what you typed to fit the model and thinking level you are on, with Undo. It runs only when you click it, and uses a little of your limit (one small Haiku call).
- **⚠ Big-job warning**: when the prompt reads like a long task and the 5h limit is nearly used.

</details>

## 🎛️ Presets

| Preset | Chips shown | While you type |
| --- | --- | --- |
| Minimal | Context, Limits (5h and week), Risk, Updates | Off |
| **Balanced** (new installs) | Minimal plus Model, Changes, Tasks, Agents, Timer, Cache and Git | Suggestions, tips and model fit on |
| Everything | Every chip, with a second row | Everything on |

If you change something, the preset reads **Custom**. Try another preset and cockpit keeps your own arrangement: click Custom to bring it back.

If you used cockpit before, your band stays exactly as it was and shows **Custom**. Presets only
touch the chips, the second row, the details card sections and the typing helpers. Alerts,
budget, risk list, short labels, meters, style, theme and pins stay as you set them.

## ✈️ Styles

Settings, Look. A style changes the shape of the band; the theme colours it, so any two go together. Each line in Settings shows a sample.

| Style | What you see |
| --- | --- |
| Classic | Thin meters on one line. The default. |
| Flight path | A plane flies along a line as the context fills; the end of the line is full. Takes one more line. |
| Quiet | "All clear", and a figure only when it needs you. It always watches context, limits and risky commands, also when their chips are off. |
| Dashboard | Context and each limit on a line of its own, with long bars lined up. |
| Instruments | A frame around every chip in a terminal, round dials in the app. |
| Fuel gauge | What is left instead of what is used, from F (full) down to E (empty). |
| Dots | Eight dots that fill up. |
| Blocks | Thick, solid meters. |

On Flight path and Dashboard, the upright mark on a limit is the clock: a bar past it uses the limit faster than time passes. In a very thin window Flight path, Dashboard and Instruments draw as Classic. The first two also do so with meter bars off. In a terminal, Instruments keeps one row of frames and folds the rest behind `+N more`.

## 🎨 Themes

Settings, Look. A theme colours the whole mod: the band's meters and model, the details card's section titles, Settings (titles and switches) and the other panes. Five choices; red always means danger in all of them.

| Theme | Look |
| --- | --- |
| Claude | Green, orange and red, with Claude orange titles. The default. |
| Ocean | Blue meters and titles. |
| Teal | Quiet blue-green meters and titles. |
| Grape | Purple meters and titles. |
| Mono | No colour except red for danger. Line counts keep their diff colours. |

Settings shows one line per theme, drawn in its own colours, so you can compare them before you click one. Themes use your Claude Code colours, so they follow light and dark mode. Presets never change your theme.

In Mono a 70% value looks the same as 30% (no orange warning); the red at danger still shows.

## ⚙ Settings

`/band settings`, or Settings in the details card. Changes save as you click and stay between sessions. A switch has a coloured dot when on and is plain when off.

![Settings in a terminal: presets, every chip as a switch, and folded groups with Look open](docs/screenshots/settings.png)

At the top: the Show the band switch, the preset row, and **On the band**, every chip in one place with the ones people check most first (Context, Limits, Model, Risk, Changes…). A line under them names the chips that are on but have nothing to show right now, such as Agents when none are working. "What each chip shows" folds open a sentence for each.

**Undo** appears after your first change and takes back one change per click, a preset or Back to defaults included. It covers changes made since you opened Settings, except skill choices.

**Change the order** puts the chips in your own order: the first is leftmost, and the last ones move first when the band runs out of room.

Below that, nine folded groups for the finer settings. One is open at a time, and `/band settings risk` (or `alerts`, `sound`, `type`, `auto`, `extras`, `look`, `skills`, `share`) opens Settings at that group:

<details>
<summary><b>What each group holds</b></summary>

- **Alerts**: popups when context or limits pass a percent you pick, after a long stretch without a break, or for a new record, and a daily budget. **Compact by itself at** (off by default) shrinks the conversation to a summary after a reply once context passes the percent you pick, like `/compact`. It waits while Claude or a helper agent is working. **Helper agents alert at** ($2 by default) pops up while helper agents still work, once together they pass that amount at API prices, and again each time it doubles. **Repeat my rules after compacting** (on by default) tells Claude again what you said not to do, such as "don't touch config.json". It finds rules in English and Hebrew by their wording, so it can miss one; `/band rules` shows what it found. The rules are kept only while the chat is open, never saved: a chat you reopen later starts without them.
- **Sounds**: one when Claude needs you, one when it is done with a reply longer than you pick, and which sound. Click a sound to hear it.
- **Risky commands**: which risky actions to warn about. **Ask me before these run** (off by default) makes Claude wait for your OK before a risky command runs, even in modes that skip permissions. In a terminal, a line above the question names the risk, though Claude Code sometimes hides that line. In runs with nobody to ask, such as `claude -p`, the command is refused. It is a safety net, not a wall: a command written to hide what it does can get past it.
- **While you type**: suggestions, prompt tips, model and thinking suggestions, and how many to show.
- **Automatic model**: cockpit picks the model for each prompt, and the thinking level if you like, among the models you allow. It judges the words of the prompt, so it can be wrong. It never leaves Fable, does not move a long chat to a cheaper model, and leaves your default model as it is. Pick a model yourself and it pauses for that session; **Automatic** in the model list brings it back.
- **Extras**: the task list as a line or a chip, how many lines helper agents get, the fold key, the town and unit for the weather, and the pet with its name.
- **Look**: the band's style, the colour theme, a second row or `+N more`, short labels, meter bars, when meters turn orange and red, which sections the details card shows, and which modes to show.
- **Skills**: one list, each skill once, with where it comes from (your setup, or pinned by you). Each skill has two buttons. **On / Off in this session** changes only the chat you are in, from your next message, and keeps the pin. **Pin for every session / Remove pin** decides what new sessions load. A skill your CLAUDE.md or a plugin asks for can be turned off for this session only; to stop it for good, change your CLAUDE.md or that plugin. Type in **Add a skill** to find more.
- **Your setup**: **Copy my setup** turns your look, chips and alerts into one line of text; paste it under **Use a setup** on another computer, or send it to a teammate. Pinned skills, risk warnings, the automatic model and your town are never part of it, so someone else's setup can't change those.

Every number (alert percents, budget, Break after, how many skills and connectors) offers ready values plus **Custom…**, which opens a field for your own number.

Back to defaults and `/band reset` return to Balanced, the Classic style and the Claude theme. Pinned skills and hidden modes stay.

</details>

## ⌨ Commands

```
/band          show or hide the band
/band hide · /band show   hide or show the band
/band fold     fold the band to its essentials, or unfold it
/band tidy     a ✕ next to each chip, to take it off the band
/band stats    today, week, streak, records, achievements
/band insights where your usage went: by day, project and model
/band skills   browse every skill, click one to use it
/band chips    which chips are on
/band off <chip> · /band on <chip>   (chip names are listed by /band help)
/band prompts  saved prompts: use, add, delete
/band changes  what the last turn changed
/band details  context, limits, cost and your setup, in a pane
/band agents   which agents are working, and on what
/band rules    your "don't touch" rules, repeated to Claude after a compact (/band rules clear)
/band updates  Claude Code and cockpit versions, and how to update
/band recap    what this session did, and what is left
/band settings every option, in a pane
/band settings <group>   open it at one group (alerts, sound, risk, type, auto, extras, look, skills, share)
/band welcome  show the welcome card again
/band pin <skill> · /band unpin <skill>   load a skill in every session
/band reset    settings back to Balanced (pinned skills and hidden modes stay)
/band reset all   settings, pinned skills and hidden modes back to Balanced
```

<details>
<summary><b>Panes</b></summary>

| Pane | Open with | What it does |
| --- | --- | --- |
| Settings | `/band settings` | Everything above, in folding groups. |
| Skills | `/band skills` | Every skill, grouped by plugin. Click to use one, or pin it. |
| Saved prompts | `/band prompts` | Prompts you reuse. Click one to fill the prompt box. |
| Session recap | `/band recap` | What you asked, files edited, skills used, and what is still open on Claude's task list. |
| Details | `/band details` | The details card as a pane. In a terminal, ▸ opens it too. |
| Agents | `/band agents` | The agents working right now: task, kind, time, model, tokens and cost (an estimate). |
| Last turn changed | `/band changes` | The files the last turn edited, with line counts. |
| Updates | `/band updates` | Your Claude Code and cockpit versions, the newest of each, an **Update now** button, and the command if you prefer to run it yourself. |

</details>

### Outside the band

`/cockpit:recap` gives the session recap as plain text: what you asked, what changed, skills
used and what is still open. It needs no hooks, so it also works where the band can't show,
such as cloud sessions and claude.ai project threads, as long as cockpit is installed there.
It only sees the current session, so totals, streaks and records stay with the band.

## 🩺 Band not showing?

- Check Claude Code is 2.1.352 or later. Run `claude update`, then restart.
- Run `/band show`: it turns the band on, or tells you what keeps it off the screen.
- Press Ctrl+X, then Ctrl+A: Claude Code folds and unfolds the band with these keys.
- Check cockpit is installed with user scope (`claude plugin install cockpit --marketplace Kfir56/cockpit --scope user`). A project or local install only works in one folder.
- Restart Claude Code after installing.
- Mods may be off: `"disableAllHooks": true` in your settings, `--safe-mode`, or your organization's policy stops them all.
- The band can't show in cloud sessions, in claude.ai or in the phone app. `/cockpit:recap` works there.

**Something looks off?**

- **Limits show `–`**: they appear after Claude's first reply. With an API key they stay `–`, because it has no 5-hour or weekly limit.
- **Clicks do nothing in a terminal**: buttons need Claude Code's fullscreen mode. Type `/tui fullscreen`.
- **An update or a setting does not show**: restart Claude Code. `/band updates` tells you which cockpit version is running.
- **The buddy picker does not open from cockpit**: type `/buddy` in the message box and press Enter. Claude Code does not let a mod open it.

## 🗑️ Uninstall

```
claude plugin uninstall cockpit
```

In the desktop app: Plugins, then Remove next to cockpit. Add `--keep-data` to keep your
totals and settings, and `--scope project` or `--scope local` if you installed it for one
folder only.

## 🔒 Privacy

Everything stays on your computer. There is no account, no tracking and no server.

**What cockpit keeps**, in Claude Code's own plugin storage: usage totals per day (with project folder
names and models), records and your streak, your settings, the prompts you save yourself, and small notes such as the last
limits seen. The recap's list of your prompts and the list of changed files stay in memory and go when the session
ends. Remove it all by uninstalling cockpit.

**What it reads**

- The session's numbers from Claude Code: context, limits, cost, model, tools, skills and connectors.
- What you type, to suggest a skill or a tip. This happens on your computer and is not saved.
- The commands Claude runs and what tests print, for the risk warnings and the "tests passed" chip.
- Your `CLAUDE.md` files and what other plugins tell Claude as a session starts, to find the skills
  they load. It keeps only the skill names.

**What goes to Claude**, always through your own Claude Code session:

- your draft, when you click **Improve prompt**
- the names of skills you pin or switch on or off, so Claude loads them or leaves them
- after a compact, the sentences in which you told Claude what not to do, word for word
- a request to compact, when you click **Compact** or turn on automatic compacting

**What it runs**

| Program | When | Why |
| --- | --- | --- |
| `git rev-parse`, `git diff` | while you work | the branch and the line counts |
| `node` with a short script | as a session starts, and with the Modes chip | reads your `CLAUDE.md` files, and reads or writes a mode's own `~/.claude/.<name>-active` file |
| `claude --version` | when it looks for updates | the version installed |
| `claude update`, `claude plugin update`, or `git pull` in cockpit's folder | only when you click **Update now** | the update you asked for |
| `powershell`, `paplay` or `aplay` | in a terminal on Windows or Linux, only with sounds on | plays the sound file that comes with cockpit |
| `claude plugin install` | only when you click **Install** twice | the plugin you picked |

**What it fetches:** two public files, to learn the newest versions. They are Claude Code's entry on npm
(`registry.npmjs.org`) and cockpit's `plugin.json` on GitHub (`raw.githubusercontent.com`). It sends nothing
about you, and asks at most once every 4 hours. `/band off updates` hides the chip.

**The weather, only if you type a town:** the town goes to [Open-Meteo](https://open-meteo.com) to find its place on the map, and
the place's rounded position to read its weather, at most twice an hour. No town, no request.

**What it can change in a session**

- With **Ask me before these run** on, it makes Claude Code ask you before a risky command. It never approves a
  command, and a refusal from elsewhere stays a refusal.
- It adds the names of your pinned skills to Claude's instructions, and a short note to your next message when you turn a
  skill on or off.
- It changes the model or the thinking level only when you click them, or for each prompt if you turn on **Automatic model**.
- After a compact, it adds one note for Claude that repeats what you said not to do. To find those sentences it reads
  each prompt as you send it. It keeps them in memory for the open chat only and never saves them. Turn this off with
  **Repeat my rules after compacting** in Settings, Alerts.

## 🤝 Contributing

Found a bug or have an idea? [Open an issue](https://github.com/Kfir56/cockpit/issues/new/choose).
Pull requests are welcome too: [CONTRIBUTING.md](CONTRIBUTING.md) shows how to run cockpit from a
folder and the checks a change must pass. [CHANGELOG.md](CHANGELOG.md) lists what changed in each release.

## 📄 License

[MIT](LICENSE)
