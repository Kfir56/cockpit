// Whether Claude really ran the tests, and how they ended. Read from the
// command and its output, never from what Claude says about it.

import { nameOf, parse, unwrap } from './risk'

/** 'none': code changed and no test ran after it. 'unclear': tests ran, but the command hid how they ended. */
export type Tested = 'none' | 'passed' | 'failed' | 'unclear'

const CODE = /\.(m|c)?[jt]sx?$|\.(py|go|rs|java|kts?|cs|cc|cpp|cxx|c|h|hpp|rb|php|swift|scala|vue|svelte|dart|exs?|lua)$/i
/** Whether a changed file is code, so a change to notes or pictures asks for no tests. */
export const isCode = (path: string) => CODE.test(path)

const RUNNERS = new Set(['jest', 'vitest', 'pytest', 'mocha', 'ava', 'rspec', 'phpunit', 'pest', 'tox', 'ctest'])
const PACKAGE = new Set(['npm', 'pnpm', 'yarn', 'bun'])
/** Options of the package managers that take a value. */
const TAKES_VALUE = new Set(['--prefix', '--dir', '-C', '--cwd', '--filter', '-F', '-w', '--workspace'])

function isTestPart(words: string[]): boolean {
  const [program = '', ...args] = unwrap(words)
  const name = nameOf(program)
  if (args.some(a => a === '--help' || a === '--version')) return false
  if (RUNNERS.has(name)) return true
  const verbs = args.filter((a, i) => !a.startsWith('-') && !TAKES_VALUE.has(args[i - 1] ?? ''))
  if (PACKAGE.has(name)) {
    const verb = verbs[0] === 'run' || verbs[0] === 'run-script' ? verbs[1] : verbs[0]
    return /^(t|tst|test|e2e)([:.-]|$)/.test(verb ?? '') || (name !== 'npm' && RUNNERS.has(verb ?? ''))
  }
  // Runners started by another tool: uv run pytest, bundle exec rspec.
  if (/^(uv|poetry|pipenv|bundle)$/.test(name)) return /^(run|exec)$/.test(args[0] ?? '') && isTestPart(args.slice(1))
  if (/^(python[\d.]*|py)$/.test(name)) return (args[0] === '-m' && /^(pytest|unittest)$/.test(args[1] ?? '')) || (/manage\.py$/.test(args[0] ?? '') && args[1] === 'test')
  if (name === 'node') return args.includes('--test')
  if (/^(mvnw?|gradlew?|gradlew\.bat)$/.test(name)) return verbs.some(v => /(^|:)(test|verify|check)$/.test(v))
  if (name === 'cargo') return verbs[0] === 'test' || verbs[0] === 'nextest'
  if (/^(playwright|cypress)$/.test(name)) return verbs[0] === 'test' || verbs[0] === 'run'
  if (name === 'claude') return verbs[0] === 'plugin' && verbs[1] === 'test'
  return /^(go|dotnet|make|deno|swift|flutter|dart|mix|rails|php)$/.test(name) && verbs[0] === 'test'
}

// 2>&1 is no end of a command.
const partsOf = (command: string) => parse(command.replace(/\d?>&\d/g, '')).parts.filter(p => nameOf(p[0] ?? '') !== 'cd')

export const isTestRun = (command: unknown): command is string => typeof command === 'string' && partsOf(command).some(isTestPart)

const FAILS = /\b[1-9]\d* (failed|failing|failures?)\b|\b(fail|failed|failures|errors)[:= ] *[1-9]|^(FAIL|FAILED|--- FAIL)\b|test result: FAILED/im
const PASSES = /\b[1-9]\d* (passed|passing|tests? passed)\b|\b(passed|pass)[: ] *[1-9]|^(ok|PASS)\b|^OK$|test result: ok|BUILD SUCCESS/im

/**
 * How a test run ended. The exit code decides when the test is the whole command. Beside others
 * (`npm test | tail`, `npm test; git status`) it belongs to another command, so the output decides.
 */
export function endOf(command: string, isError: boolean, output: string): Tested {
  if (/\b(timed out|interrupted)\b/i.test(output) && isError) return 'unclear'
  if (partsOf(command).length === 1) return isError ? 'failed' : 'passed'
  return FAILS.test(output) ? 'failed' : PASSES.test(output) ? 'passed' : 'unclear'
}

export const TESTED_SHORT: Record<Tested, string> = { none: 'not tested', passed: 'tests passed', failed: 'tests failed', unclear: 'test result unclear' }
export const TESTED_HELP: Record<Tested, string> = {
  none: 'No tests ran after the last code change.',
  passed: 'Tests ran after the last code change and passed. It may have been only some of them.',
  failed: 'The last test run failed.',
  unclear: 'Tests ran, but the command hid how they ended.',
}
