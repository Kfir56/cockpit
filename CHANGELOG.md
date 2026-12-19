# Changelog

All notable changes to cockpit. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 0.6.1

### Fixed
- Popups with a key (budget alerts, break reminders, limit and context alerts, new records and achievements, and the confirmations after switching a model or mode, pinning a skill or setting a percent) were silently refused by Claude Code. They now show as one line on the bar by the prompt.
- Back to defaults (Settings) now asks first, with a second click. The armed button resets when Settings reopens. It now also keeps your pinned skills and hidden modes (it used to clear the pins).
- `/band reset` keeps your pinned skills and hidden modes. `/band reset all` clears everything.

### Changed
- Removed the unused `extraChips` setting. Old saved settings still load.
- `/band hide` and the other messages now say "Band".
- Typing suggestions are worked out once per pause.

### Added
- Tests for budget popups, the break reminder and `/band stats`.
- The Updates pane links to this changelog when a cockpit update is waiting.
- CI checks and README sections for uninstalling and for a band that does not show.

## 0.6.0
- Updates chip and pane: newer Claude Code and cockpit versions, with the command to update.

## 0.5.0
- `/cockpit:recap`: the session recap as plain text, also in cloud sessions and claude.ai project threads.

## 0.1.0 – 0.4.0
- First releases: the band above the prompt with usage meters, skill suggestions while you type, what changed, risk warnings, saved prompts and the session recap. These versions were not published one by one, so they are listed together.
