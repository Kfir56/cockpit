// The person's own arrangement: the order of the chips, and a setup as one line of text to carry elsewhere.

import type { Chip, Prefs } from '../types'
import { CHIPS, DEFAULT_PREFS, normalizePrefs } from './prefs'

/** The order the band draws when nobody arranged it: meters, then safety, then the rest. */
const BAND_ORDER: Chip[] = ['context', 'limits', 'cache', 'risk', 'tasks', 'agents', 'changes', 'git', 'turn', 'updates', 'model', 'modes', 'time', 'counts', 'streak', 'weather', 'pet', 'cost']

/** Every chip once: the person's order first, then any it does not name (a chip added in a later version). */
export function fullOrder(order: Chip[]): Chip[] {
  return [...new Set([...order, ...BAND_ORDER, ...CHIPS])]
}

/** Moves a chip one place among the ones that are on; the hidden ones keep their places. */
export function moveChip(order: Chip[], off: Chip[], chip: Chip, step: -1 | 1): Chip[] {
  const all = fullOrder(order)
  const shown = all.filter(c => !off.includes(c))
  const other = shown[shown.indexOf(chip) + step]
  if (!shown.includes(chip) || !other) return all
  return all.map(c => (c === chip ? other : c === other ? chip : c))
}

/**
 * Never part of a shared setup: what Claude is told to load (pins), the risk warnings and the automatic model
 * choice, so a setup from someone else can't put words in a prompt, turn a warning off or spend more. The town is private.
 */
const OWN = ['pinned', 'hiddenModes', 'riskOff', 'riskAsk', 'isHidden', 'isFolded', 'autoModel', 'autoModels', 'autoEffort', 'weatherPlace', 'custom'] as const satisfies readonly (keyof Prefs)[]
const isShared = (key: string) => !(OWN as readonly string[]).includes(key)

const TAG = 'cockpit-setup'

/** Only what differs from a new install, so the line stays short. */
export function setupText(p: Prefs): string {
  const own = Object.entries(p).filter(([key, v]) => isShared(key) && JSON.stringify(v) !== JSON.stringify(DEFAULT_PREFS[key as keyof Prefs]))
  return `${TAG} ${JSON.stringify(Object.fromEntries(own))}`
}

/** The settings a pasted setup asks for, on top of the person's own pins and risk warnings; undefined when it is not one. */
export function readSetup(text: string, p: Prefs): Prefs | undefined {
  const at = text.indexOf(TAG)
  if (at < 0) return undefined
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(at + TAG.length, text.lastIndexOf('}') + 1))
  } catch {
    return undefined
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const shared = Object.fromEntries(Object.entries(raw).filter(([key]) => isShared(key)))
  const own = Object.fromEntries(OWN.map(key => [key, p[key]]))
  return normalizePrefs({ ...DEFAULT_PREFS, ...shared, ...own })
}
