# Cockpit

A slim band above the Claude Code prompt that keeps the things you would otherwise
go looking for in one row, and helps you write a better prompt before you send it.

<!-- screenshots of the band and the details card go here -->

Works in the Claude desktop app, the terminal and VS Code. Needs Claude Code 2.1.352 or later.

## What it solves

The band answers three questions without you going to look:

- **Will I run out?** Context, your 5-hour and weekly limits, the cache and the cost.
- **What did Claude just do, and is it safe?** Files changed, risky commands, git and the timer.
- **Is my prompt good?** Skill suggestions, tips for vague prompts, the right model, and a warning before a big job.

The details card (click ▸) groups the same things under the same questions.

## What it shows

**The row.** Chips that do not fit go to a second row, or behind `+N more`. A chip
with nothing to say stays hidden.

- **Context**: how full the conversation memory is, with a Compact button from 80%.
- **Limits (5h and week)**: your usage limits, when each resets, `12% ahead` when you use it faster than an even pace, and a warning when one will run out at your current pace. The weekly warning uses your average for the week and shows from half used.
- **Model · thinking level**: click it to switch model (Haiku, Sonnet, Opus, Fable) and thinking level (low to max) for the session.
- **Modes**: plugins with an on/off mode, like caveman or ponytail. `● caveman` is on, `○ ponytail` is off. Click a mode to turn it on or off.
- **⏳ Timer**: how long Claude has been working on this prompt, or `last 1:12` for the previous one.
- **✎ Changes**: after Claude edits files, `✎ 3 files +120 −30`. Click to see them and ask for a review or tests.
- **⚠ Risk**: a red warning when Claude force-pushes, throws away uncommitted changes, deletes folders or cloud resources, deploys, publishes to npm, drops data, runs a script straight from the web, uses `chmod 777` or edits `.env`. Text that only mentions a command, like a commit message, does not count. Most warnings clear on your next prompt; `bypass permissions on` stays while that mode is on. The ✕ hides a warning until Claude does something new and risky (for bypass, until the mode changes).
- **Agents**: `2 agents` while helper agents work for Claude. Click it to see each one's task and how long it has run.
- **⬆ Updates**: `⬆ 2 updates` when a newer Claude Code or cockpit is out. Hidden when everything is up to date, red when Claude Code is older than the band needs. Click it to see each version and the command that updates it. It checks when a session starts and then at most every 4 hours.
- **⎇ Git**: branch and uncommitted lines, when the session's folder is a git repository.
- **⚡ Cache**: `cache 4m` means replies for the next 4 minutes are cheaper and faster. Orange when it is about to cool. `cold, rereads 245k` is how many tokens the next reply reads again.
- **Time in session, prompts and tools, day streak, session cost.**

**While you type** (matching runs locally, with no model calls and no tokens, except when you click Improve):

- **💡 Suggestions**: skills and connectors that fit the prompt. Click one to put it in front of your text.
- **✎ Tips**: one short tip that fits the task (a bug, a new feature, tests, a review...), based on Anthropic's Claude Code guides, and a button that adds a ready sentence such as "Write a failing test that reproduces it, then fix it." Clear prompts get no tip. Tips are in English and Hebrew.
- **🧠 Model and thinking**: a fit for the prompt (Haiku for quick questions, Sonnet for everyday work and bug fixes, Opus for hard or long jobs), judged on the whole prompt, with a button that switches the session to it. It stays quiet on Fable, and in a long chat it does not offer a cheaper model. It reads English, Hebrew, Arabic, Russian, Spanish, French, German, Portuguese, Chinese, Japanese and Korean, skips pasted code and logs, and says nothing when it is unsure.
- **Improve this prompt**: rewrites what you typed to fit the model and thinking level you are on, with Undo. It runs only when you click it, and uses a little of your limit (one small Haiku call).
- **⚠ Big-job warning**: when the prompt reads like a long task and the 5h limit is nearly used.

**▸ The details card**: context history, limits, cache, session time and cost rate, today and the last 7 days, streak and records, and your setup: connectors (click one to use it), plugins and skills.

**Panes:**

| Pane | Open with | What it does |
| --- | --- | --- |
| Settings | `/band settings` | Everything below, in folding groups. |
| Skills | `/band skills` | Every skill, grouped by plugin. Click to use one, or pin it. |
| Saved prompts | `/band prompts` | Prompts you reuse. Click one to fill the prompt box. |
| Session recap | `/band recap` | What you asked, files edited, skills used, and what is still open on Claude's task list. |
| Agents | `/band agents` | The agents working right now: task, kind and time. |
| Last turn changed | `/band changes` | The files the last turn edited, with line counts. |
| Updates | `/band updates` | Your Claude Code and cockpit versions, the newest of each, and the command to update (with a Copy button). |

## Presets

Pick a starting look with one click, in Settings or on the welcome card the first time you run cockpit. You can change anything afterwards; the preset then reads Custom. If you then try a preset, cockpit keeps your own arrangement, and clicking Custom brings it back.

| Preset | Chips shown | While you type |
| --- | --- | --- |
| Minimal | Context, Limits (5h and week), Risk, Updates | Off |
| Balanced (new installs) | Minimal plus Model, Changes, Agents, Timer, Cache and Git | Suggestions, tips and model fit on |
| Everything | Every chip, with a second row | Everything on |

New installs start on Balanced. If you used cockpit before, your band stays exactly as it was and shows Custom. Presets only touch the chips, the second row, the details card sections and the typing helpers. Alerts, budget, risk list, short labels, meters, theme and pins stay as you set them.

## Themes

Settings, Look. A theme colours the whole mod: the band's meters and model, the details card's section titles, Settings (titles and switches) and the other panes. Four choices; red always means danger in all of them.

| Theme | Look |
| --- | --- |
| Claude | Green, orange and red, with Claude orange titles. The default. |
| Ocean | Blue meters and titles. |
| Grape | Purple meters and titles. |
| Mono | No colour except red for danger. Line counts keep their diff colours. |

Settings shows one line per theme, drawn in its own colours, so you can compare them before you click one. Themes use your Claude Code colours, so they follow light and dark mode. Presets never change your theme.

In Mono a 70% value looks the same as 30% (no orange warning); the red at danger still shows.

## Every chip, in one sentence

| Chip | What it tells you |
| --- | --- |
| Context | How full the conversation is. Green is fine, orange from 60%, red from 85%. From 80% a Compact button appears: it shrinks the conversation to make room. |
| Limits (5h and week) | How much of your 5-hour and weekly usage is spent. Orange from 60%, red from 85%, when each resets, and a warning when you are ahead of an even pace or will run out (the weekly one from half used). Shows – until Claude first replies, and stays – with an API key, which has no such limits. |
| Cache | Replies are cheaper and faster while it's warm. Orange means it's about to cool. Once cold, it shows how many tokens the next reply rereads. |
| Cost | What this session has cost so far, in dollars, and what the last prompt added. |
| Risk | A red warning when Claude does something hard to undo, like a force push or a recursive delete. Most warnings clear on your next prompt; "bypass permissions on" stays while that mode is on. The ✕ hides a warning until a new risky action (for bypass, until the mode changes). |
| Changes | The files Claude edited in its last turn, and how many lines. Click it to see them. |
| Agents | How many helper agents are working for Claude right now. Click it to see what each one does. |
| Git | The branch you are on and how many lines are uncommitted. Hidden outside a git folder. |
| Timer | "Working" counts up while Claude answers; "Last reply" is how long the last answer took. |
| Updates | Shows when a newer Claude Code or cockpit is out. Red means Claude Code is too old for the band. |
| Model | The model and thinking level this session uses. Click it to switch. A switch asked for while Claude is working lands when the turn ends, and the chip follows. |
| Modes | Modes that plugins add (like caveman). Green with a filled dot is on, plain with an empty dot is off. Click one to switch it. |
| Time | "Session": how long this session has been open. |
| Counts | Prompts sent, tools Claude ran and files it touched in this session. A count shows once it is above zero. |
| Streak | How many days in a row you have used Claude. |

On the band, room-left chips (Context, limits, cache) sit on the left, then safety chips (risk, agents, changes, git, timer), then the rest. Every chip, Context included, can be turned off with `/band off <chip>`. The details card (the ▸ button) shows the rest in full.

## Settings

`/band settings`, or ⚙ Settings in the details card. Changes save as you click and stay between sessions. Every switch is green when on and plain when off.

At the top: the Show the band switch, the preset row, and **On the band**, every chip in one place with the ones people check most first (Context, Limits, Model, Risk, Changes…). A line under them names the chips that are on but have nothing to show right now, such as Agents when none are working. "What each chip shows" folds open a sentence for each.

**↶ Undo** appears after your first change and takes back one change per click, a preset or Back to defaults included. It covers changes made since you opened Settings, except skill choices.

Below that, five folded groups for the finer settings. One is open at a time, and `/band settings risk` (or `alerts`, `type`, `look`, `skills`) opens Settings at that group:

- **Alerts**: popups when context or limits pass a percent you pick, after a long stretch without a break, or for a new record, and a daily budget.
- **Risky commands**: which risky actions to warn about. **Ask me before these run** (off by default) makes Claude wait for your OK before a risky command runs, even in modes that skip permissions. In runs with nobody to ask, such as `claude -p`, the command is refused. It is a safety net, not a wall: a command written to hide what it does can get past it.
- **While you type**: suggestions, prompt tips, model and thinking suggestions, and how many to show.
- **Look**: the colour theme, a second row or `+N more`, short labels, meter bars, which sections the details card shows, and which modes to show.
- **Skills**: one list, each skill once, with where it comes from (your setup, or pinned by you). Each skill has three choices: **Every session** (pinned: loaded at the start of each new session), **This session** (Claude reads it with your next message) or **Off**. A skill your CLAUDE.md or a plugin loads can be turned off for this session only; to stop it for good, change your CLAUDE.md or that plugin. Type in **Add a skill** to find more.

Every number (alert percents, budget, Break after, how many skills and connectors) offers ready values plus **Custom…**, which opens a field for your own number.

Back to defaults and `/band reset` return to Balanced and reset the theme to Default too. Pinned skills and hidden modes stay.

## Commands

```
/band          show or hide the band
/band hide · /band show   hide or show the band
/band stats    today, week, streak, records, achievements
/band skills   browse every skill, click one to use it
/band chips    which chips are on
/band off <chip> · /band on <chip>   (chip names are listed by /band help)
/band prompts  saved prompts: use, add, delete
/band changes  what the last turn changed
/band agents   which agents are working, and on what
/band updates  Claude Code and cockpit versions, and how to update
/band recap    what this session did, and what is left
/band settings every option, in a pane
/band settings <group>   open it at one group (alerts, risk, type, look, skills)
/band welcome  show the welcome card again
/band pin <skill> · /band unpin <skill>   load a skill in every session
/band reset    settings back to Balanced (pinned skills and hidden modes stay)
/band reset all   settings, pinned skills and hidden modes back to Balanced
```

### Outside the band

`/cockpit:recap` gives the session recap as plain text: what you asked, what changed,
skills used and what is still open. It needs no hooks, so it also works where the band
can't show, such as cloud sessions and claude.ai project threads, as long as cockpit is
installed there. It only sees the current session, so totals, streaks and records stay
with the band.

## Install

Install once and the band shows in every Claude Code session on your computer: every
folder, every new session, and the terminal, desktop app and VS Code alike.

At the prompt of a terminal session:

```
/plugin install cockpit --marketplace Kfir56/cockpit
```

From a shell:

```
claude plugin install cockpit --marketplace Kfir56/cockpit --scope user
```

Both install for your user, which is what makes it show everywhere (`--scope user` is
the default). Avoid `--scope project` or `--scope local`: those turn cockpit on in one
folder only.

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then
Plugins, Add marketplace with `Kfir56/cockpit`, then Add plugin.

## Band not showing?

- Check Claude Code is 2.1.352 or later. Run `claude update`, then restart.
- Run `/band show`: the band may be hidden.
- Check cockpit is installed with user scope (`claude plugin install cockpit --marketplace Kfir56/cockpit --scope user`). A project or local install only works in one folder.
- Restart Claude Code after installing.

## Uninstall

```
claude plugin uninstall cockpit
```

In the desktop app: Plugins, then Remove next to cockpit.

Add `--keep-data` to keep the plugin's saved data (your totals and settings), and `--scope project` or `--scope local` if you installed it for one folder only.

## Privacy

Everything stays on your computer. Usage totals, settings and saved prompts are kept
in Claude Code's own plugin storage. Nothing is sent anywhere, with one exception: when you
click Improve this prompt, your draft goes to Claude through your own Claude Code session.

The updates chip reads two public files to learn the newest versions: Claude Code's
entry on npm (`registry.npmjs.org`) and cockpit's `plugin.json` on GitHub. It sends
nothing about you, and asks at most once every 4 hours. `/band off updates` stops it.

Turning a mode on or off writes or removes that plugin's own `~/.claude/.<name>-active`
file, the same file the plugin's own commands use.

## License

MIT
