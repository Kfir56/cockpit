// Every user setting, its default, and how a stored value is read back.
// Defaults are calm: the useful chips on, popups that can nag off.

import type { CardSection, Chip, Prefs } from '../types'

export const CHIPS: Chip[] = ['limits', 'model', 'git', 'turn', 'time', 'counts', 'cache', 'streak', 'cost', 'modes', 'changes', 'risk', 'updates']

export const CHIP_SHORT: Record<Chip, string> = {
  limits: 'Limits',
  model: 'Model',
  git: 'Git',
  turn: 'Timer',
  time: 'Time',
  counts: 'Counts',
  cache: 'Cache',
  streak: 'Streak',
  cost: 'Cost',
  modes: 'Modes',
  changes: 'Changes',
  risk: 'Risk',
  updates: 'Updates',
}

export const CARD_SECTIONS: CardSection[] = ['context', 'limits', 'cache', 'session', 'today', 'streak', 'connected']

export const CARD_LABELS: Record<CardSection, string> = {
  context: 'Context',
  limits: 'Limits',
  cache: 'Cache',
  session: 'Session',
  today: 'Today',
  streak: 'Streak',
  connected: 'Your setup',
}

/** Every risk warning the band can raise, by the label it shows. */
export const RISK_LABELS = [
  'force push',
  'git push',
  'git reset --hard',
  'recursive delete',
  'deploy',
  'npm publish',
  'drops data',
  'edits .env',
  'bypass permissions on',
]

export const DEFAULT_PREFS: Prefs = {
  isHidden: false,
  // Balanced preset (see presets.ts, a test keeps the two in step).
  off: ['time', 'counts', 'streak', 'cost', 'modes'],
  alerts: true,
  ctxAlert: 85,
  limitAlert: 90,
  suggest: true,
  promptHints: true,
  celebrate: false,
  breakReminder: false,
  breakMinutes: 90,
  budget: 0,
  compact: false,
  meters: 'bar',
  maxSkills: 3,
  maxConnectors: 2,
  cardOff: [],
  riskOff: ['git push'],
  hiddenModes: [],
  pinned: [],
  rows: 2,
  modelHint: true,
  preset: 'balanced',
}

/** Settings back to defaults. Pinned skills and hidden modes stay unless `all`. */
export function resetPrefs(p: Prefs, all: boolean): Prefs {
  return all ? DEFAULT_PREFS : { ...DEFAULT_PREFS, pinned: p.pinned, hiddenModes: p.hiddenModes }
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
const strings = (v: unknown, fallback: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : fallback)

/** Reads any stored prefs, from any earlier version, into the current shape. */
export function normalizePrefs(raw: unknown, d: Prefs = DEFAULT_PREFS): Prefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    isHidden: bool(r.isHidden, d.isHidden),
    off: Array.isArray(r.off) ? (r.off.filter(c => CHIPS.includes(c as Chip)) as Chip[]) : d.off,
    alerts: bool(r.alerts, d.alerts),
    ctxAlert: num(r.ctxAlert, d.ctxAlert),
    limitAlert: num(r.limitAlert, d.limitAlert),
    suggest: bool(r.suggest, d.suggest),
    promptHints: bool(r.promptHints, d.promptHints),
    celebrate: bool(r.celebrate, d.celebrate),
    breakReminder: bool(r.breakReminder, d.breakReminder),
    breakMinutes: num(r.breakMinutes, d.breakMinutes),
    budget: num(r.budget, d.budget),
    compact: bool(r.compact, d.compact),
    meters: r.meters === 'number' ? 'number' : 'bar',
    maxSkills: num(r.maxSkills, d.maxSkills),
    maxConnectors: num(r.maxConnectors, d.maxConnectors),
    cardOff: strings(r.cardOff, d.cardOff).filter(x => CARD_SECTIONS.includes(x as CardSection)) as CardSection[],
    riskOff: strings(r.riskOff, d.riskOff),
    hiddenModes: strings(r.hiddenModes, d.hiddenModes),
    pinned: strings(r.pinned, d.pinned),
    rows: r.rows === 1 ? 1 : 2,
    modelHint: bool(r.modelHint, d.modelHint),
    preset: r.preset === 'minimal' || r.preset === 'balanced' || r.preset === 'everything' ? r.preset : 'custom',
  }
}
