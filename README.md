# Cockpit

A slim band above the Claude Code prompt that keeps the things you would otherwise
go looking for in one row, and helps you write a better prompt before you send it.

Works in the Claude desktop app, the terminal and VS Code. Needs Claude Code 2.1.352 or later.

## What it shows

**The row.** Chips that do not fit go to a second row, or behind `+N more`. A chip
with nothing to say stays hidden.

- **Context**: how full the conversation memory is, with a Compact button from 80%.
- **5h and Week**: your usage limits, with a warning when the 5h limit will run out at your current pace.
- **Model · thinking level**: click it to switch model (Haiku, Sonnet, Opus) and thinking level (low to max) for the session.
- **Modes**: plugins with an on/off mode, like caveman or ponytail. `● caveman` is on, `○ ponytail` is off. Click a mode to turn it on or off.
- **⏳ Timer**: how long Claude has been working on this prompt, or `last 1:12` for the previous one.
- **✎ Changes**: after Claude edits files, `✎ 3 files +120 −30`. Click to see them and ask for a review or tests.
- **⚠ Risk**: a red warning when Claude force-pushes, runs `git reset --hard`, deletes recursively, deploys, publishes to npm, drops data or edits `.env`. It clears on your next prompt.
- **⬆ Updates**: `⬆ 2 updates` when a newer Claude Code or cockpit is out. Hidden when everything is up to date, red when Claude Code is older than the band needs. Click it to see each version and the command that updates it. It checks when a session starts and then at most every 4 hours.
- **⎇ Git**: branch and uncommitted lines, when the session's folder is a git repository.
- **⚡ Cache**: `cache 4m` means replies for the next 4 minutes are cheaper and faster. Orange when it is about to cool.
- **Time in session, prompts and tools, day streak, session cost.**

**While you type** (matching runs locally, with no model calls and no tokens):

- **💡 Suggestions**: skills and connectors that fit the prompt. Click one to put it in front of your text.
- **✎ Tips**: when a prompt looks too vague to act on ("fix it", a bug with no file or error).
- **🧠 Model and thinking**: a fit for the prompt (Haiku for quick questions, Sonnet for everyday work, Opus with more thinking for hard or long jobs), with a button that switches the session to it.
- **⚠ Big-job warning**: when the prompt reads like a long task and the 5h limit is nearly used.

**▸ The details card**: context history, limits, cache, session time and cost rate, today and the last 7 days, streak and records, and your setup: connectors (click one to use it), plugins and skills.

**Panes:**

| Pane | Open with | What it does |
| --- | --- | --- |
| Settings | `/band settings` | Everything below, in folding groups. |
| Skills | `/band skills` | Every skill, grouped by plugin. Click to use one, or pin it. |
| Saved prompts | `/band prompts` | Prompts you reuse. Click one to fill the prompt box. |
| Session recap | `/band recap` | What you asked, files edited, skills used, and what is still open on Claude's task list. |
| Last turn changed | `/band changes` | The files the last turn edited, with line counts. |
| Updates | `/band updates` | Your Claude Code and cockpit versions, the newest of each, and the command to update (with a Copy button). |

## Settings

`/band settings`, or ⚙ Settings in the details card. Changes save as you click and
stay between sessions.

- **The row**: each chip on or off, which modes to show, a second row or `+N more`, short labels, meter bars.
- **While you type**: suggestions, vague-prompt tips, model and thinking suggestions, and how many to show.
- **Alerts and budget**: context and limit popups at any percent you type (1 to 100), a daily budget, a break reminder, record popups.
- **Risk warnings**: which risky actions to watch.
- **Details card**: which sections to show.
- **Skills in every session**: the skills your CLAUDE.md or a plugin hook already loads, plus skills you pin. Type to find a skill and pin it; Claude loads pinned skills at the start of each new session.

## Commands

```
/band            show or hide the band
/band hide · /band show   hide or show the band
/band settings   every option
/band welcome    show the welcome card again
/band skills     browse and pin skills
/band prompts    saved prompts
/band recap      what this session did, and what is left
/band changes    what the last turn changed
/band updates    versions, and how to update
/band stats      today, week, streak, records, achievements
/band chips      which chips are on
/band off <chip> · /band on <chip>
/band pin <skill> · /band unpin <skill>
/band reset      settings back to defaults (keeps pinned skills and hidden modes)
/band reset all  everything back to defaults, pins and hidden modes included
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
in Claude Code's own plugin storage. Nothing is sent anywhere, and no model is called.

The updates chip reads two public files to learn the newest versions: Claude Code's
entry on npm (`registry.npmjs.org`) and cockpit's `plugin.json` on GitHub. It sends
nothing about you, and asks at most once every 4 hours. `/band off updates` stops it.

Turning a mode on or off writes or removes that plugin's own `~/.claude/.<name>-active`
file, the same file the plugin's own commands use.

## License

MIT
