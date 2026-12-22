# Cockpit: better warnings, look and README

Date: 2026-12-22 · Status: approved by Kfir 2026-12-22 · Starts from 0.14.0

## Why

Kfir asked to "make everything better" and picked all three areas, warnings and models first.
The goal is the one from Dec 19: a mod other people find worth adding. That needs warnings you
can trust, a tidy look, and a repo page that shows what you get.

## Goals

1. The Risk chip catches the common ways to lose work or cloud resources, and stays quiet when a command only mentions one.
2. Every current model can be picked, and the weekly limit warns before it runs out.
3. Settings is shorter, and themes can be compared before picking.
4. The README shows real pictures of the band.

## Non-goals

- New chips, new data sources or new popups.
- Blocking or asking before risky commands. The chip only warns, as today.

## Must not happen

- Saved settings change meaning. All setting names and warning names stay as they are.
- The weekly warning nags people early in the week.
- Anything private shows in a README picture.

## Approaches

- **A. All three areas, as three small releases, warnings first. (Picked by Kfir.)** Each can be checked in the app on its own. Takes more rounds than one big release.
- **B. One area only** (warnings, look or README). Faster, but leaves the rest open.
- **C. One big release.** One update to install, but harder to test and to find what broke.

## Release 1: 0.15.0, warnings, models and weekly limit

### Risk warnings

A command is split into its parts (`a && b; c | d`), and each part is judged by the program it runs.
Text inside quotes is ignored, except where it gets executed (`bash -c "..."`) or is SQL sent to a
database tool (`psql`, `mysql`, `sqlite3`, `sqlcmd`). A command with two risks shows both.

| Warning | Today | After |
| --- | --- | --- |
| recursive delete | `rm -rf`, `Remove-Item -Recurse` | also `rm -r`, `rm -r -f`, `rm --recursive`, `rd /s` |
| force push | `git push --force`, `-f` | also `git push origin +main`, `git -C app push --force` |
| **discards changes** (new) | nothing | `git clean -f`, `git checkout -- .`, `git restore .` |
| **deletes cloud resources** (new) | nothing | `terraform destroy`, `az ... delete`, `aws ... delete-*`, `aws s3 rm --recursive`, `gcloud ... delete`, `kubectl delete` |
| deploy | Vercel, Netlify, Firebase, Fly | also `terraform apply`, `az webapp up` and `deploy`, `func azure functionapp publish` |
| npm publish | npm, pnpm | also yarn |
| drops data | any mention of `drop table` | only when sent to a database tool |
| edits .env | every `.env*` file | not `.env.example`, `.env.sample`, `.env.template` |

Both new warnings start on for everyone, with a switch each in Settings. `git reset --hard`,
`git push` and `bypass permissions on` work as they do now.

### Models

- The model picker gets **Fable**, next to Haiku, Sonnet and Opus.
- On Fable, the "Fits:" hint stays quiet. Someone on Fable chose it on purpose, and today the hint always tells them to leave.
- The hint never suggests Fable by itself.
- If an account can't use a model, the message shows what Claude Code answered.

### Weekly limit warning

The Week meter gets the same `⚠ ~1d 4h` note as 5h, and the details card says "at this pace full in ~1d 4h".
The pace is the average since the weekly window opened, not the last hour, so one busy evening doesn't
set it off. It shows only from 50% used, after the first day, and only if the limit would run out before it resets.

## Release 2: 0.16.0, Settings and look

- **Five groups instead of seven:** Alerts and warnings (alerts, budget, risk), While you type, Look (with the details card sections), Skills, Fun.
- **One group open at a time.** Opening one closes the last. "On the band" stays on top, always open.
- **Theme preview:** Look shows one line per theme, each drawn in its own colours. Click a line to pick it. It replaces the row of names, the single preview and the long explanation:

```
 ● Claude   Room left   ▬▬── 30%   ▬▬▬▬─ 70%   ▬▬▬▬▬ 90%   Opus 5.6
 ○ Ocean    Room left   ▬▬── 30%   ▬▬▬▬─ 70%   ▬▬▬▬▬ 90%   Opus 5.6
 ○ Grape    ...
 ○ Mono     ...
```

- **Empty messages** all become one short grey line in the same style: "No changes yet.", "No saved prompts yet.", "No limits yet. They show after Claude replies."
- **Narrow windows:** the band, card and Settings are tested at 40, 60, 80 and 120 columns, and anything that gets cut off is fixed.

## Release 3: README and screenshots

- Bring the restyled README (header, badges, install near the top, feature grid, folding sections) up to date with 0.16.0 and merge it. The mod itself doesn't change, so no version bump.
- Three pictures: the band, the open details card, and the theme lines in Settings. They come from a demo folder on Kfir's PC, and Kfir sees them before they go in the public repo.
- Extend "Band not showing?" with: limits show – until the first reply, /buddy has to be typed, and how to reload.

## How each release is checked

New tests cover every row of the risk table, the commands that must stay quiet, the picker, the hint on
Fable, and the weekly warning (early week, on pace, over pace). Tests, validate and the type check run on
Kfir's PC before each commit. Each PR says what hasn't been seen in the app yet.

## Left to the builder

- Risk rules move to their own file, `hooks/risk.ts`, so they can be tested without the band.
- "One group open at a time" must keep the chip help and Custom… number fields working: they share the same saved list of open parts.
- The exact fixes for narrow windows, once the tests show what breaks.
