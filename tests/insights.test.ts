// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { addSpend, insightsOf, weekEndsAt } from '../hooks/insights'

const keys = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)

test('insights compare the week with the one before and share it out', () => {
  let day = addSpend(undefined, 3, 'Opus 5.6', 'shop')
  day = addSpend(day, 1, 'Sonnet 5.6', 'blog')
  const x = insightsOf({ '2026-12-03': { usd: 8, mins: 60 }, '2026-12-10': { usd: 2, mins: 30 }, '2026-12-14': { usd: 4, mins: 50 } }, { '2026-12-14': day }, keys)
  expect(x.usd).toBe(6)
  expect(x.mins).toBe(80)
  expect(x.change).toBe(-25)
  expect(x.models).toEqual([{ name: 'Opus 5.6', usd: 3, percent: 75 }, { name: 'Sonnet 5.6', usd: 1, percent: 25 }])
  expect(x.projects[0].name).toBe('shop')
  // The 10th had use before projects were counted.
  expect(x.since).toBe('2026-12-14')
})

test('helper agents get their own share, counted only from the days that split it', () => {
  const old = { models: { 'Opus 5.6': 5 }, projects: { shop: 5 } }
  const days = { '2026-12-13': { usd: 5, mins: 1 }, '2026-12-14': { usd: 4, mins: 1 } }
  // The agent's figure came first, the session's own at the next count.
  const day = addSpend(addSpend(undefined, 0, 'Opus 5.6', 'shop', 3), 4, 'Opus 5.6', 'shop')
  const x = insightsOf(days, { '2026-12-13': old, '2026-12-14': day }, keys)
  expect(x.who).toEqual([{ name: 'agents', usd: 3, percent: 75 }, { name: 'chat', usd: 1, percent: 25 }])
  expect(x.whoSince).toBe('2026-12-14')
  expect(x.since).toBe(undefined)
  // No agents, no split to show.
  expect(insightsOf(days, { '2026-12-14': addSpend(undefined, 4, 'Opus 5.6', 'shop') }, keys).who).toEqual([])
})

test('small projects become one line, and an empty week has none', () => {
  const projects = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`p${i}`, 8 - i]))
  const x = insightsOf({ '2026-12-14': { usd: 36, mins: 1 } }, { '2026-12-14': { models: {}, projects } }, keys)
  expect(x.projects.map(p => p.name)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'other'])
  expect(x.change).toBe(undefined)
  expect(insightsOf({}, {}, keys).models).toEqual([])
})

test('the weekly limit is projected to its reset, but not on the first day', () => {
  const t = Date.parse('2026-12-14T12:00:00Z')
  const inDays = (n: number) => new Date(t + n * 86_400_000).toISOString()
  expect(weekEndsAt({ kind: 'seven_day', percent: 40, resetsAt: inDays(3.5) }, t)).toBe(80)
  expect(weekEndsAt({ kind: 'seven_day', percent: 10, resetsAt: inDays(6.5) }, t)).toBe(undefined)
  expect(weekEndsAt(undefined, t)).toBe(undefined)
})
