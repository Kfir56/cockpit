# Cockpit polish: built around what people need

Date: 2026-12-19 · Status: draft for Kfir's approval · Starts from v0.6.0

## Why

Kfir hasn't hit any bugs. The goal is to make cockpit **worth installing for someone who isn't Kfir**:
it should solve real problems, and show as much as it can while staying easy to read.
Today a new user sees up to 13 chips with short labels, a long Settings pane, and a README
with no pictures. They can't tell in 10 seconds what the band is for.

## Goals

1. A first-time user understands the band within 10 seconds of their first session.
2. The band, the details card and Settings are organised around three questions people ask:
   - **Will I run out?** Context, 5h and weekly limits, cache and cost.
   - **What did Claude just do, and is it safe?** Changes, risk, git and the timer.
   - **Is my prompt good?** Suggestions, vague-prompt tips, model fit and the big-job warning.
3. Every chip and setting is explained in plain words where it's switched on or off (project instruction 7).
4. The band's colours can be changed (Kfir asked for this).
5. The repo looks like a mod worth trusting: README with screenshots, a CHANGELOG, CI and a secret scan.
6. Fix everything the 0.6.0 audit found (see "Fixes").

## Non-goals

- New data sources such as PR or CI status, test results or connector health. That's a later round.
- A free colour picker (see Colours).
- Any change to how usage is measured or stored.

## Anti-goals (a failure even if it works)

- An existing user's band changes after the update without them choosing it. Saved settings keep the same names and values (project instruction 6).
- The band gets more crowded. The default for new users should look calmer than today's.
- Red stops meaning danger in some theme, or a theme is unreadable in light or dark mode.
- A popup or welcome card that comes back after it's been dismissed.

## Constraints

- Settings are read with `getPrefs` and written with `savePrefs`. Each new setting gets a default in `DEFAULT_PREFS` and a line in `normalizePrefs`, so old saved settings still load.
- Every atom used is declared in `types/index.d.ts`.
- Tests, validate and the type check must pass before each commit. Tests and the type check run only on Kfir's PC (see project memory, cloud-checks).
- Anything visible in the app has to be checked on Kfir's PC. Each PR says what was tested and what hasn't been seen in the app yet.
- The plugin name stays `cockpit`. The repo is public: no secrets or personal paths.

## Approaches considered

- **A. Fix and document only.** Low risk, but the band looks the same: 13 chips and a lot of settings to work out.
- **B. Organise around the three questions, plus everything in A. (Chosen by Kfir.)** Presets, a welcome card, grouped Settings and card, chip help and colour themes.
- **C. Add more data (new chips).** More to show, but a more crowded band and no help getting started.

Kfir picked B because "worth adding" means understood fast, not more chips.

## Design

### 1. Presets (new user default and a one-click switch)

A new setting, `preset: 'minimal' | 'balanced' | 'everything' | 'custom'`. Picking a preset writes the matching `off`, `cardOff`, `rows` and hint toggles in one save. Changing any single chip afterwards sets `preset` to `custom`.

| Preset | Chips shown | While typing |
| --- | --- | --- |
| Minimal | Context, 5h and Week, Risk, Updates | Off |
| Balanced (new default) | Minimal + Model, Changes, Timer, Cache, Git | Suggestions and tips on, model fit on |
| Everything | Every chip, second row on | Everything on |

What each preset writes (every other setting is left alone):

| Setting | Minimal | Balanced | Everything |
| --- | --- | --- | --- |
| `rows` | 1 | 2 | 2 |
| `cardOff` | `connected`, `streak` | none | none |
| `suggest` / `promptHints` / `modelHint` | off / off / off | on / on / on | on / on / on |

Alerts, budget, break reminder, badges, risk list, short labels, meters, pins and theme are personal choices: presets never touch them. Changing a chip, `rows`, a card section or a typing toggle by hand sets `preset` to `custom`. Changing anything else doesn't. (My call.)

**Migration (who counts as an existing user):** a person is existing if `$.store` holds any cockpit data at all (`prefs`, `days`, `lifetime` or `updatesSeen`), even if they never opened Settings. On first load after the update, an existing user with no stored `prefs` gets the old 0.6.0 defaults written as `custom`, so their band looks exactly as before. Only someone with no cockpit data at all starts on Balanced. (My call, from the first anti-goal.) (My call. Balanced is today's default without Cost, Time, Modes, Streak and Counts. Cost moves out because on a subscription the dollar figure confuses people.)

### 2. Welcome card (first run only)

Shown above the band once for everyone, new and existing users, until `welcomed` is stored in `$.store`. For existing users it shows Custom as the current choice, so nothing changes unless they click a preset:

```
 👋 Cockpit is on. It shows how much room you have left, what Claude changed, and tips while you type.
    Pick a look:  [Minimal]  [● Balanced]  [Everything]      ▸ details · ⚙ settings · [Got it ✕]
```

One click on a preset, or "Got it", stores `welcomed` and the card never returns. `/band welcome` brings it back on purpose.

### 3. The band row

- The order follows the three questions, left to right: **room** (Context, limits, cache), **safety** (risk, changes, git, timer), then the rest (model, modes, updates, cost, time, counts, streak) and ▸. The overflow rules stay the same: what doesn't fit goes to the second row or behind `+N more`.
- Context gets a chip name (`context`) and can be turned off like the others. The Compact button still shows from 80%.
- The Risk chip gets a ✕. It hides the warnings showing at that moment until the next prompt. A new risky action after the ✕ brings the chip back with just that warning. "bypass permissions on" is a standing state, so the ✕ hides it until the permission mode changes, not just until the next prompt. This needs a small `riskDismissed` atom (labels plus the mode at the time). (My call.)
- Cost keeps priority 0 only when it's switched on. It's off in Balanced.

### 4. Details card, grouped by the same three questions

```
 Room left      Context 62k of 200k ▂▃▄▅ · 5h 40% resets in 1h · Week 12% · Cache warm 4m
 This session   42m · 7 prompts · 31 tools · ✎ 3 files +120 −30 [see] · ⚠ none
 Your prompts   Skills used: /x /y · Browse all 54 ▸
 Today          $1.50 · 1h 10m · last 7 days $9.80 · 🔥 4 days
 Your setup     Connectors … · Plugins …
 ─ Recap · Changes · Updates · Prompts · ⚙ Settings · Hide
```

The existing `cardOff` section ids stay the same (`context`, `limits`, `cache`, `session`, `today`, `streak`, `connected`). Only the headings and the order change. The footer gains Changes and Updates.

### 5. Settings

- At the top: the preset row (`Minimal · Balanced · Everything · Custom`) and the colour theme row.
- Groups, renamed to match the questions: **Room left** (Context, limits, cache, cost, alerts, budget), **Safety** (risk, changes, git, timer, risk warnings), **While you type**, **Look** (rows, short labels, meter bars, theme), **Details card**, **Skills in every session**, **Fun** (streak, records and badges, break reminder, time, counts).
- Every chip pill has a one-line explanation under its group, in plain words. For example: "Cache: replies are cheaper and faster while it's warm. Orange means it's about to cool."
- **Back to defaults** asks first: one click changes the button to "Sure? Reset settings (pinned skills stay)". It keeps `pinned` and `hiddenModes`. `/band reset` does the same, and `/band reset all` clears those too.

### 6. Colour themes

A new setting, `theme: 'default' | 'calm' | 'mono' | 'contrast'`. A theme maps the band's roles to the engine's named colours:

| Role | Used for | Default |
| --- | --- | --- |
| good | meters under 60%, warm cache | `success` |
| warn | 60–84%, cache about to cool, pace warning | `warning` |
| bad | 85%+, risk, below minimum version | `error` (never changed by a theme) |
| accent | running timer, updates chip, active buttons | `claude` / `suggestion` |
| track | empty part of a meter | `promptBorder` / `userMessageBackground` |

Mono maps good, warn and accent to dimmed or plain text and keeps bad red. Contrast uses bold text plus the strongest colours. Calm uses the softer named colours if they exist. **For the builder:** check which colour values the engine accepts (named tokens only, or hex too) in the generated types on Kfir's PC. If hex is allowed, Calm can use fixed light and dark hex pairs. If not, Calm is built from named tokens only. A small preview strip in Settings shows each theme's meter at 30%, 70% and 90%.

### 7. Fixes from the audit

- Remove the dead `extraChips` setting from the screens and the code. Keep reading it in `normalizePrefs` and ignore it, so old saved settings still load.
- `/band` help, the `argumentHint` and the README list every verb, including `chips`, `welcome` and `reset all`.
- Replace the leftover "Usage band" wording with "band" or "cockpit". Fix the stale `/usage off` comment in the types.
- `prompt.change` and `prompt.edit` both compute suggestions. Keep the debounced one only, if tests show the immediate one isn't needed.

### 8. Docs and repo

- README: a screenshot or GIF of the band and the open card at the top, "What it solves" written around the three questions, a table explaining each chip in a sentence, Themes and Presets sections, "Band not showing?" troubleshooting (Claude Code version, `/band show`, install scope) and uninstall steps.
- Add `CHANGELOG.md`, starting at 0.7.0 with a short line for 0.1 to 0.6. The Updates pane links to it when an update is waiting. (My call. The pane already reads the repo's `plugin.json`, so a link costs nothing.)
- Add a GitHub Actions workflow that runs a secret scan (gitleaks) and `claude plugin validate .` on pushes and PRs. If the CLI can't be installed in CI, the workflow runs the secret scan and a JSON check of the manifests. Tests and the type check stay on Kfir's PC.
- Add tests for each changed behaviour, plus the missing ones: budget popups, break reminder, `/band stats`, reset keeping pins, presets, the welcome card once, themes, and old settings loading as `custom`.

### Release

This is one theme, but too big for one PR. Suggested order, each its own PR and version bump:
1. 0.6.1: fixes and the reset change (section 7 and the reset part of 5).
2. 0.7.0: presets, welcome card, regrouped Settings with chip help (1, 2, 5).
3. 0.8.0: band order, context chip, risk dismiss, grouped details card (3, 4).
4. 0.9.0: colour themes (6).
5. Docs, CHANGELOG and CI land alongside each step, with a final README pass and screenshots after step 4.

## Left to the builder

- The exact plain-words line for each chip, the theme colour choices within the rules above, and the order inside each band group.
- Whether the welcome card shows in the terminal the same way as in the desktop app. Keep it to one line when space is short.
