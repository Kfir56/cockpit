// Every user setting, its default, and how a stored value is read back.
// Defaults are calm: the useful chips on, popups that can nag off.

import type { CardSection, Chip, Prefs } from '../types'
import { PETS, PICKABLE, SOUNDS } from './extras'

export const CHIPS: Chip[] = ['context', 'limits', 'model', 'git', 'turn', 'time', 'counts', 'cache', 'streak', 'cost', 'modes', 'changes', 'risk', 'updates', 'agents', 'tasks', 'weather', 'pet']

export const CHIP_SHORT: Record<Chip, string> = {
  context: 'Context',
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
  agents: 'Agents',
  tasks: 'Tasks',
  weather: 'Weather',
  pet: 'Pet',
}

/** One plain sentence per chip, shown in Settings and in the README. */
export const CHIP_HELP: Record<Chip, string> = {
  context: 'Context: how full the conversation is. Plain is fine, orange from 60%, red from 85% (your own levels: Look). From 80% a Compact button appears: it shrinks the conversation to make room.',
  limits: 'Limits: how much of your 5-hour and weekly usage is spent. Orange from 60%, red from 85%, when each resets, and a warning when you are ahead of an even pace or will run out. It shows – until Claude first replies, and stays – with an API key, which has no such limits.',
  model: 'Model: the model and thinking level this session uses. Click it to switch. In a terminal the switch also becomes your default for new sessions.',
  git: 'Git: the branch you are on and how many lines are uncommitted. Hidden outside a git folder.',
  turn: 'Timer: "Working" counts up while Claude answers; "Last reply" is how long the last answer took.',
  time: 'Time: "Session" is how long this session has been open.',
  counts: 'Counts: prompts sent, tools Claude ran and files it touched in this session. A count shows once it is above zero.',
  cache: "Cache: replies are cheaper and faster while it's warm. Orange means it's about to cool. Once cold, it shows how many tokens the next reply rereads.",
  streak: 'Streak: how many days in a row you have used Claude.',
  cost: 'Cost: what this session has cost so far, in dollars at API prices, and what the last prompt added. On a Pro or Max plan it is an estimate, not a bill.',
  modes: 'Modes: modes that plugins add (like caveman). A filled dot is on. Click one to switch it.',
  changes: 'Changes: the files Claude edited in its last turn, and how many uncommitted lines they hold. After a code change it also says if tests ran since, read from the commands and not from what Claude says. Click it to see them.',
  risk: 'Risk: a red warning when Claude does something hard to undo, like a force push or a recursive delete. Most warnings clear on your next prompt; "bypass permissions on" stays while that mode is on, checked at each prompt. The ✕ hides a warning until a new risky action (for bypass, until the mode changes).',
  updates: 'Updates: shows when a newer Claude Code or cockpit is out. Red means Claude Code is too old for the band.',
  agents: 'Agents: how many helper agents are working for Claude right now. Click it to see what each one does. Hidden when none are.',
  tasks: "Tasks: how far Claude is on its own task list, and what it does now. Click it to see the list. Hidden when Claude made no list.",
  weather: 'Weather: the weather in a town you type in Settings, Extras. Nothing is asked until you type one.',
  pet: 'Pet: a small animal that shows how the session goes: it watches Claude work, asks when Claude waits for you, worries when something is red and sleeps when nothing happens.',
}

/** The chips as Settings lists them at the top: the ones people check most come first. */
export const CHIP_ORDER: Chip[] = ['context', 'limits', 'model', 'risk', 'changes', 'tasks', 'agents', 'git', 'turn', 'cache', 'cost', 'updates', 'modes', 'time', 'counts', 'streak', 'weather', 'pet']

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
  'discards changes',
  'skips commit checks',
  'recursive delete',
  'deploy',
  'deletes cloud resources',
  'npm publish',
  'drops data',
  'edits .env',
  'runs a downloaded script',
  'chmod 777',
  'bypass permissions on',
]

export const DEFAULT_PREFS: Prefs = {
  isHidden: false,
  // Balanced preset (see presets.ts, a test keeps the two in step).
  off: ['time', 'counts', 'streak', 'cost', 'modes', 'weather', 'pet'],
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
  cardOff: [],
  riskOff: ['git push'],
  riskAsk: false,
  hiddenModes: [],
  pinned: [],
  order: [],
  warnAt: 60,
  badAt: 85,
  rows: 2,
  modelHint: true,
  preset: 'balanced',
  theme: 'default',
  style: 'classic',
  soundAsk: false,
  soundDone: false,
  soundAfter: 30,
  sound: 'chime',
  autoModel: false,
  autoModels: ['haiku', 'sonnet', 'opus'],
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
}

const STYLES: Prefs['style'][] = ['classic', 'flight', 'quiet', 'rows', 'panel', 'fuel', 'dots', 'blocks']

/** Settings back to defaults. Pinned skills and hidden modes stay unless `all`. */
export function resetPrefs(p: Prefs, all: boolean): Prefs {
  return all ? DEFAULT_PREFS : { ...DEFAULT_PREFS, pinned: p.pinned, hiddenModes: p.hiddenModes }
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
/** One line of text, cut to a length. */
const short = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
const strings = (v: unknown, fallback: string[]) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : fallback)

/** Settings saved before 0.37.0 don't know its chips: the band stays as it was, so Weather and Pet start off, and Tasks too in Minimal. */
function readOff(r: Record<string, unknown>, d: Prefs): Chip[] {
  if (!Array.isArray(r.off)) return d.off
  const off = r.off.filter(c => CHIPS.includes(c as Chip)) as Chip[]
  if (r.petKind !== undefined || r.preset === 'everything') return off
  return [...new Set<Chip>([...off, ...(r.preset === 'minimal' ? (['tasks'] as const) : []), 'weather', 'pet'])]
}

/** The kept arrangement, each value checked the same way as the live one. */
function readLook(raw: object, d: Prefs): Prefs['custom'] {
  const { off, rows, cardOff, suggest, promptHints, modelHint } = normalizePrefs({ ...raw, custom: null }, d)
  return { off, rows, cardOff, suggest, promptHints, modelHint }
}

/** Reads any stored prefs, from any earlier version, into the current shape. */
export function normalizePrefs(raw: unknown, d: Prefs = DEFAULT_PREFS): Prefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const badAt = Math.max(6, Math.min(num(r.badAt, DEFAULT_PREFS.badAt), 100))
  return {
    isHidden: bool(r.isHidden, d.isHidden),
    off: readOff(r, d),
    alerts: bool(r.alerts, d.alerts),
    ctxAlert: num(r.ctxAlert, d.ctxAlert),
    limitAlert: num(r.limitAlert, d.limitAlert),
    suggest: bool(r.suggest, d.suggest),
    popular: bool(r.popular, d.popular),
    oneHint: bool(r.oneHint, d.oneHint),
    promptHints: bool(r.promptHints, d.promptHints),
    celebrate: bool(r.celebrate, d.celebrate),
    breakReminder: bool(r.breakReminder, d.breakReminder),
    breakMinutes: num(r.breakMinutes, d.breakMinutes),
    budget: num(r.budget, d.budget),
    agentAlert: num(r.agentAlert, d.agentAlert),
    keepRules: bool(r.keepRules, d.keepRules),
    autoCompact: num(r.autoCompact, d.autoCompact),
    compact: bool(r.compact, d.compact),
    meters: r.meters === 'number' ? 'number' : 'bar',
    maxSkills: num(r.maxSkills, d.maxSkills),
    maxConnectors: num(r.maxConnectors, d.maxConnectors),
    cardOff: strings(r.cardOff, d.cardOff).filter(x => CARD_SECTIONS.includes(x as CardSection)) as CardSection[],
    riskOff: strings(r.riskOff, d.riskOff),
    riskAsk: bool(r.riskAsk, d.riskAsk),
    hiddenModes: strings(r.hiddenModes, d.hiddenModes),
    pinned: strings(r.pinned, d.pinned),
    order: Array.isArray(r.order) ? [...new Set(r.order.filter(c => CHIPS.includes(c as Chip)) as Chip[])] : d.order,
    // Orange always starts below red.
    warnAt: Math.max(1, Math.min(num(r.warnAt, d.warnAt), badAt - 1)),
    badAt,
    rows: r.rows === 1 ? 1 : 2,
    modelHint: bool(r.modelHint, d.modelHint),
    preset: r.preset === 'minimal' || r.preset === 'balanced' || r.preset === 'everything' ? r.preset : 'custom',
    theme: r.theme === 'calm' || r.theme === 'teal' || r.theme === 'grape' || r.theme === 'mono' ? r.theme : 'default',  // a saved 'contrast' (removed in 0.13.1) reads as Claude
    style: STYLES.find(s => s === r.style) ?? 'classic',
    soundAsk: bool(r.soundAsk, d.soundAsk),
    soundDone: bool(r.soundDone, d.soundDone),
    soundAfter: num(r.soundAfter, d.soundAfter),
    sound: SOUNDS.find(x => x === r.sound) ?? d.sound,
    autoModel: bool(r.autoModel, d.autoModel),
    autoModels: PICKABLE.filter(m => strings(r.autoModels, d.autoModels).includes(m)),
    autoEffort: bool(r.autoEffort, d.autoEffort),
    tasksAs: r.tasksAs === 'chip' ? 'chip' : 'line',
    agentLines: Math.max(0, Math.min(num(r.agentLines, d.agentLines), 10)),
    isFolded: bool(r.isFolded, d.isFolded),
    foldKey: typeof r.foldKey === 'string' && /^[a-z]?$/.test(r.foldKey) ? r.foldKey : d.foldKey,
    weatherPlace: short(r.weatherPlace, 60),
    weatherUnit: r.weatherUnit === 'f' ? 'f' : 'c',
    petKind: PETS.find(x => x === r.petKind) ?? d.petKind,
    petName: short(r.petName, 12),
    custom: r.custom && typeof r.custom === 'object' ? readLook({ ...r.custom, petKind: r.petKind }, d) : null,
  }
}
