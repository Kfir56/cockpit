# Cockpit

A Claude Code mod: a band above the prompt. Public repo: https://github.com/Kfir56/cockpit

## This folder is the only copy

- The mod loads from this folder through `CLAUDE_CODE_PLUGIN_DIRS` in `~/.claude/settings.json`. Saving a file reloads it in a running session.
- Never create a second copy in `~/.claude/dev-mods/`. Two copies load as two plugins and fight over the same saved values.
- The plugin name is `cockpit`. Never rename it: saved settings and totals are keyed by the name, and names starting with `claude-` are refused.

## Files

- `hooks/register.tsx`: the band, panes, `/band` command and every hook.
- `hooks/prefs.ts`: settings shape and defaults. `hooks/suggest.ts`: skill and connector suggestions. `hooks/fit.ts`: model pick. `hooks/risk.ts`: risk rules.
- `types/index.d.ts`: the `$.state` contract. Every atom the module uses is declared here.
- `tests/band.test.tsx`: tests. `.claude-plugin/plugin.json`: manifest. `.claude-plugin/marketplace.json`: makes the repo installable.
- `.claude-plugin/types/` is written by the engine and ignored by git.

## Workflow

1. Before a change: `git pull`, then work on a branch (`git switch -c <short-name>`) for anything bigger than a small fix.
2. Read settings with `getPrefs($)`, write them with `savePrefs($, next)`. A new pref needs a default in `DEFAULT_PREFS` and a line in `normalizePrefs`, so old saved settings still load.
3. After a change, all three must pass:
   ```
   claude plugin test .
   claude plugin validate .
   npx -y -p typescript tsc -p .claude-plugin/types/tsconfig.json --noEmit
   ```
   GitHub also runs `.github/check-mod-code.cjs`: the plugin directory accepts only plain `$` calls (`const x = await $.a.b(...)`, no `.catch` chained on it).
4. Add or update a test for each behaviour you change.
5. For each release (0.x.y), bump `version` in `.claude-plugin/plugin.json` and `COCKPIT_VERSION` in `hooks/updates.ts`, add the version to `CHANGELOG.md`, and update `README.md` when what the user sees changes.
6. Commit with a short message, then push. Never force-push `main`.
7. Never commit secrets, personal paths or data. The repo is public.
