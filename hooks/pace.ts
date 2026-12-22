// How a limit's use compares with the clock, and when the weekly one fills.

import type { Limit } from '../types'

const DAY_MIN = 1440
const WEEK_MIN = 7 * DAY_MIN

/**
 * Minutes until the weekly limit fills at the average pace since its window
 * opened, so one busy evening does not raise it. Undefined when it would reset
 * first, on the first day, and under half used.
 */
export function weekForecast(l: Limit, t: number): number | undefined {
  const left = l.resetsAt ? (Date.parse(l.resetsAt) - t) / 60000 : NaN
  const gone = WEEK_MIN - left
  if (!(left > 0) || gone < DAY_MIN || l.percent < 50 || l.percent >= 100) return undefined
  const mins = (100 - l.percent) / (l.percent / gone)
  return mins < left ? mins : undefined
}

const WINDOW_MIN: Record<string, number> = { five_hour: 300, seven_day: WEEK_MIN }

/**
 * Points of a limit used beyond an even pace: 40% used with 30% of the window
 * gone is 10. Undefined under 10, and in the first tenth of the window, where
 * one prompt already looks fast.
 */
export function aheadOfClock(l: Limit, t: number): number | undefined {
  const size = WINDOW_MIN[l.kind]
  const left = l.resetsAt ? (Date.parse(l.resetsAt) - t) / 60000 : NaN
  if (!size || !(left > 0)) return undefined
  const gone = ((size - left) / size) * 100
  const ahead = Math.round(l.percent - gone)
  return gone >= 10 && l.percent < 100 && ahead >= 10 ? ahead : undefined
}
