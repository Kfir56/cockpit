---
name: recap
description: Recap this session in plain words - what was asked, what changed, and what is still open. Use when the person types /cockpit:recap or asks for a session recap where the cockpit band is not shown, such as a cloud session or a project thread.
---

# Session recap

A text version of cockpit's `/band recap` pane. It needs no hooks, so it also works
where the band can't show, such as cloud sessions and project threads. It only sees
this session: saved totals, streaks and records stay with the band on the person's
own computer.

Write the recap from what this conversation already shows. Run only the commands
below, and skip any that fail.

1. **Asked**: each request the person made in this session, one short line each, oldest first.
2. **Changed**: if the working folder is a git repository, run `git status --short` and
   `git diff --stat HEAD`, and list the files edited with their added and removed line
   counts. Name the branch and any commits or pull requests made in this session.
3. **Skills and tools**: the skills used in this session, by name.
4. **Still open**: anything not finished: open items on your task list, failing checks,
   questions waiting on the person, uncommitted work. Say "Nothing open" when that is true.

Keep it short: four headed lists, no preamble, and no advice unless something is at
risk, such as uncommitted work in a cloud session that will be reclaimed.
