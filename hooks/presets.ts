// Presets: one click sets the chips, rows, details card and typing helpers.
// Also decides what an existing user sees the first time this version loads.

import type { Chip, Prefs } from '../types'
import { CHIPS, DEFAULT_PREFS, normalizePrefs } from './prefs'

export type PresetName = 'minimal' | 'balanced' | 'everything'

type PresetKeys = 'off' | 'rows' | 'cardOff' | 'suggest' | 'promptHints' | 'modelHint'

const except = (shown: Chip[]): Chip[] => CHIPS.filter(c => !shown.includes(c))

export const PRESETS: Record<PresetName, Pick<Prefs, PresetKeys>> = {
  minimal: {
    off: except(['context', 'limits', 'risk', 'updates']),
    rows: 1,
    cardOff: ['connected', 'streak'],
    suggest: false,
    promptHints: false,
    modelHint: false,
  },
  balanced: {
    off: except(['context', 'limits', 'model', 'changes', 'turn', 'cache', 'git', 'risk', 'updates', 'agents', 'tasks']),
    rows: 2,
    cardOff: [],
    suggest: true,
    promptHints: true,
    modelHint: true,
  },
  everything: { off: [], rows: 2, cardOff: [], suggest: true, promptHints: true, modelHint: true },
}

const PRESET_KEYS = Object.keys(PRESETS.balanced) as PresetKeys[]

/** 0.6.0's defaults, exactly, so an existing user's band does not change on update. */
export const V060_DEFAULTS: Prefs = Object.freeze({
  isHidden: false,
  off: Object.freeze(['streak', 'counts', 'weather', 'pet']) as unknown as Chip[],
  alerts: true,
  ctxAlert: 85,
  limitAlert: 90,
  suggest: true,
  popular: true,
  oneHint: true,
  promptHints: true,
  celebrate: false,
  breakReminder: false,
  breakMinutes: 90,
  budget: 0,
  agentAlert: 2,
  keepRules: true,
  autoCompact: 0,
  compact: false,
  meters: 'bar',
  maxSkills: 3,
  maxConnectors: 2,
  cardOff: Object.freeze([]) as unknown as Prefs['cardOff'],
  riskOff: Object.freeze(['git push']) as unknown as string[],
  riskAsk: false,
  hiddenModes: Object.freeze([]) as unknown as string[],
  pinned: Object.freeze([]) as unknown as string[],
  order: Object.freeze([]) as unknown as Chip[],
  warnAt: 60,
  badAt: 85,
  rows: 2,
  modelHint: true,
  preset: 'custom',
  theme: 'default',
  style: 'classic',
  soundAsk: false,
  soundDone: false,
  soundAfter: 30,
  sound: 'chime',
  autoModel: false,
  autoModels: Object.freeze(['haiku', 'sonnet', 'opus']) as unknown as Prefs['autoModels'],
  autoEffort: true,
  tasksAs: 'line',
  agentLines: 0,
  isFolded: false,
  foldKey: 'f',
  weatherPlace: '',
  weatherUnit: 'c',
  petKind: 'cat',
  petName: '',
  custom: null,
})

export function applyPreset(p: Prefs, name: PresetName): Prefs {
  const v = PRESETS[name]
  const { off, rows, cardOff, suggest, promptHints, modelHint } = p
  const custom = p.preset === 'custom' ? { off, rows, cardOff, suggest, promptHints, modelHint } : p.custom
  return { ...p, off: [...v.off], rows: v.rows, cardOff: [...v.cardOff], suggest: v.suggest, promptHints: v.promptHints, modelHint: v.modelHint, preset: name, custom }
}

/** Back to the arrangement a preset replaced. */
export function applyCustom(p: Prefs): Prefs {
  return p.preset === 'custom' || !p.custom ? p : { ...p, ...p.custom, preset: 'custom' }
}

/** Merges a change. Touching a preset setting by hand makes the preset Custom. */
export function withPatch(p: Prefs, patch: Partial<Prefs>): Prefs {
  const patched = { ...p, ...patch }
  return PRESET_KEYS.some(k => k in patch) && !('preset' in patch) ? { ...patched, preset: 'custom' } : patched
}

/**
 * The prefs a session starts with. Stored prefs are kept as they are. With none
 * stored, someone who has any cockpit data keeps the 0.6.0 look; a brand-new
 * install starts on Balanced. `isNew` tells the caller a migration should be saved.
 */
export function startingPrefs(stored: unknown, hasHistory: boolean): { prefs: Prefs; isNew: boolean } {
  if (stored && typeof stored === 'object') return { prefs: normalizePrefs(stored, V060_DEFAULTS), isNew: false }
  if (hasHistory) return { prefs: normalizePrefs({}, V060_DEFAULTS), isNew: true }
  return { prefs: DEFAULT_PREFS, isNew: true }
}
