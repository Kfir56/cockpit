// When the weekly limit fills, at this week's average pace.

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
