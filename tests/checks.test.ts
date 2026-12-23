// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { endOf, isCode, isTestRun } from '../hooks/checks'

test('test runs are told from other commands', () => {
  for (const c of ['npm test', 'npm run test:unit', 'npm --prefix app test', 'cd app && npx vitest run', 'pnpm --filter web test', 'yarn jest', 'uv run pytest -q', 'python -m pytest', 'python3.12 manage.py test', 'go test ./...', 'cargo test', 'dotnet test', './gradlew :app:test', 'CI=1 npm test 2>&1 | tail -20', 'claude plugin test .', 'npx playwright test'])
    expect([c, isTestRun(c)]).toEqual([c, true])
  for (const c of ['npm install', 'npm run build', 'git commit -m "run npm test"', 'grep -r pytest .', 'cat test.log', 'npx jest --version', 'npm install test', undefined])
    expect([c, isTestRun(c)]).toEqual([c, false])
})

test('the exit code counts only when the test is the whole command', () => {
  expect(endOf('npm test', false, '')).toBe('passed')
  expect(endOf('cd app && npm test 2>&1', true, '')).toBe('failed')
  // The pipe hides a failing exit code.
  expect(endOf('npm test 2>&1 | tail -5', false, 'Tests: 1 failed, 5 passed, 6 total')).toBe('failed')
  expect(endOf('npm test | tail -5', false, 'Tests: 6 passed, 0 failed')).toBe('passed')
  expect(endOf('npm test | tail -1', false, 'Time: 2 s')).toBe('unclear')
  expect(endOf('node --test | tail', false, 'ℹ pass 5\nℹ fail 2')).toBe('failed')
  expect(endOf('node --test | tail', false, 'ℹ pass 5\nℹ fail 0')).toBe('passed')
  // The push failed, not the tests.
  expect(endOf('pytest && git push', true, '12 passed in 1.2s\nerror: failed to push some refs')).toBe('passed')
  expect(endOf('npm test', true, 'Command timed out after 2m')).toBe('unclear')
})

test('only code asks for tests', () => {
  expect(['a.ts', 'b.tsx', 'c.py', 'd.mjs'].every(isCode)).toBe(true)
  expect(['README.md', 'a.png', 'x.json'].some(isCode)).toBe(false)
})
