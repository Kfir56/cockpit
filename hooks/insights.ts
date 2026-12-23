// Where the usage went: the last 7 days by day, project folder and model.

import type { Day, DaySpend, Limit } from '../types'

const WEEK_MS = 7 * 86_400_000

/** Adds what a session cost since the last count to a day, under its model and its folder. */
export function addSpend(day: DaySpend | undefined, usd: number, model: string, project: string): DaySpend {
  const plus = (o: Record<string, number> = {}, key: string) => ({ ...o, [key]: (o[key] ?? 0) + usd })
  return { models: plus(day?.models, model), projects: plus(day?.projects, project) }
}

export type Share = { name: string; usd: number; percent: number }
export type Insights = {
  days: { key: string; usd: number; mins: number }[]
  usd: number
  mins: number
  /** Change against the 7 days before, in percent; undefined when those had no use. */
  change?: number
  models: Share[]
  projects: Share[]
  /** The first of these days that has models and projects, when earlier ones were not counted that way. */
  since?: string
}

/** Biggest first; past `max` the small ones become one "other" line. */
function shares(all: Record<string, number>[], max = 5): Share[] {
  const sum: Record<string, number> = {}
  for (const o of all) for (const [name, v] of Object.entries(o)) sum[name] = (sum[name] ?? 0) + v
  const total = Object.values(sum).reduce((a, b) => a + b, 0)
  if (!(total > 0)) return []
  const list = Object.entries(sum).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const rest = list.slice(max).reduce((a, [, v]) => a + v, 0)
  return [...list.slice(0, max), ...(rest > 0 ? [['other', rest] as [string, number]] : [])].map(([name, v]) => ({ name, usd: v, percent: Math.round((v / total) * 100) }))
}

/** `keys` are the last 14 day keys, oldest first. */
export function insightsOf(days: Record<string, Day>, spend: Record<string, DaySpend>, keys: string[]): Insights {
  const week = keys.slice(-7)
  const list = week.map(key => ({ key, usd: days[key]?.usd ?? 0, mins: Math.min(days[key]?.mins ?? 0, 1440) })) // an old version could save more than a day
  const usd = list.reduce((a, d) => a + d.usd, 0)
  const before = keys.slice(0, -7).reduce((a, key) => a + (days[key]?.usd ?? 0), 0)
  const counted = week.filter(key => spend[key])
  const firstUsed = list.find(d => d.usd > 0)?.key
  return {
    days: list,
    usd,
    mins: list.reduce((a, d) => a + d.mins, 0),
    change: before >= 0.01 ? Math.round(((usd - before) / before) * 100) : undefined,
    models: shares(counted.map(key => spend[key]!.models)),
    projects: shares(counted.map(key => spend[key]!.projects)),
    since: counted[0] && firstUsed && counted[0] > firstUsed ? counted[0] : undefined,
  }
}

/** Percent of the weekly limit used by its reset, at the average pace so far; undefined on its first day. */
export function weekEndsAt(l: Limit | undefined, t: number): number | undefined {
  const left = l?.resetsAt ? Date.parse(l.resetsAt) - t : NaN
  const gone = WEEK_MS - left
  return l && left > 0 && gone >= WEEK_MS / 7 ? Math.round((l.percent / gone) * WEEK_MS) : undefined
}
