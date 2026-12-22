# Contributing

Thanks for helping. Small fixes can go straight to a pull request. For a new chip or setting, open an
issue first, because the band is kept short on purpose.

## Run it from a folder

```
git clone https://github.com/Kfir56/cockpit
claude --plugin-dir ./cockpit
```

Saving a file reloads the band in that session. If you also have cockpit installed, disable the
installed copy first, or two bands will share the same saved settings.

## Where things are

| Path | What it holds |
| --- | --- |
| `hooks/register.tsx` | The band, the panes, the `/band` command and every hook |
| `hooks/prefs.ts`, `hooks/presets.ts` | Settings, their defaults and the presets |
| `hooks/risk.ts` | Which commands get a warning |
| `hooks/suggest.ts`, `hooks/advice.ts`, `hooks/fit.ts` | Skill suggestions, prompt tips and the model hint |
| `tests/` | Tests. They need no sign-in and no network |

## Before you open a pull request

```
claude plugin test .
claude plugin validate .
npx -y -p typescript tsc -p .claude-plugin/types/tsconfig.json --noEmit
```

Claude Code writes the types for the last one when you run it with `--plugin-dir`. GitHub runs all
three on every pull request.

- Add or update a test for each behaviour you change.
- Keep the names of saved settings, so people's settings carry over.
- Write what people read in plain words, and update `README.md` when it changes.
- Title the pull request like `feat: add pin search` or `fix: day streak`.

## Security

Please don't write the details of a security problem in a public issue. Open one that only asks for a
private way to reach the maintainer, and send the details there.
