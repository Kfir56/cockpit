import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, SessionMeasureInput, SessionUsage, Timer } from 'claude-code'

import { applyCustom, applyPreset, startingPrefs, withPatch, type PresetName } from './presets'
import { CARD_LABELS, CARD_SECTIONS, CHIPS, CHIP_HELP, CHIP_ORDER, CHIP_SHORT, DEFAULT_PREFS, RISK_LABELS, normalizePrefs, resetPrefs } from './prefs'
import { THEME_LABELS, THEME_NAMES, color, figureColor, roleFor } from './theme'
import type { Role, ThemeName } from './theme'
import { BAR_W, METER_W, clockBar, STYLE_HELP, STYLE_LABELS, STYLE_NAMES, flightLine, styledMeter, themedBar } from './styles'
import type { StyleName } from './styles'
import { fullOrder, moveChip, readSetup, setupText } from './setup'
import { IMPROVE_MAX_CHARS, improveRequest } from './improve'
import { aheadOfClock, weekForecast, windowGone } from './pace'
import { addSpend, insightsOf, weekEndsAt } from './insights'
import { risksOf } from './risk'
import { addRules, rulesNote, rulesOf } from './rules'
import { TESTED_HELP, TESTED_SHORT, endOf, isCode, isTestRun } from './checks'
import { adviceFor } from './advice'
import { isBigJob, pickModel } from './fit'
import { MOOD_TEXT, PETS, PICKABLE, SOUNDS, SOUND_LABELS, autoPickFor, autoStep, moodOf, petFace, petName, playersFor, readPlace, readSky, taskStep } from './extras'
import { CONNECTOR_INFO, askedSkills, suggest } from './suggest'
import { installArgv, popularFor } from './popular'
import { CHECK_EVERY_MS, CLAUDE, COCKPIT_LATEST_URL, COCKPIT_VERSION, MIN_CLAUDE, buildItems, claudeUrl, cmpVersion, isDue, isFromMarketplace, isNewer, updateSteps, versionOf } from './updates'
import type { UpdatesSeen } from './updates'
import type { AgentRow, AutoPick, AutoSkill, Banked, CardSection, FileChange, Todo } from '../types'
import type { Chip, Day, DaySpend, Life, Lifetime, Limit, Pace, Prefs, Records, Stats, Usage } from '../types'

// A slim row above the prompt: usage meters, model, git, turn timer, what the
// last turn changed, risk warnings, cache and cost. While typing it suggests
// skills and connectors and flags vague prompts. ▸ opens a details card with
// panes for skills, saved prompts, a session recap and settings.

// ---- session state (kept across reloads) ----
const usage = atom({ plugin: 'cockpit', key: 'usage' } as const, null)
const stats = atom({ plugin: 'cockpit', key: 'stats' } as const, { turns: 0, tools: 0, files: [], byTool: {} })
const now = atom({ plugin: 'cockpit', key: 'now' } as const, 0)
const isOpen = atom({ plugin: 'cockpit', key: 'isOpen' } as const, false)
const pace = atom({ plugin: 'cockpit', key: 'pace' } as const, null)
const history = atom({ plugin: 'cockpit', key: 'history' } as const, [])
const alerted = atom({ plugin: 'cockpit', key: 'alerted' } as const, [])
const turn = atom({ plugin: 'cockpit', key: 'turn' } as const, {})
const git = atom({ plugin: 'cockpit', key: 'git' } as const, null)
const model = atom({ plugin: 'cockpit', key: 'model' } as const, null)
const modes = atom({ plugin: 'cockpit', key: 'modes' } as const, [])
// Shape tag: an older version stored `skills` as a count; that value is declined.
const env = atom({ plugin: 'cockpit', key: 'env' } as const, null, { shape: 'env-4' })
const skillsUsed = atom({ plugin: 'cockpit', key: 'skillsUsed' } as const, [])
const serversUsed = atom({ plugin: 'cockpit', key: 'serversUsed' } as const, [])
const connectorsOpen = atom({ plugin: 'cockpit', key: 'connectorsOpen' } as const, false)
const turnFiles = atom({ plugin: 'cockpit', key: 'turnFiles' } as const, [])
const lastTurn = atom({ plugin: 'cockpit', key: 'lastTurn' } as const, [])
const tested = atom({ plugin: 'cockpit', key: 'tested' } as const, null)
const saved = atom({ plugin: 'cockpit', key: 'saved' } as const, [])
const risks = atom({ plugin: 'cockpit', key: 'risks' } as const, [])
const BYPASS_LABEL = 'bypass permissions on'
// What the risk ✕ hid: warning labels (cleared by the next prompt) and the permission mode it hid "bypass permissions on" for.
const riskDismissed = atom({ plugin: 'cockpit', key: 'riskDismissed' } as const, { labels: [], mode: undefined })
const rules = atom({ plugin: 'cockpit', key: 'rules' } as const, { id: '', list: [] })
const promptLog = atom({ plugin: 'cockpit', key: 'promptLog' } as const, [])
const todos = atom({ plugin: 'cockpit', key: 'todos' } as const, [])
const auto = atom({ plugin: 'cockpit', key: 'auto' } as const, { pick: null, isPaused: false })
const isWaiting = atom({ plugin: 'cockpit', key: 'isWaiting' } as const, false)
const weather = atom({ plugin: 'cockpit', key: 'weather' } as const, null)
const isTidying = atom({ plugin: 'cockpit', key: 'isTidying' } as const, false)
const effortNow = atom({ plugin: 'cockpit', key: 'effortNow' } as const, null)
const moreOpen = atom({ plugin: 'cockpit', key: 'moreOpen' } as const, false)
const resetArmed = atom({ plugin: 'cockpit', key: 'resetArmed' } as const, false)
const undo = atom({ plugin: 'cockpit', key: 'undo' } as const, [])
const pinQuery = atom({ plugin: 'cockpit', key: 'pinQuery' } as const, '')
const settingsOpen = atom({ plugin: 'cockpit', key: 'settingsOpen' } as const, [] as string[])
const switching = atom({ plugin: 'cockpit', key: 'switching' } as const, null)
const improved = atom({ plugin: 'cockpit', key: 'improved' } as const, null)
const picker = atom({ plugin: 'cockpit', key: 'picker' } as const, false)
// The welcome card. `welcomed` in $.store is what keeps it gone; this atom is only whether it shows now.
const welcome = atom({ plugin: 'cockpit', key: 'welcome' } as const, false)
/** What plugin hooks told Claude as this session started; kept in memory only. */
const startContext = atom({ plugin: 'cockpit', key: 'startContext' } as const, [])
const autoSkills = atom({ plugin: 'cockpit', key: 'autoSkills' } as const, [])
// Skills turned on or off for this session only, from Settings. Not saved: a new session starts clean.
// `told` is whether Claude has read the latest choice; it rides along with the next message.
const sessionSkills = atom({ plugin: 'cockpit', key: 'sessionSkills' } as const, { on: [], off: [], told: true, wasTold: false })
const hints = atom({ plugin: 'cockpit', key: 'hints' } as const, { draft: '', items: [] })
// Shape tag: prefs from before the settings pane are read again from $.store.
const prefs = atom({ plugin: 'cockpit', key: 'prefs' } as const, DEFAULT_PREFS, { shape: 'prefs-9' })
// False until prefs are read from $.store: a hot reload resets the atoms but does not run session.start again.
const prefsLoaded = atom({ plugin: 'cockpit', key: 'prefsLoaded' } as const, false, { shape: 'prefs-9' })
const life = atom({ plugin: 'cockpit', key: 'life' } as const, null)
const banked = atom({ plugin: 'cockpit', key: 'banked' } as const, { usd: 0, mins: 0, tools: 0, turns: 0 })
const isCounted = atom({ plugin: 'cockpit', key: 'isCounted' } as const, false)
const activity = atom({ plugin: 'cockpit', key: 'activity' } as const, null)
const celebrated = atom({ plugin: 'cockpit', key: 'celebrated' } as const, [])
const updates = atom({ plugin: 'cockpit', key: 'updates' } as const, null)
const installArmed = atom({ plugin: 'cockpit', key: 'installArmed' } as const, null)
const hintsOpen = atom({ plugin: 'cockpit', key: 'hintsOpen' } as const, false)
const updating = atom({ plugin: 'cockpit', key: 'updating' } as const, null)
const agents = atom({ plugin: 'cockpit', key: 'agents' } as const, [], { shape: 'agents-2' })

// ---- constants ----
const SKILLS_PANE = 'usage-skills'
const MODELS = ['haiku', 'sonnet', 'opus', 'fable']
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
/**
 * Reads the text that tells Claude which skills to load each session: the
 * global and project CLAUDE.md. What plugin hooks add comes from classic.SessionStart.
 */
const READ_STARTUP = `
const fs = require('fs'), path = require('path'), os = require('os');
const [cwd] = process.argv.slice(1);
const dir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const out = [];
for (const [src, f] of [['CLAUDE.md', path.join(dir, 'CLAUDE.md')], ['project CLAUDE.md', path.join(cwd || '.', 'CLAUDE.md')], ['project CLAUDE.md', path.join(cwd || '.', '.claude', 'CLAUDE.md')]]) {
  try { out.push({ src, text: fs.readFileSync(f, 'utf8').slice(0, 20000) }); } catch {}
}
console.log(JSON.stringify(out));`
/** Short labels for the compact setting. */
const SHORT: Record<string, string> = { Context: 'Ctx', Week: 'Wk' }
const SETTINGS_PANE = 'usage-settings'
const CHANGES_PANE = 'usage-changes'
const AGENTS_PANE = 'usage-agents'
const DETAILS_PANE = 'usage-details'
const RECAP_PANE = 'usage-recap'
const INSIGHTS_PANE = 'usage-insights'
/** From this many minutes, a day's hours come from an old version that counted too high. */
const FULL_DAY = 23 * 60
const UPDATES_PANE = 'usage-updates'
const CHANGELOG_URL = 'https://github.com/Kfir56/cockpit/blob/main/CHANGELOG.md'
const PROMPTS_PANE = 'usage-prompts'
/** Starter prompts for a new install; the person edits the list in the Prompts pane. */
const STARTER_PROMPTS = [
  'Review the changes you just made for bugs and missed edge cases. Skip style.',
  'Users report [what happens] when [situation]. Find the cause, write a failing test that reproduces it, then fix it.',
  'Add [feature]. Follow the pattern in [similar file]. No new libraries. Run the tests after, and keep going until they pass.',
  'Write tests for [behavior], including edge cases. Run them and fix any failures.',
  'I want to build [idea] but have not thought it through. Interview me until you could write the spec, then write it to SPEC.md.',
]
const EDITORS = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit'])
const LABELS: Record<string, string> = { five_hour: '5h', seven_day: 'Week', spend_limit: 'Spend' }
const SPARK = '▁▂▃▄▅▆▇█'
const IDLE_GAP_MIN = 15

const ALERT_TEXT: Record<string, string> = {
  context: 'Context is {p}% full: Claude Code will compact the conversation soon',
  five_hour: '5-hour limit at {p}%',
  seven_day: 'Weekly limit at {p}%',
}

type Facts = { life: Lifetime; streak: number; todayUsd: number; sessionMins: number; files: number; hour: number }
const ACHIEVEMENTS: { id: string; name: string; test: (f: Facts) => boolean }[] = [
  { id: 'first', name: 'Hello there: first prompt', test: f => f.life.turns >= 1 },
  { id: 'tools100', name: 'Centurion: 100 tool calls', test: f => f.life.tools >= 100 },
  { id: 'tools1000', name: 'Toolsmith: 1,000 tool calls', test: f => f.life.tools >= 1000 },
  { id: 'tools10000', name: 'Machine: 10,000 tool calls', test: f => f.life.tools >= 10000 },
  { id: 'marathon', name: 'Marathon: 3 hours in one session', test: f => f.sessionMins >= 180 },
  { id: 'files20', name: 'Busy hands: 20 files in one session', test: f => f.files >= 20 },
  { id: 'day10', name: 'Big day: $10 in one day', test: f => f.todayUsd >= 10 },
  { id: 'streak7', name: 'On fire: 7-day streak', test: f => f.streak >= 7 },
  { id: 'streak30', name: 'Unstoppable: 30-day streak', test: f => f.streak >= 30 },
  { id: 'sessions50', name: 'Regular: 50 sessions', test: f => f.life.sessions >= 50 },
  { id: 'owl', name: 'Night owl: working after midnight', test: f => f.hour >= 0 && f.hour < 4 },
]

// ---- formatting ----
const k = (n?: number) => (n == null ? '–' : n >= 999_500 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? Math.round(n / 1000) + 'k' : String(n))
const span = (mins: number) => {
  const d = Math.floor(mins / 1440), hr = Math.floor((mins % 1440) / 60), m = Math.round(mins % 60)
  return d ? `${d}d ${hr}h` : hr ? `${hr}h ${m}m` : `${m}m`
}
/** Hours of work: 108h, never 4d 12h, which reads like days on the calendar. */
const hours = (mins: number) => (mins < 60 ? `${Math.round(mins)}m` : mins < 600 ? `${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m` : `${Math.round(mins / 60)}h`)
const clockFmt = (ms: number) => {
  const sec = Math.floor(ms / 1000)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}
/** A text button in the band's own small type: a bare label draws larger than the words beside it. */
const smallButton = ({ Text, Button }: any, key: string, label: string, onPress: (press: any) => unknown, look: { dimColor?: boolean; color?: string; weight?: string } = {}) => (
  <Button key={key} plain label={label} onPress={onPress}>
    <Text size="caption" {...look}>{label}</Text>
  </Button>
)
/** Every "nothing here" message: one short grey line, the same everywhere. */
const emptyLine = (Text: any, key: string, text: string) => <Text key={key} size="caption" dimColor>{text}</Text>
/** Cut to a width, with … where something is missing. */
const cut = (text: string, w: number) => (text.length > w ? `${text.slice(0, Math.max(1, w - 1)).trimEnd()}…` : text)
const usd = (n: number) => `$${n.toFixed(2)}`
const minsUntil = (at: number, from: number) => Math.max(0, (at - from) / 60000)
const svgOf = (elements: object) => (elements as { Svg?: unknown }).Svg
const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v)))
const sparkline = (xs: number[]) => xs.map(x => SPARK[Math.min(7, Math.floor((clamp(x) / 100) * 8))]).join('')
const dayKey = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** "claude-opus-5-5[1m]" -> "Opus 5.5" */
const modelName = (id: string) => {
  const [name = id, ...rest] = id.replace(/^claude-/, '').replace(/\[.*\]$/, '').replace(/-\d{8}$/, '').split('-')
  return [name.charAt(0).toUpperCase() + name.slice(1), rest.join('.')].filter(Boolean).join(' ')
}

const toUsage = (
  src: Pick<SessionUsage, 'context' | 'rateLimits' | 'cost' | 'promptCache'> | SessionMeasureInput,
  startedAt: number,
): Usage => ({
  startedAt,
  context: { percent: src.context.percent, tokens: src.context.tokens, window: src.context.window },
  limits: src.rateLimits.map(r => ({ kind: r.kind, percent: r.percentUsed, resetsAt: r.resetsAt })),
  usd: src.cost?.usd,
  cache: src.promptCache && { isWarm: src.promptCache.isWarm, expiresAt: src.promptCache.expiresAt, ttl: src.promptCache.ttl },
})

/** Minutes until the 5h window fills at the pace seen since the first reading in it. */
const forecast = (l: Limit, p: Pace | null, t: number) => {
  if (!p || p.resetsAt !== l.resetsAt || l.percent <= p.percent) return undefined
  const perMin = (l.percent - p.percent) / Math.max(1, (t - p.at) / 60000)
  const mins = (100 - l.percent) / perMin
  const reset = l.resetsAt ? minsUntil(Date.parse(l.resetsAt), t) : Infinity
  return mins < reset ? mins : undefined
}

const streakOf = (days: Record<string, Day>, t: number) => {
  let n = 0
  // Steps by calendar day, from noon: a day with a clock change is not 24 hours long.
  const at = new Date(t)
  at.setHours(12, 0, 0, 0)
  const worked = () => (days[dayKey(at.getTime())]?.mins ?? 0) > 0
  if (!worked()) at.setDate(at.getDate() - 1) // today not started yet: count from yesterday
  while (worked()) {
    n += 1
    at.setDate(at.getDate() - 1)
  }
  return n
}

/** The newest 60 days. */
const lastDays = <T,>(all: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-60))

// ---- across-session store ----
async function load<T>($: EngineInterface, key: string, fallback: T): Promise<T> {
  const v = await $.store.get(key)
  return v == null ? fallback : ({ ...fallback, ...(v as object) } as T)
}

/**
 * Changes a stored value starting from what is stored right now. Every open session shares the store, so
 * a plain read and write would drop what another session saved in between.
 */
async function change<T>($: EngineInterface, key: string, fallback: T, f: (v: T) => T): Promise<T> {
  let failed: unknown
  for (let i = 0; i < 12; i++) {
    try {
      const held = await $.store.get(key, { isVersioned: true })
      const v = f((held.value ?? fallback) as T)
      const r = await $.store.set(key, v, { ifVersion: held.version })
      if (r.isSet) return v
    } catch (err) {
      failed = err // the store was busy
    }
  }
  throw failed ?? new Error(`${key} kept changing`)
}

/** Adds what this session did since the last call to the stored totals, then celebrates. */
// One bank at a time: two running together (the boot and a reading, say) would both add the same spend.
let banking: Promise<unknown> = Promise.resolve()
function bank($: EngineInterface): Promise<void> {
  const run = banking.then(() => bankNow($))
  banking = run.catch(() => undefined)
  return run
}

/** What of this reading is new since the last bank. A figure that went down started over (a restart), so all of it is new. */
const since = (cur: number, was: number) => (cur >= was ? cur - was : cur)

/** The session's own id, from its transcript's file name: the same after a reload, a restart or a resume. */
async function sessionKey($: EngineInterface, startedAt: number) {
  const asked = $.session.info()
  const path = (await asked.catch(() => undefined))?.transcriptPath
  return path?.split(/[\\/]/).pop() || String(startedAt)
}

/** The model in use, asked for when the band has not read it yet (a chat that was just reopened). */
async function modelNow($: EngineInterface) {
  const asked = $.session.model()
  const id = await asked.catch(() => undefined)
  return (await read($, model)) ?? (id ? modelName(id) : 'unknown')
}

async function bankNow($: EngineInterface) {
  const u = await read($, usage)
  if (!u) return
  const s = await read($, stats)
  const t = Date.now()
  const mins = Math.floor(minsUntil(t, u.startedAt))
  // A reload empties the state, so what this session already banked is kept in the store too.
  // Without that, a chat open for days was added to today again on every reload.
  const id = await sessionKey($, u.startedAt)
  const byId = await load<Record<string, Banked & { at: number; agents?: Record<string, number> }>>($, 'bankedBy', {})
  const isLoaded = await read($, isCounted)
  // No record of a chat older than half a day: an older version banked it, so only what comes next is new.
  const b: Banked = isLoaded
    ? await read($, banked)
    : (byId[id] ?? (mins > 720 ? { usd: u.usd ?? 0, mins, tools: s.tools, turns: s.turns } : { usd: 0, mins: 0, tools: 0, turns: 0 }))
  // A reading can come without a cost; that is not a cost of zero.
  const current: Banked = { usd: u.usd ?? b.usd, mins, tools: s.tools, turns: s.turns }
  const midnight = new Date(t).setHours(0, 0, 0, 0)
  const minsToday = Math.floor(minsUntil(t, midnight))
  const d = {
    usd: since(current.usd, b.usd),
    mins: Math.min(since(mins, b.mins), minsToday),
    tools: since(s.tools, b.tools),
    turns: since(s.turns, b.turns),
  }
  const firstTime = !isLoaded && !byId[id] && mins <= 720
  const { celebrate, budget } = await getPrefs($)

  // What each helper agent cost since the last count. The session's own cost holds it too.
  const agentsWas = byId[id]?.agents ?? {}
  const agentsNow: Record<string, number> = {}
  const agentsAsked = $.agent.list()
  for (const a of await agentsAsked.catch(() => [])) if (a.cost?.usd) agentsNow[a.id] = a.cost.usd
  const agentUsd = Object.entries(agentsNow).reduce((sum, [key, v]) => sum + since(v, agentsWas[key] ?? 0), 0)

  // Marked as counted before it is added: if the store fails halfway, a little is missed, never added twice.
  // An agent that ended is not listed again, so the newest are enough.
  const ended = Object.entries(agentsWas).filter(([key]) => agentsNow[key] == null).slice(-30)
  await change<Record<string, Banked & { at: number; agents?: Record<string, number> }>>($, 'bankedBy', {}, all => {
    const counted = { ...all, [id]: { ...current, at: t, agents: { ...Object.fromEntries(ended), ...agentsNow } } }
    return Object.fromEntries(Object.entries(counted).sort((x, y) => y[1].at - x[1].at).slice(0, 200))
  })
  await update($, banked, () => current)
  if (!isLoaded) await update($, isCounted, () => true)

  const today = dayKey(t)
  const days = await change<Record<string, Day>>($, 'days', {}, all => {
    const day = all[today] ?? { usd: 0, mins: 0 }
    return lastDays({ ...all, [today]: { usd: day.usd + d.usd, mins: Math.min(day.mins + d.mins, minsToday) } })
  })
  if (d.usd > 0 || agentUsd > 0) {
    const cwdAsked = $.session.cwd()
    const folder = String((await cwdAsked.catch(() => '')) ?? '').split(/[\\/]/).filter(Boolean).pop()
    const by = await modelNow($)
    await change<Record<string, DaySpend>>($, 'spend', {}, all => lastDays({ ...all, [today]: addSpend(all[today], d.usd, by, folder ?? 'unknown', agentUsd) }))
  }

  const none: Lifetime = { usd: 0, mins: 0, tools: 0, turns: 0, sessions: 0 }
  const lifetime = await change<Lifetime>($, 'lifetime', none, stored => {
    const lt = { ...none, ...stored }
    return {
      usd: lt.usd + d.usd,
      mins: lt.mins + d.mins,
      tools: lt.tools + d.tools,
      turns: lt.turns + d.turns,
      sessions: lt.sessions + (firstTime ? 1 : 0),
    }
  })

  // Records: celebrate once per session, and only when beating an earlier one.
  const rec = await load<Records>($, 'records', { mins: 0, usd: 0, tools: 0 })
  const session: Records = { mins, usd: u.usd ?? 0, tools: s.tools }
  const done = await read($, celebrated)
  const names: Record<keyof Records, (v: number) => string> = {
    mins: v => `longest session (${span(v)})`,
    usd: v => `priciest session (${usd(v)})`,
    tools: v => `most tool calls in a session (${v})`,
  }
  const beaten: string[] = []
  const hasRecord = (['mins', 'usd', 'tools'] as const).some(key => session[key] > rec[key])
  for (const key of ['mins', 'usd', 'tools'] as const) {
    if (session[key] <= rec[key]) continue
    if (rec[key] > 0 && !done.includes(key)) {
      if (celebrate) $.ui.toast(`🏆 New record: ${names[key](session[key])}`, { place: 'bar', key: `usage-record-${key}` })
      beaten.push(key)
    }
    rec[key] = session[key]
  }
  if (beaten.length) await update($, celebrated, c => [...c, ...beaten])

  const streak = streakOf(days, t)
  const storedUnlocked = await $.store.get('unlocked')
  const unlocked = (storedUnlocked ?? []) as string[]
  const facts: Facts = { life: lifetime, streak, todayUsd: days[today]!.usd, sessionMins: mins, files: s.files.length, hour: new Date(t).getHours() }
  const fresh = ACHIEVEMENTS.filter(a => !unlocked.includes(a.id) && a.test(facts))
  if (celebrate) for (const a of fresh) $.ui.toast(`🏅 Achievement unlocked: ${a.name}`, { place: 'bar', key: `usage-ach-${a.id}` })
  const allUnlocked = [...unlocked, ...fresh.map(a => a.id)]

  if (hasRecord) await change<Records>($, 'records', rec, was => ({ mins: Math.max(was.mins, rec.mins), usd: Math.max(was.usd, rec.usd), tools: Math.max(was.tools, rec.tools) }))
  if (fresh.length) await change<string[]>($, 'unlocked', [], was => [...new Set([...was, ...allUnlocked])])

  const week = Object.entries(days).filter(([key]) => key > dayKey(t - 7 * 86_400_000))
  const summary: Life = {
    todayUsd: days[today]!.usd,
    todayMins: days[today]!.mins,
    weekUsd: week.reduce((a, [, v]) => a + v.usd, 0),
    weekMins: week.reduce((a, [, v]) => a + Math.min(v.mins, 1440), 0),
    streak,
    records: rec,
    lifetime,
    unlocked: allUnlocked,
  }
  await update($, life, () => summary)

  // Daily budget: one popup at 80% and one at 100%, per day.
  if (budget > 0) {
    const spent = summary.todayUsd
    const level = spent >= budget ? 100 : spent >= budget * 0.8 ? 80 : 0
    // The amount is in the key, so a new budget warns again on the same day.
    const key = `budget:${budget}:${level}:${today}`
    if (level && !(await read($, alerted)).includes(key)) {
      $.ui.toast(
        level === 100 ? `💸 Daily budget reached: ${usd(spent)} of ${usd(budget)}` : `💸 80% of today's budget: ${usd(spent)} of ${usd(budget)}`,
        { place: 'bar', key: 'usage-budget' },
      )
      await update($, alerted, a => [...a, key].slice(-50))
    }
  }
}

/**
 * Measures the context against the size Claude Code compacts at, as /context does. That can be well
 * under the model's full window (400k of 1M), so the plain percent would promise room that is not there.
 */
async function toCompactWindow($: EngineInterface, u: Usage): Promise<Usage> {
  const asked = $.session.usage({ breakdown: 'summary' })
  const b = (await asked.catch(() => undefined))?.context.breakdown
  if (!b?.rawMaxTokens) return u
  // A new session can name the model's full window until Claude replies, so the size last seen for this model, or else the largest seen for any, stands in.
  const windows = await $.store.get('lastWindows')
  const kept = (windows ?? {}) as Record<string, number>
  // A reopened chat has its count at once, but the full window until its first reply, as a new session does.
  // Limits do not tell the two apart: a reopened chat has fresh ones too. A size under the full window is always real.
  const hasReplied = (await read($, turn)).lastMs != null
  const isCounted = u.context.tokens != null && (hasReplied || b.rawMaxTokens < u.context.window)
  if (isCounted && b.model && kept[b.model] !== b.rawMaxTokens) await change<Record<string, number>>($, 'lastWindows', {}, was => ({ ...was, [b.model]: b.rawMaxTokens })).catch(() => undefined)
  if (isCounted && b.rawMaxTokens >= u.context.window) return u
  // Before the first reply, and right after a compact, there is no count yet: Claude Code's own estimate stands in.
  const tokens = u.context.tokens ?? b.totalTokens
  const window = Math.min(b.rawMaxTokens, u.context.window, (!isCounted && (kept[b.model] ?? Math.max(0, ...Object.values(kept)))) || Infinity)
  return { ...u, context: { tokens, window, percent: tokens == null ? undefined : (tokens / window) * 100, isEstimate: !isCounted } }
}

/**
 * Claude Code learns the limits from a reply, so a new session has none. They belong to the account,
 * so the last ones seen stand in until then; a window that has reset since starts at 0.
 */
async function withLastLimits($: EngineInterface, u: Usage): Promise<Usage> {
  const lastLimits = await $.store.get('lastLimits')
  const kept = (lastLimits ?? []) as Limit[]
  if (u.limits.length) {
    if (JSON.stringify(kept) !== JSON.stringify(u.limits)) await change<Limit[]>($, 'lastLimits', [], () => u.limits).catch(() => undefined) // only a stand-in: never stops a reading
    return u
  }
  // A reply that came without limits: this account has none.
  if (u.context.tokens != null || !Array.isArray(kept) || !kept.length) return u
  const t = Date.now()
  return { ...u, isLimitsOld: true, limits: kept.map(l => (l.resetsAt && Date.parse(l.resetsAt) <= t ? { kind: l.kind, percent: 0 } : l)) }
}

/** Stores a reading, starts the 5h pace over when that window resets, and raises threshold toasts. */
async function remember($: EngineInterface, reading: Usage) {
  const u = await toCompactWindow($, await withLastLimits($, reading))
  await update($, usage, () => u)
  const five = u.isLimitsOld ? undefined : u.limits.find(l => l.kind === 'five_hour')
  if (five) {
    await update($, pace, p =>
      p && p.resetsAt === five.resetsAt && p.percent <= five.percent
        ? p
        : { percent: five.percent, at: Date.now(), resetsAt: five.resetsAt },
    )
  }

  const ctx = u.context.percent
  if (ctx != null) {
    await update($, history, hist => (hist[hist.length - 1] === ctx ? hist : [...hist, ctx].slice(-24)))
  }

  const readings = [
    { kind: 'context', percent: ctx, window: 'session' },
    ...(u.isLimitsOld ? [] : u.limits).map(l => ({ kind: l.kind, percent: l.percent as number | undefined, window: l.resetsAt ?? '' })),
  ]
  const p = await getPrefs($)
  if (!p.alerts) return
  // One popup per threshold per window: context at its setting, each limit at its setting and at 95%.
  const limits = [p.limitAlert, ...(p.limitAlert < 95 ? [95] : [])]
  const thresholds: Record<string, number[]> = { context: [p.ctxAlert], five_hour: limits, seven_day: limits }
  // Compacted since: warn again when the context fills up again.
  if (ctx != null && ctx < p.ctxAlert - 5) await update($, alerted, a => (a.some(x => x.startsWith('context:')) ? a.filter(x => !x.startsWith('context:')) : a))
  const shown = await read($, alerted)
  const fresh: string[] = []
  for (const r of readings) {
    if (r.percent == null) continue
    const crossed = (thresholds[r.kind] ?? []).filter(th => r.percent! >= th).pop()
    const key = `${r.kind}:${crossed}:${r.window}`
    if (crossed == null || shown.includes(key)) continue
    fresh.push(key)
    $.ui.toast((ALERT_TEXT[r.kind] ?? r.kind).replace('{p}', String(clamp(r.percent))), { place: 'bar', key: `usage-${r.kind}` })
  }
  if (fresh.length) await update($, alerted, a => [...a, ...fresh].slice(-50))
}

/**
 * Plugins with a mode that is on, from any `.<name>-active` flag file in the
 * Claude config folder (ponytail, caveman and others use this convention).
 * Read through node, not $.fs: a mod's file read outside the project can wait
 * on a permission check the desktop app never shows.
 */
const READ_FLAGS = `
const fs = require('fs'), path = require('path'), os = require('os');
const dir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
for (const f of fs.readdirSync(dir)) {
  const m = /^\\.([a-z0-9][a-z0-9-]*)-active$/.exec(f);
  if (!m) continue;
  try { console.log(m[1] + '=' + fs.readFileSync(path.join(dir, f), 'utf8').split(/\\r?\\n/)[0].trim()); } catch {}
}`
async function refreshModes($: EngineInterface) {
  const run = await $.process.run(['node', '-e', READ_FLAGS], { timeoutMs: 3000 })
  const raw = run.stdout
    .split(/\r?\n/)
    .map(line => /^([a-z0-9-]+)=(.*)$/.exec(line.trim()))
    .filter((m): m is RegExpExecArray => m !== null)
  // Every mode seen once is remembered with the flag it wrote, so a mode that
  // is off still shows as a chip that turns it back on.
  const storedModes = await $.store.get('knownModes')
  const known = { ...((storedModes ?? {}) as Record<string, string>) }
  const isNew = raw.some(m => known[m[1]!] !== (m[2] ?? ''))
  for (const m of raw) known[m[1]!] = m[2] ?? ''
  if (isNew) await change<Record<string, string>>($, 'knownModes', {}, was => ({ ...was, ...Object.fromEntries(raw.map(m => [m[1]!, m[2] ?? ''])) }))
  const live = new Map(raw.map(m => [m[1]!, m[2] ?? '']))
  // A flag holding its own name (caveman writes "caveman") is the default level.
  const level = (name: string, v: string) => (!v || v === name ? 'full' : v)
  const list = Object.keys(known)
    .sort()
    .map(name => ({ name, level: live.has(name) ? level(name, live.get(name)!) : 'off' }))
  await update($, modes, () => list)
}

const WRITE_FLAG = `
const fs = require('fs'), path = require('path'), os = require('os');
const [name, value] = process.argv.slice(1);
const dir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const file = path.join(dir, '.' + name + '-active');
if (value) fs.writeFileSync(file, value); else fs.rmSync(file, { force: true });`

/** Turns a plugin's mode on (with the flag it last wrote) or off, as its own commands do. */
async function toggleMode($: EngineInterface, name: string) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return
  const m = (await read($, modes)).find(x => x.name === name)
  const storedModes = await $.store.get('knownModes')
  const known = (storedModes ?? {}) as Record<string, string>
  const turnOn = !m || m.level === 'off'
  const run = await $.process.run(['node', '-e', WRITE_FLAG, name, turnOn ? known[name] || name : ''], { timeoutMs: 3000 })
  await refreshModes($)
  $.ui.toast(
    run.exitCode !== 0
      ? `Could not change ${name}: ${run.stderr.trim().split('\n')[0]}`
      : turnOn
      ? `${name} on. It applies from your next prompt.`
      : `${name} off. It applies from your next prompt.`,
    { place: 'bar', key: 'usage-mode' },
  )
}

/** Connector ids that are UUIDs get a name from a tool only they have. */
const CONNECTOR_HINTS: [RegExp, string][] = [
  [/^firecrawl_/, 'Firecrawl'],
  [/^execute_sql$/, 'Supabase'],
  [/^list_deployments$/, 'Vercel'],
  [/^suggest_time$/, 'Google Calendar'],
  [/^graphify_/, 'Graphify'],
  [/^batch$/, 'Claude Docs'],
]
const FRIENDLY: Record<string, string> = {
  'claude-artifacts': 'Artifacts',
  'plugin_claude-platform_docs': 'Claude API docs',
  Claude_Browser: 'Browser',
  'claude-in-chrome': 'Chrome',
  'computer-use': 'Computer use',
  'scheduled-tasks': 'Scheduled tasks',
  'mcp-registry': 'Connector registry',
  visualize: 'Visualize',
  terminal: 'Terminal',
}
/** The app's own plumbing, not something the person connected. */
const HIDDEN_SERVER = /^(ccd_|plugin-authoring$|claude-code-remote$)/

/** "mcp__server__tool" -> "tool"; undefined for the app's own plumbing tools. */
const toolLabel = (name: string) => {
  const m = /^mcp__(.+?)__(.+)$/.exec(name)
  if (!m) return name
  return HIDDEN_SERVER.test(m[1]!) ? undefined : m[2]!
}

/** Skill descriptions are written for Claude ("You MUST use this before any creative work"); this keeps the part that tells a person when it helps. */
const skillAbout = (text = '') =>
  text.replace(/^(you must |always )?use (this )?(skill )?(?=(before|when|whenever|for|on|to)\b)/i, '').replace(/^[a-z]/, c => c.toUpperCase())

const titleCase = (w: string) => w.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim()

/**
 * A readable name for a connector the hints don't know: its own id when that is
 * a word ("github", "plugin_slack_slack"), else a prefix most of its tools share
 * ("notion_search", "notion_fetch" -> "Notion"), else a short id.
 */
function guessName(id: string, tools: string[]) {
  if (!/^[0-9a-f-]{36}$/.test(id)) {
    const parts = id.split('_').filter(Boolean)
    return titleCase(parts[0] === 'plugin' ? (parts[parts.length - 1] ?? id) : id)
  }
  const counts = new Map<string, number>()
  for (const t of tools) {
    const head = /^([a-z]+)[_-]/i.exec(t)?.[1]?.toLowerCase()
    if (head && head.length > 2) counts.set(head, (counts.get(head) ?? 0) + 1)
  }
  const [best, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
  return best && n! >= Math.max(2, tools.length * 0.6) ? titleCase(best) : `Connector ${id.slice(0, 4)}`
}

/** Every standing warning (stored risks plus bypass mode, minus the ones switched off), and which of them the ✕ has not hidden. */
async function riskState($: EngineInterface, riskOff: string[]) {
  const ev = await read($, env)
  const dismissed = await read($, riskDismissed)
  const all = [...(await read($, risks)), ...(ev?.mode === 'bypassPermissions' ? [BYPASS_LABEL] : [])].filter(r => !riskOff.includes(r))
  const shown = all.filter(r => (r === BYPASS_LABEL ? dismissed.mode !== ev?.mode : !dismissed.labels.includes(r)))
  return { all, shown, mode: ev?.mode }
}

/** The permission mode the last prompt ran in. The settings only hold the one a session starts in. */
let liveMode: string | undefined

/** Stores the mode. A hidden "bypass permissions on" comes back once the mode has changed. */
async function setMode($: EngineInterface, mode: string | undefined) {
  await update($, env, ev => ev && { ...ev, mode })
  await update($, riskDismissed, d => (d.mode && d.mode !== mode ? { ...d, mode: undefined } : d))
}

async function refreshEnv($: EngineInterface) {
  const toolsAsked = $.tool.list()
  const commandsAsked = $.command.list()
  const enabledAsked = $.settings.read({ key: 'enabledPlugins' })
  const [tools, commands, enabled] = await Promise.all([toolsAsked.catch(() => []), commandsAsked.catch(() => []), enabledAsked.catch(() => undefined)])
  const permissionsAsked = $.settings.read({ key: 'permissions' })
  const permissions = (await permissionsAsked.catch(() => undefined)) as { defaultMode?: unknown } | undefined

  const byServer = new Map<string, string[]>()
  for (const t of tools) {
    const m = /^mcp__(.+?)__(.+)$/.exec(t.name)
    if (!m || HIDDEN_SERVER.test(m[1]!)) continue
    byServer.set(m[1]!, [...(byServer.get(m[1]!) ?? []), m[2]!])
  }
  // The same service can be connected twice, from claude.ai (`claude_ai_Notion`) and on this computer: one name, tools added up.
  const byName = new Map<string, { tools: number; servers: string[] }>()
  for (const [server, names] of byServer) {
    // Not signed in yet: all it offers is a way to do so.
    if (names.every(n => /^(complete_)?authenticat(e|ion)$/.test(n))) continue
    const id = server.replace(/^claude_ai_/i, '')
    const hint = CONNECTOR_HINTS.find(([re]) => names.some(n => re.test(n)))?.[1]
    const name = FRIENDLY[id] ?? hint ?? guessName(id, names)
    const had = byName.get(name) ?? { tools: 0, servers: [] }
    byName.set(name, { tools: had.tools + names.length, servers: [...had.servers, server] })
  }
  const connectors = [...byName].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.tools - a.tools)

  const plugins = Object.entries((enabled ?? {}) as Record<string, unknown>)
    .filter(([, isOn]) => isOn === true)
    .map(([id]) => id.split('@')[0]!)
    .sort()

  const modeNow = liveMode ?? (typeof permissions?.defaultMode === 'string' ? permissions.defaultMode : undefined)
  await update($, env, () => ({
    connectors,
    plugins,
    pluginsOff: Object.entries((enabled ?? {}) as Record<string, unknown>).filter(([, isOn]) => isOn !== true).map(([id]) => id.split('@')[0]!),
    skills: commands
      .filter(c => c.source === 'plugin' || c.source === 'user')
      .map(c => ({ name: c.name, description: c.description, plugin: c.plugin }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    commands: commands.length,
    mode: modeNow,
  }))
  await setMode($, modeNow)
}

/** Branch and uncommitted line changes of the session's folder; null outside Git. */

async function refreshGit($: EngineInterface) {
  try {
    const head = await $.process.run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], { timeoutMs: 3000 })
    if (head.exitCode !== 0) return void (await update($, git, () => null))
    const diff = await $.process.run(['git', 'diff', '--shortstat', 'HEAD'], { timeoutMs: 3000 })
    const num = (re: RegExp) => Number(re.exec(diff.stdout)?.[1] ?? 0)
    await update($, git, () => ({
      branch: head.stdout.trim(),
      added: num(/(\d+) insertion/),
      removed: num(/(\d+) deletion/),
    }))
  } catch {
    await update($, git, () => null)
  }
}

/** Toasts once after the set minutes without a 15-minute pause, when turned on. */
async function checkBreak($: EngineInterface, t: number) {
  const p = await getPrefs($)
  if (!p.breakReminder) return
  const a = await read($, activity)
  if (!a || a.isBreakShown) return
  if (t - a.last > IDLE_GAP_MIN * 60000) return
  if (t - a.since < p.breakMinutes * 60000) return
  $.ui.toast(`🧘 ${span(p.breakMinutes)} straight. Good moment to stretch and drink some water.`, { place: 'bar', key: 'usage-break' })
  await update($, activity, x => x && { ...x, isBreakShown: true })
}

/** Prefs as the current version expects them, whatever an older version left in state. */
async function getPrefs($: EngineInterface): Promise<Prefs> {
  // Read only: this also runs while drawing, which may not write state. boot() and savePrefs() store them.
  if (!(await read($, prefsLoaded))) {
    const raw = await $.store.get('prefs')
    return normalizePrefs(startingPrefs(raw, true).prefs)
  }
  return normalizePrefs(await read($, prefs))
}

async function savePrefs($: EngineInterface, changed: Prefs) {
  await update($, prefs, () => changed)
  await update($, prefsLoaded, () => true)
  await change<Prefs>($, 'prefs', changed, () => changed)
}

/** The settings as saved, with what another open session changed. */
async function storedPrefs($: EngineInterface): Promise<Prefs> {
  const raw = await $.store.get('prefs')
  return raw == null ? getPrefs($) : normalizePrefs(startingPrefs(raw, true).prefs)
}

// One change at a time: each starts from what the one before it saved, so two quick clicks both count.
let editing: Promise<unknown> = Promise.resolve()
function editPrefs($: EngineInterface, f: (p: Prefs) => Prefs): Promise<{ p: Prefs; changed: Prefs }> {
  const run = editing.then(() => editNow($, f))
  editing = run.catch(() => undefined)
  return run
}

async function editNow($: EngineInterface, f: (p: Prefs) => Prefs) {
  const p = await storedPrefs($)
  const changed = f(p)
  if (JSON.stringify(changed) !== JSON.stringify(p)) await savePrefs($, changed)
  // Another open session may have saved this already: this one still has to show it.
  else if (JSON.stringify(changed) !== JSON.stringify(await getPrefs($))) await update($, prefs, () => changed)
  return { p, changed }
}

/** One change made in Settings. Undo gets the values it replaced. */
async function changePrefs($: EngineInterface, f: (p: Prefs) => Prefs) {
  const { p, changed } = await editPrefs($, f)
  const before = Object.fromEntries(Object.entries(p).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(changed[key as keyof Prefs]))) as Partial<Prefs>
  if (!Object.keys(before).length) return
  await update($, undo, xs => [...xs, before].slice(-20))
}

async function undoPrefs($: EngineInterface) {
  const last = (await read($, undo)).at(-1)
  if (!last) return
  await update($, undo, xs => xs.slice(0, -1))
  await editPrefs($, p => ({ ...p, ...last }))
}

/** The session's effort level: the /config row, else the setting, else unknown. */
async function readEffort($: EngineInterface): Promise<string | null> {
  try {
    const rows = await $.config.list()
    const row = rows.find(r => /effort/i.test(r.key) && typeof r.value === 'string')
    if (row && row.value) return String(row.value)
  } catch {
    // fall through to the setting
  }
  const asked = $.settings.read({ key: 'effortLevel' })
  const v = await asked.catch(() => undefined)
  return typeof v === 'string' && v ? v : null
}

/**
 * Reads the 5h and weekly windows again when the band has none. `session.measure` only fires
 * when a window moves, so a band loaded mid-session could otherwise wait a long time for them.
 */
async function refillLimits($: EngineInterface) {
  const prev = await read($, usage)
  if (prev?.limits.length && !prev.isLimitsOld) return
  const u = await $.session.usage()
  if (u.rateLimits.length) await remember($, toUsage(u, prev?.startedAt ?? u.startedAt))
}

/** Reads which agents are working. `doneId` just finished: the engine may still list it as running. */
async function refreshAgents($: EngineInterface, doneId?: string) {
  const all = await $.agent.list()
  const rows = all
    .filter(a => (a.status === 'running' || a.status === 'pending') && a.id !== doneId)
    .map(a => ({ id: a.id, task: a.description || a.type, type: a.type, startedAt: a.startTime, model: a.model, effort: a.effort == null ? undefined : String(a.effort), tokens: a.tokenCount, window: a.contextWindowSize, usd: a.cost?.usd }))
  await update($, agents, () => rows)
  await warnAgents($, rows)
}

/** What the working agents cost so far, together. */
const agentsUsd = (rows: AgentRow[]) => rows.reduce((sum, a) => sum + (a.usd ?? 0), 0)

/** The cost the last agents popup named; 0 once no agent works. */
let agentsWarnedAt = 0

/** Speaks up while agents still work: at the person's amount, then each time it doubles. */
async function warnAgents($: EngineInterface, rows: AgentRow[]) {
  const { agentAlert } = await getPrefs($)
  const total = agentsUsd(rows)
  if (!rows.length) agentsWarnedAt = 0
  if (!agentAlert || total < agentAlert || total < agentsWarnedAt * 2) return
  agentsWarnedAt = total
  const top = rows.reduce((a, b) => ((b.usd ?? 0) > (a.usd ?? 0) ? b : a))
  const task = top.task.length > 40 ? `${top.task.slice(0, 39)}…` : top.task
  $.ui.toast(
    rows.length === 1
      ? `A helper agent has used ~${usd(total)} and is still working: ${task}. /band agents shows it.`
      : `${rows.length} helper agents have used ~${usd(total)} and are still working. Most: ${task} (~${usd(top.usd ?? 0)}). /band agents shows them.`,
    { place: 'bar', key: 'usage-agents-cost' },
  )
}

/** The session's cost so far; undefined when the host keeps none. */
async function costNow($: EngineInterface) {
  const usageAsked = $.session.usage()
  const u = await usageAsked.catch(() => undefined)
  return u?.cost?.usd
}

/** Reads the context fill again, so the meter drops right after a compact. */
async function refreshUsage($: EngineInterface) {
  const usageAsked = $.session.usage()
  const u = await usageAsked.catch(() => undefined)
  const prev = await read($, usage)
  if (u) await remember($, toUsage(u, prev?.startedAt ?? u.startedAt))
}

/** What people say a summary loses. */
const COMPACT_KEEP = "Keep word for word: the person's instructions, corrections and constraints that still apply. Also keep decisions with their reasons, the files changed, which tests ran after the last change and how they ended, and what is still open."

/** This chat's "don't touch X" rules. Never stored: a new, cleared or reopened chat starts without any. */
async function chatRules($: EngineInterface) {
  const id = await sessionKey($, 0)
  const kept = await read($, rules)
  return { id, list: kept.id === id ? kept.list : [] }
}

async function compactNow($: EngineInterface) {
  const done = await $.session.compact({ instructions: COMPACT_KEEP })
  await refreshUsage($)
  // Claude Code does not run a mod's own hook for a compact the mod asked for, so this one is told here.
  const told = done.skip ? '' : await repeatRules($).catch(() => '')
  return { skip: done.skip, told }
}

/** Tells Claude the person's rules again, as a note it reads with its next request. Returns what to tell the person, or ''. */
async function repeatRules($: EngineInterface) {
  const { keepRules } = await getPrefs($)
  const { list } = await chatRules($)
  if (!keepRules || !list.length) return ''
  const note = { type: 'text', text: rulesNote(list) }
  const added = await $.session.append({ message: { type: 'user', content: [note] } })
  if ('deny' in added && added.deny) return ''
  return `Claude is told your ${list.length === 1 ? 'rule' : `${list.length} rules`} again (/band rules).`
}

/** The same after a compact cockpit did not start, with a popup of its own. */
async function repeatRulesAloud($: EngineInterface) {
  const told = await repeatRules($)
  if (told) $.ui.toast(told, { place: 'bar', key: 'usage-compact' })
}

/** The Compact button. Compacting is refused while Claude works, and can have nothing to do. */
async function pressCompact($: EngineInterface) {
  const say = (text: string) => $.ui.toast(text, { place: 'bar', key: 'usage-compact' })
  try {
    const { skip, told } = await compactNow($)
    if (skip) say(`Not compacted: ${skip}`)
    else if (told) say(told)
  } catch {
    say((await read($, turn)).startedAt != null ? 'Claude is working. Compact once it is done.' : 'Could not compact. Type /compact to try yourself')
  }
}

/** True after an automatic compact until context is under the limit again, so a chat that stays full isn't compacted every reply. */
let hasAutoCompacted = false

/** Compacts between turns once context passes the person's limit. Waits while Claude or a helper agent works. */
async function autoCompact($: EngineInterface) {
  const { autoCompact: limit } = await getPrefs($)
  const percent = (await read($, usage))?.context.percent
  if (!limit || percent == null) return
  if (percent < limit) {
    hasAutoCompacted = false
    return
  }
  if (hasAutoCompacted || (await read($, turn)).startedAt != null || (await read($, agents)).length) return
  hasAutoCompacted = true
  $.ui.toast(`Context is at ${clamp(percent)}%: compacting to make room…`, { place: 'bar', key: 'usage-compact' })
  try {
    const { skip, told } = await compactNow($)
    // One popup: of several close together, only the newest is seen.
    $.ui.toast(skip ? `Not compacted: ${skip}` : `Compacted. ${told ? `${told} ` : ''}Turn this off in /band settings alerts`, { place: 'bar', key: 'usage-compact' })
  } catch {
    // A new turn started first: try again after it. Any other failure waits, so it isn't repeated every reply.
    if ((await read($, turn)).startedAt != null) hasAutoCompacted = false
    else $.ui.toast('Could not compact. Type /compact to try yourself', { place: 'bar', key: 'usage-compact' })
  }
}

/**
 * A pick in the model row: closes the row at once and switches. Its button does not wait for this:
 * Claude Code may ask "Switch model?", and a press that takes over 10 seconds is reported as an error.
 */
async function pickNow($: EngineInterface, pick: { model?: string; effort?: string }, surface: string) {
  await update($, picker, () => false)
  await switchSession($, pick, surface)
}

/** cockpit chooses again, from the next prompt on. */
async function autoOn($: EngineInterface) {
  await update($, picker, () => false)
  await changePrefs($, q => ({ ...q, autoModel: true }))
  await update($, auto, () => ({ pick: null, isPaused: false }))
  $.ui.toast('cockpit picks the model for each prompt now. Pick one yourself to pause that.', { place: 'bar', key: 'usage-switch' })
}

/** Adds a sentence to the end of what is typed. */
async function addToDraft($: EngineInterface, sentence: string) {
  const box = await $.prompt.read()
  const text = box.text.trimEnd()
  if (text.includes(sentence)) return
  const longer = `${text}${/[.!?:;…。？！]$/.test(text) ? '' : '.'} ${sentence}`
  await $.prompt.fill({ text: longer })
  await rehint($, longer)
}

/** Puts a skill or a connector in front of what is typed now. A skill already there is replaced. */
async function startWith($: EngineInterface, prefix: string, typed = '') {
  const asked = $.prompt.read()
  const draft = (await asked.catch(() => undefined))?.text || typed
  await $.prompt.fill({ text: `${prefix}${draft.trimStart().replace(/^\/[\w:-]+(\s+|$)/, '')}` })
}

/** Rewrites the typed prompt for the model and thinking level in use. One small Haiku call, only on a click. */
async function improveDraft($: EngineInterface) {
  const say = (text: string) => $.ui.toast(text, { place: 'bar', key: 'usage-improve' })
  if ((await read($, improved))?.isWorking) return
  const typed = await $.prompt.read()
  const before = typed.text
  if (!before.trim()) return say('The prompt box looks empty. Press Improve again.')
  if (before.length > IMPROVE_MAX_CHARS) return say('This prompt is too long to improve in one go.')
  await update($, improved, () => ({ isWorking: true, before, after: '' }))
  let after = ''
  try {
    const r = await $.model.complete(improveRequest(before, (await read($, model)) ?? '', await read($, effortNow)))
    if (r.isAnswered) after = r.text.trim()
  } catch {
    // Reported below: no text came back.
  }
  const box = await $.prompt.read()
  const isChanged = box.text !== before
  if (!after || isChanged) {
    await update($, improved, () => null)
    return say(isChanged ? 'You kept typing, so your text was left as it is.' : 'Could not improve the prompt. Your text is unchanged.')
  }
  await $.prompt.fill({ text: after })
  await update($, improved, () => ({ isWorking: false, before, after }))
  await rehint($, after)
}

async function undoImprove($: EngineInterface) {
  const x = await read($, improved)
  if (!x || x.isWorking) return
  await $.prompt.fill({ text: x.before })
  await update($, improved, () => null)
  await rehint($, x.before)
}

/** Reads the session's model again: /model, the picker or another client can change it at any time. */
/** The automatic choice in force for the next request, if any. */
async function activeAuto($: EngineInterface): Promise<AutoPick | null> {
  const a = await read($, auto)
  if (!a.pick || a.isPaused) return null
  return (await getPrefs($)).autoModel ? a.pick : null
}

/** Chooses the model for the prompt being sent. */
async function chooseModel($: EngineInterface, text: string) {
  const p = await getPrefs($)
  const { pick, isPaused } = await read($, auto)
  if (!p.autoModel || isPaused) return
  const id = await $.session.model()
  const ran = (await read($, model)) ?? modelName(id)
  const tokens = (await read($, usage))?.context?.tokens ?? 0
  // Someone on Fable picked it on purpose.
  const best = modelName(id).startsWith('Fable') ? null : autoPickFor(text, pick, p, ran, tokens)
  await update($, auto, a => ({ ...a, pick: best }))
}

/** Plays the person's sound. Nothing here may hold up or break a session: a sound that can't play is left out. */
async function playSound($: EngineInterface, p: Prefs, words: string) {
  const surfaces = await $.session.surfaces()
  if (!surfaces.length) return
  if (p.sound === 'voice') {
    const said = $.audio.speak(words)
    await said.catch(() => undefined)
    return
  }
  const info = await $.session.info()
  const file = `${pluginRoot($)}/sounds/${p.sound}.wav`
  const players = surfaces.includes('terminal') ? playersFor(info.platform, file) : []
  for (const argv of players) {
    try {
      const run = await $.process.run(argv, { timeoutMs: 8000, env: { COCKPIT_SOUND: file } })
      if (run.exitCode === 0) return
    } catch {
      // Not installed: the next player.
    }
  }
  if (players.length) return
  const played = $.audio.play({ asset: `sounds/${p.sound}.wav` })
  await played.catch(() => undefined)
}

const WEATHER_EVERY_MS = 30 * 60_000
let isAskingWeather = false

/** Reads the weather for the town in Settings, at most twice an hour. No town or no chip: nobody is asked. */
async function refreshWeather($: EngineInterface) {
  const p = await getPrefs($)
  if (!p.weatherPlace || p.off.includes('weather') || p.isHidden || isAskingWeather) return
  const asked = `${p.weatherPlace}|${p.weatherUnit}`
  const was = await read($, weather)
  if (was?.asked === asked && Date.now() - was.at < WEATHER_EVERY_MS) return
  isAskingWeather = true
  try {
    const found = await askWeather($, p.weatherPlace, p.weatherUnit).catch(() => ({ problem: 'The weather service did not answer. cockpit tries again in half an hour.' }))
    await update($, weather, () => ({ asked, at: Date.now(), ...found }))
  } finally {
    isAskingWeather = false
  }
}

async function askWeather($: EngineInterface, place: string, unit: Prefs['weatherUnit']) {
  const where = await $.http.fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`, { timeoutMs: 8000 })
  if (!where.ok) throw new Error('no answer')
  const at = readPlace(where.text)
  if (!at) return { problem: `No town called “${place}” was found. Try its English name.` }
  const sky = await $.http.fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat.toFixed(2)}&longitude=${at.lon.toFixed(2)}&current=temperature_2m,weather_code&temperature_unit=${unit === 'f' ? 'fahrenheit' : 'celsius'}`, { timeoutMs: 8000 })
  const now = sky.ok ? readSky(sky.text) : undefined
  if (!now) throw new Error('no answer')
  return { name: at.name, ...now }
}

async function refreshModel($: EngineInterface) {
  // While cockpit chooses, the chip names what the requests run on, not the session's own model.
  if ((await activeAuto($))?.model) return
  const modelAsked = $.session.model()
  const id = await modelAsked.catch(() => undefined)
  if (id) await update($, model, () => modelName(id))
}

async function refreshEffort($: EngineInterface) {
  if ((await activeAuto($))?.effort) return
  const eff = await readEffort($)
  if (eff) await update($, effortNow, () => eff)
}

/**
 * Changes the session's own model and effort, as typing /model and /effort
 * would; both run once the session is idle. Reports what the engine said.
 */
async function switchSession($: EngineInterface, pick: { model?: string; effort?: string }, surface: string) {
  // A model picked by hand wins: the automatic choice rests in this session until it is asked back.
  await update($, auto, () => ({ pick: null, isPaused: true }))
  // Shown on the chip at once: the command itself waits until the session is idle.
  await update($, switching, () => pick)
  let isFailed = false
  const said: string[] = []
  for (const [command, args] of [['model', pick.model], ['effort', pick.effort]] as const) {
    if (!args) continue
    try {
      const r = await $.command.run({ command, args })
      if (r.text) said.push(r.text.split('\n')[0]!)
    } catch (err) {
      isFailed = true
      said.push(`/${command} ${args} failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  const modelAsked = $.session.model()
  const id = await modelAsked.catch(() => undefined)
  if (id) await update($, model, () => modelName(id))
  await refreshEffort($)
  const eff = await read($, effortNow)
  // /model and /effort wait while Claude is working: say so instead of naming the old model as if nothing happened.
  const isPending = (pick.model != null && !(id ?? '').toLowerCase().includes(pick.model)) || (pick.effort != null && eff !== pick.effort)
  if (isPending && !isFailed) {
    const want = [pick.model && `${pick.model[0]!.toUpperCase()}${pick.model.slice(1)}`, pick.effort].filter(Boolean).join(' · ')
    const isBusy = (await read($, turn)).startedAt != null
    $.ui.toast(`Switching to ${want}${isBusy ? ' once Claude finishes this turn' : ''}…`, { place: 'bar', key: 'usage-switch' })
    // The switch lands a moment after the command returns: look again shortly, so one click is enough.
    for (const ms of [400, 1500, 4000]) {
      $.clock.after(ms, async () => {
        await Promise.allSettled([refreshModel($), refreshEffort($)])
        // A newer pick keeps its own mark.
        if (ms === 4000) await update($, switching, s => (JSON.stringify(s) === JSON.stringify(pick) ? null : s))
      })
    }
    return
  }
  await update($, switching, () => null)
  const now = [id ? modelName(id) : undefined, eff ?? undefined].filter(Boolean).join(' · ')
  // The desktop app does not hear of a switch made by a mod (anthropics/claude-code#103205).
  const stale = surface === 'desktop' && pick.model && !isFailed ? '. The app\'s own label below can still show the old model' : ''
  $.ui.toast(`Now on ${now || 'unknown'}${said.length ? ` — ${said.join(' / ')}` : ''}${stale}`, { place: 'bar', key: 'usage-switch' })
}

/** Skills that CLAUDE.md or a plugin hook asks Claude to use every session. */
async function refreshAutoSkills($: EngineInterface) {
  const ev = await read($, env)
  if (!ev) return
  const asked = $.session.cwd()
  const cwd = await asked.catch(() => '')
  const run = await $.process.run(['node', '-e', READ_STARTUP, cwd], { timeoutMs: 4000 })
  if (run.exitCode !== 0) return
  let texts: { src: string; text: string }[] = []
  try {
    texts = JSON.parse(run.stdout)
  } catch {
    return
  }
  for (const text of await read($, startContext)) texts.push({ src: 'plugin hook', text })
  const byShort = new Map<string, string>()
  for (const sk of ev.skills) {
    byShort.set(sk.name.toLowerCase(), sk.name)
    // Your own skill wins over a plugin's of the same short name.
    const short = (sk.name.split(':').pop() ?? sk.name).toLowerCase()
    if (!byShort.has(short)) byShort.set(short, sk.name)
  }
  const found = new Map<string, string>()
  const patterns = [
    /['"`]([\w-]+(?::[\w-]+)?)['"`]\s+skill/gi,
    /\buse (?:the )?([\w-]+(?::[\w-]+)?) skill/gi,
    /\b([A-Z][A-Z-]{2,}) MODE ACTIVE/g,
  ]
  for (const { src, text } of texts) {
    for (const re of patterns) {
      for (const m of text.matchAll(re)) {
        // "Don't use the x skill" asks for the opposite.
        if (/\b(don'?t|do not|never|avoid|without|not)\b[^.!?\n]*$/i.test(text.slice(Math.max(0, m.index - 80), m.index))) continue
        const name = byShort.get(m[1]!.toLowerCase())
        if (name && !found.has(name)) found.set(name, src)
      }
    }
  }
  const list: AutoSkill[] = [...found].map(([name, source]) => ({ name, source }))
  await update($, autoSkills, () => list)
}

/** Chips that are on but have nothing to show yet, so Settings can say why the band lacks them. */
async function idleChips($: EngineInterface, p: Prefs, surface: string): Promise<Chip[]> {
  const s = await read($, stats)
  const up = await read($, updates)
  const clock = await read($, turn)
  const empty: Partial<Record<Chip, boolean>> = {
    risk: !(await riskState($, p.riskOff)).shown.length,
    changes: !(await read($, lastTurn)).length,
    agents: !(await read($, agents)).length,
    git: !(await read($, git)),
    turn: clock.startedAt == null && clock.lastMs == null,
    cache: !(await read($, usage))?.cache,
    updates: !up?.isBelowMinimum && !up?.items.some(x => isDue(x, surface)),
    modes: !(await read($, modes)).some(m => !p.hiddenModes.includes(m.name)),
    counts: !s.turns && !s.tools && !s.files.length,
    streak: !(await read($, life))?.streak,
    tasks: !(await read($, todos)).some(x => x.status !== 'completed'),
    weather: (await read($, weather))?.temp == null,
  }
  return CHIP_ORDER.filter(c => !p.off.includes(c) && empty[c])
}

/** The folding groups in Settings. One is open at a time. */
const SETTINGS_GROUPS = ['alerts', 'sound', 'risk', 'type', 'auto', 'extras', 'look', 'skills', 'share']

/** Opens a group and closes the others, or closes it. Chip help and Custom… fields share the list and stay as they are. */
function toggleGroup(open: string[], id: string) {
  const rest = open.filter(x => !SETTINGS_GROUPS.includes(x))
  return open.includes(id) ? rest : [...rest, id]
}

/** Whether a skill is on in this session: asked for here, or loaded by a pin or your setup and not turned off here. */
function isOnHere(name: string, pinned: string[], auto: string[], s: { on: string[]; off: string[] }): boolean {
  return !s.off.includes(name) && (s.on.includes(name) || pinned.includes(name) || auto.includes(name))
}

/** Turns a skill on or off in this session only. Its pin stays as it is. */
async function setHere($: EngineInterface, name: string, isOn: boolean) {
  await update($, sessionSkills, s => ({
    ...s,
    told: false,
    on: isOn ? [...s.on.filter(x => x !== name), name] : s.on.filter(x => x !== name),
    off: isOn ? s.off.filter(x => x !== name) : [...s.off.filter(x => x !== name), name],
  }))
  const isEvery = (await getPrefs($)).pinned.includes(name) || (await read($, autoSkills)).some(a => a.name === name)
  $.ui.toast(
    isOn ? `/${name} is on in this session, from your next message.` : `/${name} is off in this session, from your next message.${isEvery ? ' New sessions keep it.' : ''}`,
    { place: 'bar', key: 'usage-pin' },
  )
}

/** Pins a skill for every session, this one included, or removes the pin and leaves this session as it is. */
async function togglePin($: EngineInterface, name: string) {
  const auto = (await read($, autoSkills)).map(a => a.name)
  const here = await read($, sessionSkills)
  const { p, changed } = await editPrefs($, q => ({ ...q, pinned: q.pinned.includes(name) ? q.pinned.filter(x => x !== name) : [...q.pinned, name] }))
  const wasOn = isOnHere(name, p.pinned, auto, here)
  const isPinned = changed.pinned.includes(name)
  if (isPinned && !wasOn) {
    await update($, sessionSkills, s => ({ ...s, told: false, on: [...s.on, name], off: s.off.filter(x => x !== name) }))
  } else if (!isPinned && wasOn && !here.on.includes(name)) {
    await update($, sessionSkills, s => ({ ...s, on: [...s.on, name] }))
  }
  $.ui.toast(
    isPinned ? `/${name} is pinned: Claude loads it in every session, this one included.` : `Pin removed: new sessions no longer load /${name}.${wasOn ? ' It stays on in this one.' : ''}`,
    { place: 'bar', key: 'usage-pin' },
  )
}

/** The note sent with the next message after a skill is set for this session. */
function sessionSkillNote(s: { on: string[]; off: string[] }) {
  if (!s.on.length && !s.off.length) return 'The user cleared their skill choices for this session: use skills as your setup and pinned skills say.'
  return [
    ...(s.on.length
      ? ['For this session only, the user also wants these skills:', ...s.on.map(n => `- ${n}`), 'Load each one with the Skill tool before you answer, then follow it wherever it applies.']
      : []),
    ...(s.off.length
      ? ['The user turned these skills off for this session:', ...s.off.map(n => `- ${n}`), 'Stop following them and do not load them again in this session, even where other instructions ask you to.']
      : []),
  ].join('\n')
}

/** The system-prompt section that asks Claude to load the pinned skills. */
function pinnedSection(names: string[]) {
  return [
    'The user pinned these skills to use in every session:',
    ...names.map(n => `- ${n}`),
    'Before your first piece of work in this session, load each one with the Skill tool, then follow it wherever it applies.',
  ].join('\n')
}

async function openDetails($: EngineInterface) {
  await $.ui.open({ id: DETAILS_PANE, title: 'Details' })
}

/** What the band and the details both work out from one reading. */
function figures(u: Usage, p5: Pace | null, tc: { lastUsd?: number }, t: number) {
  const five = u.limits.find(x => x.kind === 'five_hour')
  const fiveEta = five ? forecast(five, p5, t) : undefined
  const cacheLeft = u.cache?.isWarm && u.cache.expiresAt ? minsUntil(u.cache.expiresAt, t) : undefined
  return {
    hereMins: minsUntil(t, u.startedAt),
    five,
    fiveEta,
    etaOf: (x: Limit) => (x === five ? fiveEta : x.kind === 'seven_day' ? weekForecast(x, t) : undefined),
    cacheLeft,
    cacheWarm: !!u.cache?.isWarm && (cacheLeft == null || cacheLeft > 0),
    // Under a cent says nothing.
    lastUsd: tc.lastUsd != null && tc.lastUsd >= 0.005 ? tc.lastUsd : undefined,
  }
}

// The details, by section: the card under the band, and the Details pane (a terminal gives the band too few rows for the card).
async function detailRows($: EngineInterface, u: Usage, surface: string, cols: number, isPane: boolean, { Box, Text, Button }: any): Promise<RenderChildren[]> {
  const pr = await getPrefs($)
  const s = await read($, stats)
  const l = await read($, life)
  const tc = await read($, turn)
  const p5 = await read($, pace)
  const t = (await read($, now)) || Date.now()
  const isTerminal = surface === 'terminal'
  const isNarrow = cols < 46
  const hue = (r: Role) => color(pr.theme, r, surface)
  const { hereMins, etaOf, cacheLeft, cacheWarm, lastUsd } = figures(u, p5, tc, t)

  const lead = (pct?: number) => (pct == null || pr.meters !== 'bar' ? null : themedBar({ Box, Text }, pr.theme, surface, pct, 10, pr))
  // A pane is too thin for a note beside its value, so there it goes under it.
  const line = (key: string, label: string, value: string, note?: string, noteColor?: string, pct?: number) => {
    const noteText = note ? <Text key={`${key}-note`} size="caption" tabular color={noteColor} dimColor={!noteColor} wrap={isPane || isNarrow ? 'wrap' : 'truncate'}>{note}</Text> : null
    const top = (
      <Box key={isPane || isNarrow ? `${key}-top` : key} flexDirection="row" gap="sm" alignItems="flex-start">
        <Box width={isPane ? 11 : 10} flexShrink={0}><Text size="caption" dimColor>{label}</Text></Box>
        {lead(pct)}
        <Box flexShrink={1}><Text size="caption" tabular>{value}</Text></Box>
        {noteText && !isPane && !isNarrow ? <Box flexShrink={0}>{noteText}</Box> : null}
      </Box>
    )
    return isPane || isNarrow ? (
      <Box key={key} flexDirection="column">
        {top}
        {noteText ? <Box paddingLeft={isPane ? 12 : 0}>{noteText}</Box> : null}
      </Box>
    ) : top
  }

  const emptyRow = (key: string, label: string, text: string) => (
    <Box key={key} flexDirection="row" gap="sm" alignItems="flex-start">
      <Box width={isPane ? 11 : 10} flexShrink={0}><Text size="caption" dimColor>{label}</Text></Box>
      <Box flexShrink={1}>{emptyLine(Text, `${key}-text`, text)}</Box>
    </Box>
  )

  const perHour = hereMins >= 5 && u.usd ? u.usd / (hereMins / 60) : undefined
  const ctxHistory = await read($, history)
  const ev = await read($, env)
  // The skills used now first, then the pinned ones: what each does, in one line.
  const usedSkills = (await read($, skillsUsed)).map(x => x.split(':').pop() ?? x)
  const skillLines = [...new Set([...usedSkills, ...pr.pinned.map(x => x.split(':').pop() ?? x)])].slice(0, 5).map(name => ({
    name,
    isUsed: usedSkills.includes(name),
    about: skillAbout(ev?.skills.find(x => (x.name.split(':').pop() ?? x.name) === name)?.description),
  }))
  // A long list of connectors starts folded, with only the ones used in this session.
  const usedServers = await read($, serversUsed)
  const allConnectors = ev?.connectors ?? []
  const canFold = allConnectors.length > 4
  const isUnfolded = !canFold || (await read($, connectorsOpen))
  const shownConnectors = isUnfolded ? allConnectors : allConnectors.filter(c => c.servers.some(x => usedServers.includes(x)))
  const tally = new Map<string, number>()
  for (const [name, n] of Object.entries(s.byTool ?? {})) {
    const label = toolLabel(name) // also tidies counts an older version stored by full id
    if (label) tally.set(label, (tally.get(label) ?? 0) + n)
  }
  const topTools = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 5)

  const has = (c: CardSection) => !pr.cardOff.includes(c)
  const head = (key: string, text: string) => (
    <Box key={key} paddingTop={!isTerminal ? 'xs' : key === 'h-room' ? 0 : 1}>
      <Text size="caption" weight="semibold" color={hue('accent')}>{text}</Text>
    </Box>
  )
  const group = (key: string, text: string, rows: RenderChildren[]) => {
    const shown = rows.flat().filter(Boolean)
    return shown.length ? [head(`h-${key}`, text), ...shown] : []
  }
  const riskCard = await riskState($, pr.riskOff)
  const changedNow = await read($, lastTurn)
  const changedPlus = changedNow.reduce((n, c) => n + (c.added ?? 0), 0)
  const changedMinus = changedNow.reduce((n, c) => n + (c.removed ?? 0), 0)
  const changesLine = !has('session') ? null : (
    <Box key="d-changes" flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
      <Box width={isPane ? 11 : 10} flexShrink={0}><Text size="caption" dimColor>Changes</Text></Box>
      <Text size="caption" tabular>
        {changedNow.length ? `${changedNow.length} file${changedNow.length === 1 ? '' : 's'}${changedPlus || changedMinus ? ` +${changedPlus} −${changedMinus}` : ''}` : 'No changes yet.'}
      </Text>
      {smallButton({ Text, Button }, 'card-see', 'See files', () => void $.ui.open({ id: CHANGES_PANE, title: 'Last turn changed' }), { dimColor: true })}
      <Text size="caption" color={riskCard.shown.length ? 'error' : undefined} dimColor={!riskCard.shown.length}>
        {riskCard.shown.length ? `⚠ ${riskCard.shown.join(' · ')}` : riskCard.all.length ? `⚠ ${riskCard.all.join(' · ')} (hidden)` : '· no warnings'}
      </Text>
    </Box>
  )
  const ctxLeft = u.context.tokens != null ? k(Math.max(0, u.context.window - u.context.tokens)) : undefined
  const ctxNote = (
    <Text size="caption" dimColor>
      {isPane ? (ctxLeft ? `${ctxLeft} left before it compacts` : 'fills as you chat') : `${ctxLeft ? `${ctxLeft} left · ` : ''}conversation memory, compacts near full`}
    </Text>
  )
  return [
    ...group('room', 'Room left', [
    !has('context') ? null : <Box key="d-ctx" flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
      <Box width={isPane ? 11 : 10} flexShrink={0}><Text size="caption" dimColor>Context</Text></Box>
      {lead(u.context.percent == null ? undefined : clamp(u.context.percent))}
      <Text size="caption" tabular>{`${u.context.isEstimate ? 'about ' : ''}${k(u.context.tokens)} of ${k(u.context.window)} tokens`}</Text>
      {/* A flat line says nothing. */}
      {Math.max(...ctxHistory) - Math.min(...ctxHistory) >= 5 ? (
        <Box mono><Text size="caption" color={hue(roleFor(clamp(ctxHistory[ctxHistory.length - 1] ?? 0), pr))}>{sparkline(ctxHistory)}</Text></Box>
      ) : null}
      {isPane ? null : ctxNote}
    </Box>,
    has('context') && isPane ? <Box key="d-ctx-note" paddingLeft={12}>{ctxNote}</Box> : null,
    has('limits') && !u.limits.length
      ? emptyRow('d-limits-none', 'Limits', 'No limits yet. They show after Claude replies.')
      : null,
    ...(!has('limits') ? [] : u.limits).map(x => {
      const resets = x.resetsAt ? span(minsUntil(Date.parse(x.resetsAt), t)) : undefined
      const eta = etaOf(x)
      const ahead = aheadOfClock(x, t)
      return line(
        `d-${x.kind}`,
        LABELS[x.kind] ?? x.kind,
        `${clamp(x.percent)}% used${resets ? ` · resets in ${resets}` : ''}`,
        eta != null ? `at this pace full in ~${span(eta)}` : ahead != null ? `${ahead}% ahead of an even pace` : undefined,
        eta != null || ahead != null ? hue('warn') : undefined,
        clamp(x.percent),
      )
    }),
    u.isLimitsOld && has('limits') ? emptyRow('d-limits-old', '', 'Limits from your last session. They update when Claude replies.') : null,
    u.cache && has('cache')
      ? line(
          'd-cache',
          'Cache',
          cacheWarm ? `warm${cacheLeft != null ? ` for ${span(cacheLeft)}` : ''}` : 'cold',
          cacheWarm ? 'reply before it cools and the reply is cheaper and faster' : `the next reply rereads the whole conversation${u.context.tokens ? ` (${k(u.context.tokens)} tokens)` : ''}`,
        )
      : null,
    ]),
    ...group('skills', 'Skills', !ev || !has('connected') ? [] : [
      ...skillLines.map(({ name, isUsed, about }) => (
        <Box key={`d-skill-${name}`} flexDirection="row" gap="sm" alignItems="center">
          <Box flexShrink={0}>
            {smallButton({ Text, Button }, `used-${name}`, `/${name}`, () => void startWith($, `/${name} `), { weight: 'medium' })}
          </Box>
          <Text size="caption" dimColor wrap="truncate">{[isUsed ? 'used' : 'every session', about].filter(Boolean).join(' · ')}</Text>
        </Box>
      )),
      <Text key="d-skill-help" size="caption" dimColor>
        {skillLines.length ? 'Click one to start a prompt with it.' : 'None used yet. A skill is a guide Claude follows for one kind of task, like a code review.'}
      </Text>,
      <Box key="d-skill-all" flexDirection="row">
        {smallButton({ Text, Button }, 'browse', `Browse all ${ev.skills.length} skills ▸`, () => void $.ui.open({ id: SKILLS_PANE, title: 'Skills' }), { weight: 'medium' })}
      </Box>,
    ]),
    ...group('session', 'This session', [
    !has('session') ? null : line(
      'd-session',
      'Session',
      `${span(hereMins)} · ${s.turns} prompt${s.turns === 1 ? '' : 's'} · ${s.tools} tool call${s.tools === 1 ? '' : 's'}${topTools.length ? ` (mostly ${topTools.slice(0, 3).map(([n]) => n).join(', ')})` : ''}`,
      [lastUsd != null && `last prompt ${usd(lastUsd)}`, perHour != null && `${usd(perHour)}/h`].filter(Boolean).join(' · ') || undefined,
    ),
      changesLine,
    ]),
    ...group('today', 'Today', [
    l && has('today') ? line('d-today', 'Today', `${usd(l.todayUsd)} · ${span(l.todayMins)}`, `last 7 days ${usd(l.weekUsd)} · ${hours(l.weekMins)}`) : null,
    l && has('streak')
      ? line(
          'd-streak',
          'Streak',
          `${l.streak} day${l.streak === 1 ? '' : 's'}`,
          `records: ${span(l.records.mins)} · ${usd(l.records.usd)} · ${l.records.tools} tools`,
        )
      : null,
    ]),
    ...group('setup', 'Your setup', [
      ev && has('connected') ? (
        <Box key="d-conn" flexDirection="row" gap="sm" alignItems="flex-start">
          <Box width={isPane ? 11 : 10} flexShrink={0}><Text size="caption" dimColor>Connectors</Text></Box>
          <Box flexDirection="row" flexWrap="wrap" columnGap="md" rowGap="xs" flexShrink={1}>
            {!allConnectors.length
              ? emptyLine(Text, 'no-conn', 'No connectors yet.')
              : shownConnectors.map(c => (
                  <Box key={`conn-box-${c.name}`} flexDirection="column" width={isNarrow || isTerminal ? undefined : 20}>
                    <Button
                      key={`conn-${c.name}`}
                      plain
                      label={c.name}
                      onPress={() => void startWith($, `Use ${c.name} to `)}
                    />
                    {/* A terminal has few rows: names only, so many connectors take a line or two. */}
                    {isTerminal ? null : (
                      <Text size="caption" dimColor wrap="truncate">
                        {`${CONNECTOR_INFO[c.name]?.desc ?? 'connector'} · ${c.tools} tools`}
                      </Text>
                    )}
                  </Box>
                ))}
            {!isUnfolded && !shownConnectors.length ? <Text key="conn-none" size="caption" dimColor>none used yet</Text> : null}
            {canFold ? (
              <Button
                key="conn-more"
                plain
                dimColor
                label={isUnfolded ? 'Show less ▴' : `Show all ${allConnectors.length} ▾`}
                onPress={() => void update($, connectorsOpen, v => !v)}
              />
            ) : null}
          </Box>
        </Box>
      ) : null,
      ev && has('connected') ? (
        line(
          'd-plugins',
          'Plugins',
          ev.plugins.length ? ev.plugins.join(', ') : 'none',
          ev.plugins.length ? `${ev.plugins.length} on` : undefined,
        )
      ) : null,
    ]),
    <Box key="d-foot" flexDirection="row" justifyContent="space-between" alignItems="center" paddingTop={isTerminal ? 1 : 'xs'}>
      {isNarrow || isPane ? null : <Text size="caption" dimColor>/band stats · /band skills · /band settings</Text>}
      <Box flexDirection="row" flexWrap="wrap" columnGap="md" rowGap="xs" alignItems="center" flexShrink={1}>
        {smallButton({ Text, Button }, 'card-changes', 'Changes', () => void $.ui.open({ id: CHANGES_PANE, title: 'Last turn changed' }), { dimColor: true })}
        {smallButton({ Text, Button }, 'card-updates', 'Updates', () => void $.ui.open({ id: UPDATES_PANE, title: 'Updates' }), { dimColor: true })}
        {smallButton({ Text, Button }, 'card-insights', 'Insights', () => void $.ui.open({ id: INSIGHTS_PANE, title: 'Insights' }), { dimColor: true })}
        {smallButton({ Text, Button }, 'recap', 'Recap', () => void $.ui.open({ id: RECAP_PANE, title: 'This session' }), { dimColor: true })}
        {smallButton({ Text, Button }, 'prompts', 'Prompts', () => void $.ui.open({ id: PROMPTS_PANE, title: 'Saved prompts' }), { dimColor: true })}
        {smallButton({ Text, Button }, 'settings', 'Settings', () => void $.ui.open({ id: SETTINGS_PANE, title: 'Band settings' }), { dimColor: true })}
        {smallButton({ Text, Button }, 'tidy', 'Tidy', () => void usageCommand($, 'tidy'), { dimColor: true })}
        {smallButton({ Text, Button }, 'hide', 'Hide', () => void usageCommand($, 'hide'), { dimColor: true })}
      </Box>
    </Box>,
  ]
}

/** Opens a pane in front. Opening one that is already there behind another does not raise it, so it is closed first. */
async function showPane($: EngineInterface, id: string, title: string) {
  const closed = $.ui.close({ id })
  await closed.catch(() => undefined)
  await $.ui.open({ id, title })
}

// Why the last draw on each surface left the band off the screen; undefined when it was drawn. Not in $.state: drawing may not write it.
const lastDraw = new Map<string, string | undefined>()
const FOLDED = 'it is folded. Press Ctrl+X, then Ctrl+A, to unfold it.'

/** What keeps a band that is switched on off the screen, as far as cockpit can tell. */
async function whyNotSeen($: EngineInterface): Promise<string | undefined> {
  // The first reading can have failed; without one there is nothing to draw.
  if ((await read($, usage)) === null && !isBooting) await boot($).catch(() => undefined)
  if ((await read($, usage)) === null) return 'Claude Code has not given cockpit its usage numbers yet. Send a message, and it appears after the reply.'
  const asked = $.session.surfaces()
  const surfaces = await asked.catch(() => undefined)
  if (!surfaces) return undefined
  if (!surfaces.length) return 'this session has no screen cockpit can draw on. Open it in a terminal or in the Code tab of the desktop app.'
  if (surfaces.some(x => lastDraw.has(x) && !lastDraw.get(x))) return undefined
  return surfaces.map(x => lastDraw.get(x)).find(Boolean) ?? 'this app has not drawn it yet. If it stays away, restart Claude Code.'
}

async function bandShown($: EngineInterface) {
  const why = await whyNotSeen($)
  return why ? `The band is on, but you can't see it: ${why}` : 'Band shown.'
}

async function usageCommand($: EngineInterface, args: string): Promise<string> {
  const [verb = 'toggle', chip] = args.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const p = await storedPrefs($)
  const save = (changed: Prefs) => savePrefs($, changed)
  switch (verb) {
    case 'toggle':
      // Someone who can't see the band wants it back, not hidden.
      if (!p.isHidden && !(await whyNotSeen($))) return usageCommand($, 'hide')
      return usageCommand($, 'show')
    case 'show':
      await save({ ...p, isHidden: false })
      return bandShown($)
    case 'hide':
      await save({ ...p, isHidden: true })
      return 'Band hidden. `/band` shows it again.'
    case 'fold':
      await save({ ...p, isFolded: !p.isFolded })
      return p.isFolded ? 'Band unfolded.' : 'Band folded. `/band fold` again unfolds it.'
    case 'tidy':
      await save({ ...p, isHidden: false, isFolded: false })
      await update($, isTidying, () => true)
      return 'Click ✕ next to anything on the band to take it off.'
    case 'on':
    case 'off': {
      if (!chip || !CHIPS.includes(chip as Chip)) return `Name a chip: ${CHIPS.join(', ')}.`
      const off = verb === 'off' ? [...new Set([...p.off, chip as Chip])] : p.off.filter(c => c !== chip)
      await save(withPatch(p, { off }))
      return `${chip} ${verb}.`
    }
    case 'reset':
      if (chip === 'all') {
        await save(resetPrefs(p, true))
        return 'Settings, pinned skills and hidden modes are back to Balanced.'
      }
      await save(resetPrefs(p, false))
      return 'Settings are back to Balanced. Pinned skills and hidden modes kept; `/band reset all` clears them too.'
    case 'prompts':
      await showPane($, PROMPTS_PANE, 'Saved prompts')
      return 'Saved prompts pane opened.'
    case 'recap':
      await showPane($, RECAP_PANE, 'This session')
      return 'Session recap opened.'
    case 'insights':
      await showPane($, INSIGHTS_PANE, 'Insights')
      return 'Insights opened.'
    case 'changes':
      await showPane($, CHANGES_PANE, 'Last turn changed')
      return 'Changes pane opened.'
    case 'details':
      await showPane($, DETAILS_PANE, 'Details')
      return 'Details pane opened.'
    case 'agents':
      await showPane($, AGENTS_PANE, 'Agents')
      return 'Agents pane opened.'
    case 'rules': {
      const { id, list } = await chatRules($)
      if (chip === 'clear') {
        await update($, rules, () => ({ id, list: [] }))
        return 'Rules cleared for this chat.'
      }
      if (!list.length) return 'No rules in this chat yet. Write one in a prompt, such as "don\'t touch config.json", and Claude is told again after each compact.'
      return [p.keepRules ? 'Claude is told these again after each compact:' : 'Repeating rules is off (/band settings alerts). Your rules in this chat:', ...list.map(x => `- ${x}`), 'Forget them: /band rules clear'].join('\n')
    }
    case 'updates':
      await showPane($, UPDATES_PANE, 'Updates')
      return 'Updates pane opened.'
    case 'pin':
    case 'unpin': {
      const name = args.trim().split(/\s+/)[1]?.replace(/^\//, '')
      if (!name) return p.pinned.length ? `Pinned: ${p.pinned.map(x => `/${x}`).join(', ')}` : 'No pinned skills. `/band pin <skill>` adds one.'
      const has = p.pinned.includes(name)
      const skills = (await read($, env))?.skills ?? []
      if (verb === 'pin' && !has && skills.length && !skills.some(x => x.name === name)) return `No skill is called ${name}. /band skills lists them.`
      if ((verb === 'pin') === has) return verb === 'pin' ? `/${name} is already pinned.` : `/${name} is not pinned.`
      await togglePin($, name)
      return verb === 'pin' ? `/${name} pinned: Claude loads it in every session, this one included.` : `/${name} unpinned.`
    }
    case 'settings':
      if (chip && !SETTINGS_GROUPS.includes(chip)) return `Name a group: ${SETTINGS_GROUPS.join(', ')}.`
      // Only the group that was asked for, so it is in sight without scrolling.
      if (chip) await update($, settingsOpen, () => [chip])
      await showPane($, SETTINGS_PANE, 'Band settings')
      // Once it is drawn, the group asked for moves into sight.
      if (chip) {
        $.clock.after(200, async () => {
          const scrolled = $.ui.scroll({ in: SETTINGS_PANE, to: { key: `grp-${chip}` }, block: 'start' })
          await scrolled.catch(() => undefined)
        })
      }
      return 'Settings pane opened.'
    case 'welcome':
      await update($, welcome, () => true)
      return p.isHidden ? 'The band is hidden, so the welcome card has nowhere to show. Run `/band show` first.' : (await whyNotSeen($)) ? bandShown($) : 'Welcome card shown.'
    case 'skills':
      await showPane($, SKILLS_PANE, 'Skills')
      return 'Skills pane opened.'
    case 'chips':
      return CHIPS.map(c => `${p.off.includes(c) ? '○' : '●'} ${c}`).join('\n')
    case 'stats': {
      await bank($)
      const l = await read($, life)
      if (!l) return 'No figures yet.'
      const names = ACHIEVEMENTS.filter(a => l.unlocked.includes(a.id)).map(a => `🏅 ${a.name}`)
      return [
        `Today: ${usd(l.todayUsd)} · ${span(l.todayMins)}`,
        `Last 7 days: ${usd(l.weekUsd)} · ${hours(l.weekMins)}`,
        `Streak: ${l.streak} day${l.streak === 1 ? '' : 's'}`,
        `Records: ${span(l.records.mins)} session · ${usd(l.records.usd)} session · ${l.records.tools} tool calls`,
        `All time: ${l.lifetime.sessions} sessions · ${l.lifetime.turns} prompts · ${l.lifetime.tools} tool calls · ${usd(l.lifetime.usd)}`,
        `Achievements ${l.unlocked.length}/${ACHIEVEMENTS.length}:`,
        ...(names.length ? names : ['none yet']),
      ].join('\n')
    }
    default:
      return [
        '/band          show or hide the band',
        '/band hide · /band show   hide or show the band',
        '/band fold     fold the band to its essentials, or unfold it',
        '/band tidy     a ✕ next to each chip, to take it off the band',
        '/band stats    today, week, streak, records, achievements',
        '/band insights where your usage went: by day, project and model',
        '/band skills   browse every skill, click one to use it',
        '/band chips    which chips are on',
        `/band off <chip> · /band on <chip>   (${CHIPS.join(', ')})`,
        '/band prompts  saved prompts: use, add, delete',
        '/band changes  what the last turn changed',
        '/band details  context, limits, cost and your setup, in a pane',
        '/band agents   which agents are working, and on what',
        '/band rules    your "don\'t touch" rules, repeated to Claude after a compact (/band rules clear)',
        '/band updates  Claude Code and cockpit versions, and how to update',
        '/band recap    what this session did, and what is left',
        '/band settings every option, in a pane',
        `/band settings <group>   open it at one group (${SETTINGS_GROUPS.join(', ')})`,
        '/band welcome  show the welcome card again',
        '/band pin <skill> · /band unpin <skill>   load a skill in every session',
        '/band reset    settings back to Balanced (pinned skills and hidden modes stay)',
        '/band reset all   settings, pinned skills and hidden modes back to Balanced',
      ].join('\n')
  }
}

// ---- updates: Claude Code and cockpit, checked at most once every few hours ----

let checking = false
let lastCheck = 0

/** The newest version a URL's JSON names, or undefined when it cannot be read. */
async function fetchVersion($: EngineInterface, url: string) {
  try {
    const r = await $.http.fetch(url, { timeoutMs: 8000 })
    return r.ok ? versionOf(r.text) : undefined
  } catch {
    return undefined
  }
}

/** The folder cockpit runs from. */
function pluginRoot($: EngineInterface) {
  return $.plugin.root
}

/** Runs a command; on Windows a `claude` from npm is a script, which only cmd can start. */
async function runTool($: EngineInterface, argv: string[], timeoutMs: number) {
  try {
    return await $.process.run(argv, { timeoutMs })
  } catch (err) {
    if (argv[0] !== 'claude' || /tim(ed|e) ?out/i.test(String(err))) throw err
    return $.process.run(['cmd', '/c', ...argv], { timeoutMs })
  }
}

/** The Claude Code version on this computer, or undefined when `claude` can't be started from here. */
async function installedClaude($: EngineInterface) {
  const run = await runTool($, ['claude', '--version'], 10_000).catch(() => undefined)
  return run?.exitCode === 0 ? /^\d+\.\d+\.\d+/.exec(run.stdout.trim())?.[0] : undefined
}

/** The Install button on a popular plugin: asks once more, installs it, then suggests its skills. */
async function installPopular($: EngineInterface, name: string) {
  if (await read($, updating)) return
  if ((await read($, installArmed)) !== name) return void (await update($, installArmed, () => name))
  const say = (text: string) => $.ui.toast(text, { place: 'bar', key: 'usage-install' })
  await update($, updating, () => name)
  try {
    const run = await runTool($, installArgv(name), 300_000)
    if (run.exitCode === 0) {
      say(`${name} is installed. If it does not work here in a moment, start a new session.`)
      await update($, hints, was => ({ draft: was.draft, items: was.items }))
      $.clock.after(3000, () => void refreshEnv($).then(() => suggestLate($)).catch(() => undefined))
    } else {
      const why = `${run.stderr}\n${run.stdout}`.trim().split(/\r?\n/).filter(Boolean)[0]?.slice(0, 160)
      say(`${name} was not installed${why ? `: ${why}` : '.'}`)
    }
  } catch {
    say(`Could not install from here. In a terminal, run: ${installArgv(name).join(' ')}`)
  } finally {
    await update($, updating, () => null)
    await update($, installArmed, () => null)
  }
}

/** The ✕ on a popular plugin: it is not offered again. */
async function refusePopular($: EngineInterface, name: string) {
  await change<string[]>($, 'popularNo', [], was => [...new Set([...was, name])])
  await update($, hints, was => ({ draft: was.draft, items: was.items }))
  $.ui.toast(`${name} will not be offered again.`, { place: 'bar', key: 'usage-install' })
}

/** The Update button: runs the update, then says what happened and what is left to do. */
async function runUpdate($: EngineInterface, item: { name: string; latest?: string }) {
  if (await read($, updating)) return
  await update($, updating, () => item.name)
  const say = (text: string) => $.ui.toast(text, { place: 'bar', key: 'usage-update' })
  const isListed = isFromMarketplace(pluginRoot($))
  let isPulled = false
  try {
    for (const argv of updateSteps(item.name, pluginRoot($))) {
      const run = await runTool($, argv, 600_000)
      if (run.exitCode === 0) continue
      const why = `${run.stderr}\n${run.stdout}`.trim().split(/\r?\n/).filter(Boolean)[0]?.slice(0, 160)
      return void say(`The update did not finish${why ? `: ${why}` : '.'} You can copy the command and run it yourself.`)
    }
    if (item.name !== CLAUDE) {
      isPulled = true
      return void say(isListed ? `cockpit ${item.latest ?? ''} is installed. Restart Claude Code to use it.` : 'cockpit is updated. It reloads by itself.')
    }
    const installed = await installedClaude($)
    const stored = await $.store.get('updatesSeen')
    const seen = (stored ?? {}) as UpdatesSeen
    const isDone = !!installed && !isNewer(item.latest, installed)
    await change<UpdatesSeen>($, 'updatesSeen', seen, was => ({ ...was, installed, notOffered: isDone ? undefined : item.latest }))
    say(isDone ? `Claude Code ${installed} is installed. Restart it to use it.` : 'Claude Code found no newer version for this computer yet.')
  } catch {
    say('Could not start the update from here. Copy the command and run it in a terminal.')
  } finally {
    // A folder reloads a moment after the pull: until then the old version still runs.
    if (item.name === CLAUDE || isListed || !isPulled) await update($, updating, () => null)
    else $.clock.after(4000, () => void update($, updating, () => null))
    await checkUpdates($).catch(() => undefined)
  }
}

/**
 * Compares what runs now with the newest Claude Code (npm) and cockpit (its
 * GitHub repo). The web is asked only when the stored answer is older than
 * CHECK_EVERY_MS, or when `force` is set by "Check now"; no model is called.
 */
async function checkUpdates($: EngineInterface, force = false) {
  if (checking) return
  checking = true
  lastCheck = Date.now()
  try {
    const stored = await $.store.get('updatesSeen')
    let seen = (stored ?? {}) as UpdatesSeen
    if (force || !seen.checkedAt || Date.now() - seen.checkedAt >= CHECK_EVERY_MS) {
      const channelAsked = $.settings.read({ key: 'autoUpdatesChannel' })
      const channel = await channelAsked.catch(() => undefined)
      const [claude, cockpit, installed] = await Promise.all([fetchVersion($, claudeUrl(channel)), fetchVersion($, COCKPIT_LATEST_URL), installedClaude($)])
      if (claude || cockpit) {
        seen = { ...seen, checkedAt: Date.now(), claude: claude ?? seen.claude, cockpit: cockpit ?? seen.cockpit, installed }
        const found = seen
        await change<UpdatesSeen>($, 'updatesSeen', found, () => found)
      } else if (force) $.ui.toast('Could not reach the update sources. Check your connection.', { place: 'bar', key: 'usage-updates' })
    }
    const v = await $.session.version()
    const claude = v.base ?? v.version
    const items = buildItems({ claude, cockpit: COCKPIT_VERSION, root: pluginRoot($) }, seen)
    await update($, updates, () => ({ checkedAt: seen.checkedAt, items, isBelowMinimum: cmpVersion(claude, MIN_CLAUDE) < 0 }))
  } finally {
    checking = false
  }
}

/** For a draft typed while cockpit, the skills or the connectors were still loading: suggest now. */
async function suggestLate($: EngineInterface) {
  const asked = $.prompt.read()
  // Text pasted before cockpit was listening brought no event, so the box itself is read too.
  const box = await asked.catch(() => undefined)
  const draft = (await read($, hints)).draft || box?.text
  if (draft) await rehint($, draft).catch(() => undefined)
}

/** Recomputes the suggestions for the draft now in the prompt box. */
async function rehint($: EngineInterface, draft: string) {
  const ev = await read($, env)
  // Skills still loading: the tips and the Improve button do not need them.
  if (!ev || !Array.isArray(ev.skills)) return void (await update($, hints, () => ({ draft, items: [] })))
  const used = (await read($, skillsUsed)).map(x => x.split(':').pop() ?? x)
  // Skills picked from suggestions before rank a little higher.
  const picks = await $.store.get('picks')
  const picked = Object.keys((picks ?? {}) as Record<string, number>)
  const p = await getPrefs($)
  const max = { skills: p.maxSkills, connectors: p.maxConnectors }
  const items = p.suggest ? suggest(draft, ev.skills, ev.connectors.map(c => c.name), [...used, ...picked], max) : []
  const isLong = draft.trim().length >= 12 && !draft.trim().startsWith('/')
  const storedNo = await $.store.get('popularNo')
  const refused = (storedNo ?? []) as string[]
  // A connector for the same service already does the job.
  const have = [...ev.plugins, ...ev.pluginsOff, ...ev.connectors.map(c => c.name), ...refused]
  const popular = p.suggest && p.popular && isLong ? popularFor(askedSkills(draft), ev.skills.map(s => s.name), have) : undefined
  const found = popular ? { draft, items, popular } : { draft, items }
  await update($, hints, was => (JSON.stringify(was) === JSON.stringify(found) ? was : found))
}

/** Follows the task list from TodoWrite, or from the app's plan tool and its advance steps. */
function nextTodos(prev: Todo[], tool: string, input: Record<string, unknown>): Todo[] | undefined {
  const asList = (v: unknown) =>
    Array.isArray(v)
      ? v
          .map(x => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {}))
          .map(x => ({ content: String(x.content ?? x.subject ?? ''), status: String(x.status ?? 'pending') }))
          .filter(x => x.content)
      : undefined
  if (tool === 'TodoWrite') return asList(input.todos)
  if (!/update_plan$/.test(tool)) return undefined
  const fresh = asList(input.items)
  if (fresh) return fresh
  const list = prev.map(x => ({ ...x }))
  const done = Array.isArray(input.done) ? (input.done as number[]) : []
  for (const n of done) if (list[n - 1]) list[n - 1]!.status = 'completed'
  if (input.advance === true) {
    const at = list.findIndex(x => x.status === 'in_progress')
    if (at >= 0) list[at]!.status = 'completed'
    const nxt = list.findIndex(x => x.status === 'pending')
    if (nxt >= 0) list[nxt]!.status = 'in_progress'
  }
  if (typeof input.start === 'number' && list[input.start - 1]) list[input.start - 1]!.status = 'in_progress'
  return list
}

/** Line counts for the files a turn edited, from Git when it can tell. */
async function measureChanges($: EngineInterface, files: string[]): Promise<FileChange[]> {
  if (!files.length) return []
  try {
    const diff = ['git', '-c', 'core.quotepath=off', 'diff', '--numstat', 'HEAD']
    let run = await $.process.run([...diff, '--', ...files], { timeoutMs: 3000 })
    // Git refuses the whole list when one file is outside the repository, like a plan or a memory file.
    if (run.exitCode !== 0) run = await $.process.run(diff, { timeoutMs: 3000 })
    if (run.exitCode !== 0) throw new Error('not git')
    const counts = new Map<string, { added: number; removed: number }>()
    for (const line of run.stdout.split(/\r?\n/)) {
      const [a, r, path] = line.split('\t')
      if (path) counts.set(path.replace(/\\/g, '/'), { added: Number(a) || 0, removed: Number(r) || 0 })
    }
    return files.map(f => {
      const norm = f.replace(/\\/g, '/')
      const hit = [...counts].find(([path]) => norm === path || norm.endsWith(`/${path}`))?.[1]
      return { path: f, ...hit }
    })
  } catch {
    return files.map(path => ({ path }))
  }
}

async function loadSaved($: EngineInterface) {
  const list = await $.store.get('saved')
  await update($, saved, () => (Array.isArray(list) ? (list as string[]) : STARTER_PROMPTS))
}

async function storeSaved($: EngineInterface, f: (list: string[]) => string[]) {
  const list = await change<string[]>($, 'saved', STARTER_PROMPTS, f)
  await update($, saved, () => list)
}

let typing: Timer | undefined

/** The last prompt sent: an edit reported after it, as when Enter comes right with the last letter, is old news. */
let sentNow = { text: '', at: 0 }

/** Whether the person sent a prompt. An origin the engine can't tell counts as theirs. */
const isPerson = (kind?: string) => kind == null || ['composer', 'bridge', 'sdk', 'unclassified'].includes(kind)

/** Risky calls that were allowed and started, by call id. */
const ranCalls = new Set<string>()

/** The risks in a call that the person asked to be asked about. */
const risksToAsk = (p: Prefs, tool: string, input: unknown) =>
  p.riskAsk ? risksOf(tool, (input ?? {}) as Record<string, unknown>).filter(x => !p.riskOff.includes(x)) : []

/** Suggestions are computed once per pause in typing, whichever event reports the text. */
function suggestAfterPause($: EngineInterface, text: string) {
  typing?.cancel()
  if (Date.now() - sentNow.at < 1000 && text && sentNow.text.startsWith(text.trim())) return
  typing = $.clock.after(400, () => void rehint($, text))
}

// A reload (saving a file, a git pull) brings no session.start and starts with empty state,
// so a band draw with no usage yet boots instead of waiting for the next reply.
let isBooting = false
let tick: Timer | undefined

/**
 * Everything the band needs, read fresh: usage and limits, prefs, model and effort, git, modes,
 * skills and connectors, updates. Also starts the 30-second tick.
 */
async function boot($: EngineInterface) {
  isBooting = true
  try {
    await bootNow($)
  } finally {
    isBooting = false
  }
}

async function bootNow($: EngineInterface) {
  $.ui.status(undefined)
  const u = await $.session.usage()
  await remember($, toUsage(u, u.startedAt))
  await update($, now, () => Date.now())
  const storedPrefs = await $.store.get('prefs')
  let hasHistory = false
  for (const k of ['days', 'lifetime', 'records', 'saved', 'unlocked', 'updatesSeen', 'knownModes', 'picks']) {
    const kept = await $.store.get(k)
    if (kept != null) hasHistory = true
  }
  if (storedPrefs != null) hasHistory = true
  const start = startingPrefs(storedPrefs, hasHistory)
  await update($, prefs, () => start.prefs)
  await update($, prefsLoaded, () => true)
  // Saved once, for new and existing users alike: the first session writes cockpit data, so a later start would otherwise
  // read a new user as an existing one and hand them the 0.6.0 look.
  if (start.isNew) await change<Prefs>($, 'prefs', start.prefs, () => start.prefs)
  const welcomed = await $.store.get('welcomed')
  await update($, welcome, () => !welcomed)
  await loadSaved($)
  await update($, model, () => null)
  try {
    const id = await $.session.model()
    await update($, model, () => modelName(id))
  } catch {}
  try {
    await $.command.register({
      name: 'band',
      description: 'Band: show/hide, stats, or turn chips on and off',
      argumentHint: '[settings | fold | tidy | welcome | skills | prompts | recap | changes | agents | rules [clear] | updates | stats | chips | on <chip> | off <chip> | pin <skill> | unpin <skill> | hide | show | reset [all]]',
    })
  } catch {
    // A refused name must not stop the band from starting.
  }
  tick?.cancel()
  tick = $.clock.every(30_000, async () => {
    const t = Date.now()
    await update($, now, () => t)
    await checkBreak($, t)
    await editPrefs($, p => p).catch(() => undefined) // picks up a change made in another session
    await refillLimits($).catch(() => undefined)
    await Promise.allSettled([refreshModel($), refreshEffort($), refreshGit($), refreshModes($), refreshAgents($), refreshWeather($)])
    if (t - lastCheck >= CHECK_EVERY_MS) void checkUpdates($).catch(() => undefined)
    if (new Date(t).getSeconds() < 30) await bank($) // about once a minute
  })
  // Slow work last, each on its own: none of them can hold up or break the band.
  await Promise.allSettled([refreshGit($), refreshModes($), refreshEnv($), refreshAgents($), bank($), checkUpdates($), refreshWeather($)])
  await suggestLate($)
  // Connectors finish connecting after the session has started, and no event says so.
  for (const ms of [1500, 5000, 15_000]) {
    $.clock.after(ms, async () => {
      await refreshEnv($).catch(() => undefined)
      await suggestLate($)
    })
  }
  await refreshAutoSkills($).catch(() => undefined)
  await refreshEffort($).catch(() => undefined)
}

export const register: Register = on => {
  let fast: Timer | undefined
  let turnModel = ''
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    // Many sessions starting together can keep the store busy: try once more instead of showing an error.
    await boot($).catch(() => void $.clock.after(2000, () => void boot($).catch(() => undefined)))
    return r
  })

  on('session.measure', async ($, e, next) => {
    const prev = await read($, usage)
    let startedAt = prev?.startedAt
    if (startedAt == null) {
      const u = await $.session.usage()
      startedAt = u.startedAt
    }
    await remember($, toUsage(e, startedAt))
    await bank($)
    // A /model or /effort that waited for the session to go idle has landed by now.
    await refreshModel($).catch(() => undefined)
    await refreshEffort($).catch(() => undefined)
    return next(e)
  })

  // A typed /compact, or Claude Code's own: no reading comes until the next reply ends.
  on('session.compact', async ($, e, next) => {
    const r = await next(e)
    if (e.trigger === 'precompute') return r
    // Later, once the summary is in place. A helper agent's own compact, or one that did not happen, has nothing to repeat.
    const isMain = !e.agentId && Boolean(r.messages?.length)
    $.clock.after(1000, () => void refreshUsage($).catch(() => undefined))
    if (isMain) $.clock.after(1000, () => void repeatRulesAloud($).catch(() => undefined))
    return r
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'band' }, async ($, e) => ({ text: await usageCommand($, e.args) })).catch(() => ({
    text: 'cockpit: that command failed.',
    exitCode: 1,
  }))

  on('prompt.edit', async ($, e, next) => {
    const r = await next(e)
    suggestAfterPause($, r.text)
    return r
  }).catch(($, e, next) => next(e)) // suggestions never block typing

  on('prompt.change', async ($, e, next) => {
    suggestAfterPause($, e.text)
    return next(e)
  }).catch(($, e, next) => next(e))

  // A fresh settings pane asks again before "Back to defaults" resets, and starts with nothing to undo or search.
  on('ui.open', { id: SETTINGS_PANE }, async ($, e, next) => {
    await update($, resetArmed, () => false)
    await update($, undo, () => [])
    await update($, pinQuery, () => '')
    return next(e)
  }).catch(($, e, next) => next(e))

  on('prompt.submit', async ($, e, next) => {
    // A finished background task, a schedule or another session also submits prompts: the person's draft, counts and warnings stay.
    if (e.isMeta || !isPerson(e.origin?.kind)) return next(e)
    const t = Date.now()
    const sent = (e as unknown as { text?: unknown }).text
    if (typeof sent === 'string') sentNow = { text: sent.trim(), at: t }
    typing?.cancel() // a prompt sent right after typing would get its suggestions back
    await update($, hints, () => ({ draft: '', items: [] }))
    await update($, improved, () => null)
    await update($, risks, () => [])
    await update($, riskDismissed, d => ({ ...d, labels: [] }))
    if (typeof sent === 'string' && sent.trim()) await update($, promptLog, xs => [...xs, sent.trim()].slice(-40))
    const said = typeof sent === 'string' ? rulesOf(sent) : []
    if (said.length) {
      const { id, list } = await chatRules($)
      await update($, rules, () => ({ id, list: addRules(list, said) }))
    }
    await update($, stats, s => ({ ...s, turns: s.turns + 1 }))
    if (typeof sent === 'string') await chooseModel($, sent).catch(() => undefined)
    await refreshModel($).catch(() => undefined)
    await update($, activity, a =>
      !a || t - a.last > IDLE_GAP_MIN * 60000 ? { since: t, last: t, isBreakShown: false } : { ...a, last: t },
    )
    // Skills set for this session ride along with the next message, unseen by
    // the person: the system prompt is cached, so a change there would wait.
    const here = await read($, sessionSkills)
    if (here.told || (!here.wasTold && !here.on.length && !here.off.length)) return next(e)
    await update($, sessionSkills, s => ({ ...s, told: true, wasTold: true }))
    return next({ ...e, context: [...(e.context ?? []), sessionSkillNote(here)] })
  }).catch(($, e, next) => next(e)) // a counter never blocks a prompt

  // Shift+Tab and --dangerously-skip-permissions change the mode without touching the settings.
  on('classic.UserPromptSubmit', async ($, e, next) => {
    if (e.permission_mode) {
      liveMode = e.permission_mode
      await setMode($, liveMode)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // However the model was switched, the chip follows at once.
  // Which skills other plugins load at the start is read here, so cockpit never opens the chat's own file.
  on('classic.SessionStart', async ($, e, next) => {
    const r = await next(e)
    const said = (r.additionalContext ?? []).map(text => text.slice(0, 20_000))
    if (said.length) {
      await update($, startContext, () => said)
      await refreshAutoSkills($).catch(() => undefined)
    }
    return r
  }).catch(($, e, next) => next(e))

  on('classic.PostModelSwitch', async ($, e, next) => {
    if (e.to_model) await bank($).catch(() => undefined) // what was spent so far belongs to the model before
    if (e.to_model) await update($, auto, () => ({ pick: null, isPaused: true }))
    if (e.to_model) await update($, model, () => modelName(e.to_model))
    return next(e)
  }).catch(($, e, next) => next(e))

  // Waiting means a question or a permission. A dialog the person opened themselves is no reason to ring.
  on('session.state', async ($, e, next) => {
    const isAsking = e.status === 'waiting' && e.waitingFor !== 'dialog open'
    const was = await read($, isWaiting)
    if (was !== isAsking) await update($, isWaiting, () => isAsking)
    if (isAsking && !was) {
      const p = await getPrefs($)
      if (p.soundAsk) void playSound($, p, 'Claude needs you.').catch(() => undefined)
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (!e.agentId) {
      const t = Date.now()
      const fromUsd = await costNow($)
      await update($, turn, x => ({ ...x, startedAt: t, fromUsd }))
      await update($, turnFiles, () => [])
      await update($, now, () => t)
      fast?.cancel()
      fast = $.clock.every(1000, () => void update($, now, () => Date.now()))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId) {
      fast?.cancel()
      fast = undefined
      const usdNow = await costNow($)
      const isFirst = (await read($, turn)).lastMs == null
      // Compacting ends a "turn" of no length: keep the time and cost of the last real reply.
      await update($, turn, x => e.durationMs < 1000 ? { lastMs: x.lastMs, lastUsd: x.lastUsd } : ({
        lastMs: e.durationMs,
        lastUsd: usdNow != null && x.fromUsd != null ? Math.max(0, usdNow - x.fromUsd) : undefined,
      }))
      // The first reply of a session makes the context figure a real one.
      if (isFirst) await refreshUsage($)
      await refillLimits($).catch(() => undefined)
      const edited = await read($, turnFiles)
      if (e.durationMs >= 1000 || edited.length) await update($, lastTurn, () => [])
      if (edited.length) {
        const changes = await measureChanges($, edited)
        await update($, lastTurn, () => changes)
      }
      await update($, activity, a => a && { ...a, last: Date.now() })
      await Promise.allSettled([
        refreshGit($),
        refreshModes($),
        refreshEnv($),
        refreshModel($),
        refreshEffort($),
      ])
    }
    await refreshAgents($, e.agentId).catch(() => undefined)
    if (!e.agentId && e.reason === 'answer') {
      const p = await getPrefs($)
      // Helper agents still at work bring Claude back by itself, so that is not the end yet.
      if (p.soundDone && e.durationMs >= Math.max(1000, p.soundAfter * 1000) && !(await read($, agents)).length) void playSound($, p, 'Claude is done.').catch(() => undefined)
    }
    if (e.agentId) await bank($).catch(() => undefined) // the engine drops a finished agent soon after
    // Compacting is refused while a turn runs, so let this one end first. After Esc the person is about to type: leave it.
    if (!e.agentId && !e.isAborted && (await getPrefs($)).autoCompact) $.clock.after(1500, () => void autoCompact($).catch(() => undefined))
    return r
  })

  on('agent.spawn', async ($, e, next) => {
    const r = await next(e)
    await refreshAgents($).catch(() => undefined)
    return r
  }).catch(($, e, next) => next(e)) // a counter never blocks an agent

  // Ask first: a risky command waits for the person, in Claude Code's own dialog. A denied one stays denied.
  // A safety net, not a wall: a command written to hide what it does gets past the rules.
  on('tool.check', async ($, e, next) => {
    const p = await getPrefs($)
    const found = risksToAsk(p, e.tool, e.input)
    if (!found.length) return next(e)
    // What someone else refuses stays refused. Fixed answers, so the plugin directory can read them.
    const r = await next(e)
    if (r.decision === 'deny') return { decision: 'deny', reason: r.reason }
    return { decision: 'ask', reason: `cockpit: ${found.join(', ')}. Ask first is on in /band settings risk.` }
  }).catch(($, e, next) => next(e))

  // The dialog does not show that reason, so say above it why Claude is asking. Terminal only.
  on('ui.render', { component: 'Ask' }, async ($, e, next) => {
    const found = risksToAsk(await getPrefs($), e.props.tool, e.props.input)
    if (!found.length) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Text color="error">{`⚠ cockpit: ${found.join(', ')}. You chose to be asked first (/band settings risk).`}</Text>
        {await next(e)}
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // Heard only for a call that was allowed, so a refused one can be told from one that failed.
  on('tool.run', ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    if (e.tool_use_id && (risksOf(e.tool, input).length || isTestRun(input.command))) ranCalls.add(e.tool_use_id)
    return next(e)
  }).catch(($, e, next) => next(e))

  // Pinned skills: one short section at the end of the system prompt. It is
  // read once, as the session starts, so pinning mid-session applies next time
  // and the prompt cache is not broken by a change.
  let pinnedAtStart: string[] | undefined
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    // Leave teammates' and analysis prompts as they are.
    if (e.traits.includes('teammate') || e.traits.includes('analysis')) return r
    pinnedAtStart ??= (await getPrefs($)).pinned
    if (!pinnedAtStart.length) return r
    return { sections: [...r.sections, { id: 'cockpit:pinned-skills', text: pinnedSection(pinnedAtStart), scope: 'session' as const }] }
  }).catch(($, e, next) => next(e))

  // Remembers the effort level each request used, for the band.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId) return yield* next(e)
    if (e.index === 0) turnModel = e.model
    const u = await read($, usage)
    const sent = { ...e, ...autoStep(await activeAuto($), e.model, turnModel, u?.context?.tokens ?? 0) }
    // What the request really runs on.
    if (sent.model) await update($, model, () => modelName(sent.model))
    if (sent.effort != null) await update($, effortNow, () => String(sent.effort))
    return yield* next(sent)
  })

  on('skill.prompt', async ($, e, next) => {
    await update($, skillsUsed, xs => (xs.includes(e.skill) ? xs : [...xs, e.skill]))
    return next(e)
  }).catch(($, e, next) => next(e)) // tracking never blocks a skill

  on('tool.call', async ($, e, next) => {
    const file = EDITORS.has(e.tool) && 'file_path' in e && typeof e.file_path === 'string' ? e.file_path : undefined
    await update($, stats, (s: Stats) => ({
      turns: s.turns,
      tools: s.tools + 1,
      files: file && !s.files.includes(file) ? [...s.files, file] : s.files,
      byTool: (() => {
        const label = toolLabel(e.tool)
        const by = s.byTool ?? {}
        return label ? { ...by, [label]: (by[label] ?? 0) + 1 } : by
      })(),
    }))
    if (file) await update($, turnFiles, xs => (xs.includes(file) ? xs : [...xs, file]))
    const input = e as unknown as Record<string, unknown>
    const found = risksOf(e.tool, input)
    const before = await read($, risks)
    if (found.length) {
      await update($, risks, xs => [...new Set([...xs, ...found])])
      // A new risky action brings its warning back, even one that was hidden before.
      await update($, riskDismissed, d => ({ ...d, labels: d.labels.filter(l => !found.includes(l)) }))
    }
    const prevTodos = await read($, todos)
    const list = nextTodos(prevTodos, e.tool, input)
    if (list) await update($, todos, () => list)
    // The Skill tool is how most skills run; skill.prompt alone misses those.
    const skill = e.tool === 'Skill' && 'skill' in e && typeof e.skill === 'string' ? e.skill : undefined
    if (skill) await update($, skillsUsed, xs => (xs.includes(skill) ? xs : [...xs, skill]))
    const server = /^mcp__(.+?)__/.exec(e.tool)?.[1]
    if (server) await update($, serversUsed, xs => (xs.includes(server) ? xs : [...xs, server]))
    const r = await next(e)
    if (r.deny == null && !r.isError) {
      const tasks = taskStep(await read($, todos), e.tool, input, r)
      if (tasks) await update($, todos, () => tasks)
    }
    const hasRun = e.tool_use_id != null && ranCalls.delete(e.tool_use_id)
    // Refused, so nothing happened: take back the warnings this call added.
    if (found.length && !hasRun && (r.deny != null || r.isError)) await update($, risks, xs => xs.filter(l => before.includes(l) || !found.includes(l)))
    if (file && isCode(file) && r.deny == null && !r.isError) await update($, tested, () => 'none' as const)
    // An error on a call that never ran is a refusal, not a failed test.
    if (isTestRun(input.command) && r.deny == null && (hasRun || !r.isError)) {
      const out = (r.result ?? {}) as { stdout?: unknown; stderr?: unknown }
      const text = [r.text, out.stdout, out.stderr].filter(x => typeof x === 'string').join('\n')
      const end = input.run_in_background === true ? ('unclear' as const) : endOf(input.command, r.isError === true, text)
      await update($, tested, () => end)
    }
    return r
  }).catch(($, e, next) => next(e)) // a counter never blocks a tool call

  on('ui.render', { component: 'Pane', requestId: SKILLS_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    const skTh = (await getPrefs($)).theme
    const ev = await read($, env)
    const usedNames = (await read($, skillsUsed)).map(x => x.split(':').pop() ?? x)
    if (!ev) return emptyLine(Text, 'no-skills', 'Loading skills…')

    const groups = new Map<string, typeof ev.skills>()
    for (const sk of ev.skills) {
      const g = sk.plugin ?? 'Your own'
      groups.set(g, [...(groups.get(g) ?? []), sk])
    }
    const pr = await getPrefs($)
    const pinnedHere = ev.skills.filter(sk => pr.pinned.includes(sk.name) && !usedNames.includes(sk.name))
    const row = (sk: (typeof ev.skills)[number], from = '') => (
      <Box key={`sk-${from}${sk.plugin ?? ''}-${sk.name}`} flexDirection="column">
        <Box flexDirection="row" gap="md" alignItems="center">
          <Button key={`${from}pick-${sk.name}`} plain label={`/${sk.name}`} onPress={() => void startWith($, `/${sk.name} `)} />
          <Button
            key={`${from}pin-${sk.name}`}
            plain
            dimColor={!pr.pinned.includes(sk.name)}
            label={pr.pinned.includes(sk.name) ? '📌 Remove pin' : 'Pin'}
            onPress={() => void togglePin($, sk.name)}
          />
        </Box>
        {sk.description ? (
          <Text size="caption" dimColor maxLines={isTerminal ? 1 : 2}>{skillAbout(sk.description)}</Text>
        ) : null}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={isTerminal ? 'md' : 'sm'}>
        <Text size="caption" dimColor>A skill is a guide Claude follows for one kind of task. Click its name to put it in your prompt. Pin it to have Claude load it in every session.</Text>
        {usedNames.length ? (
          <Box key="g-used" flexDirection="column" gap="xs">
            <Text weight="semibold" color={color(skTh, 'accent', e.surface)}>Used this session</Text>
            {ev.skills.filter(sk => usedNames.includes(sk.name)).map(sk => row(sk, 'used-'))}
          </Box>
        ) : null}
        {pinnedHere.length ? (
          <Box key="g-pinned" flexDirection="column" gap="xs">
            <Text weight="semibold" color={color(skTh, 'accent', e.surface)}>Pinned: Claude loads these every session</Text>
            {pinnedHere.map(sk => row(sk, 'pinned-'))}
          </Box>
        ) : null}
        {[...groups].sort((a, b) => a[0].localeCompare(b[0])).map(([g, list]) => (
          <Box key={`g-${g}`} flexDirection="column" gap="xs">
            <Text weight="semibold" color={color(skTh, 'accent', e.surface)}>{`${g} · ${list.length}`}</Text>
            {list.map(sk => row(sk))}
          </Box>
        ))}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: RECAP_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const sent = await read($, promptLog)
    const s = await read($, stats)
    const list = await read($, todos)
    const skillList = (await read($, skillsUsed)).map(x => x.split(':').pop() ?? x)
    const u = await read($, usage)
    const open = list.filter(x => x.status !== 'completed')
    const th = (await getPrefs($)).theme
    const head = (title: string) => (
      <Box key={`rh-${title}`} paddingTop="sm">
        <Text weight="semibold" color={color(th, 'accent', e.surface)}>{title}</Text>
      </Box>
    )
    const short = (x: string) => (x.length > 90 ? `${x.slice(0, 87)}…` : x).replace(/\s+/g, ' ')
    return (
      <Box flexDirection="column" gap="xs">
        <Text size="caption" dimColor>
          {`${sent.length} prompts · ${s.tools} tool calls · ${s.files.length} files edited${u?.usd != null ? ` · ${usd(u.usd)}` : ''}`}
        </Text>
        {head(`Still open (${open.length})`)}
        {open.length ? (
          open.map((x, i) => (
            <Text key={`todo-${i}`} size="caption" color={x.status === 'in_progress' ? color(th, 'accent', e.surface) : undefined}>
              {`${x.status === 'in_progress' ? '▶' : '○'} ${x.content}`}
            </Text>
          ))
        ) : (
          emptyLine(Text, 'no-todos', list.length ? 'Everything on the task list is done.' : 'No task list yet.')
        )}
        {head('You asked')}
        {sent.length ? (
          sent.map((x, i) => <Text key={`asked-${i}`} size="caption">{`${i + 1}. ${short(x)}`}</Text>)
        ) : (
          emptyLine(Text, 'no-asked', 'No prompts yet.')
        )}
        {head('Files edited')}
        {emptyLine(Text, 'files', s.files.length ? s.files.map(f => f.split(/[\\/]/).pop()).join(', ') : 'No files edited yet.')}
        {skillList.length ? head('Skills used') : null}
        {skillList.length ? <Text size="caption" dimColor>{skillList.join(', ')}</Text> : null}
        <Box key="recap-actions" flexDirection="row" flexWrap="wrap" gap="md" paddingTop="sm">
          <Button
            key="recap-ask"
            plain
            label="Ask Claude for a summary"
            onPress={() => void $.prompt.fill({ text: 'Summarize what we did this session and what is still left, in 5 short bullets' })}
          />
          {open.length ? (
            <Button key="recap-continue" plain label="Continue the open tasks" onPress={() => void $.prompt.fill({ text: `Continue with the open tasks: ${open.map(x => x.content).join('; ')}` })} />
          ) : null}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: INSIGHTS_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    await read($, life) // draws again after each count
    const days = await load<Record<string, Day>>($, 'days', {})
    const spend = await load<Record<string, DaySpend>>($, 'spend', {})
    const t = Date.now()
    // From noon, so a day with a clock change is not skipped or counted twice.
    const noon = new Date(t).setHours(12, 0, 0, 0)
    const x = insightsOf(days, spend, Array.from({ length: 14 }, (_, i) => dayKey(noon - (13 - i) * 86_400_000)))
    if (!x.usd && !x.mins) return emptyLine(Text, 'no-insights', 'Nothing counted in the last 7 days yet.')
    const th = (await getPrefs($)).theme
    const week = (await read($, usage))?.limits.find(l => l.kind === 'seven_day')
    const endsAt = weekEndsAt(week, t)
    const dayName = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric' })
    const top = Math.max(...x.days.map(d => d.usd), 0.01)
    const isTerminal = e.surface === 'terminal'
    const change = x.change == null ? '' : x.change === 0 ? 'same as the 7 days before' : `${Math.abs(x.change)}% ${x.change > 0 ? 'more' : 'less'} than the 7 days before`
    const weekLine = endsAt == null ? '' : endsAt > 100 ? 'At this pace the weekly limit runs out before it resets.' : `At this pace you use about ${endsAt}% of the weekly limit by its reset.`
    const rows = [
      { title: 'By day', list: x.days.map(d => ({ name: dayName(d.key), share: (d.usd / top) * 100, value: usd(d.usd), more: d.mins && d.mins < FULL_DAY ? hours(d.mins) : '' })) },
      { title: 'By project', list: x.projects.map(p => ({ name: p.name, share: p.percent, value: `${p.percent}%`, more: usd(p.usd) })) },
      { title: 'By model', list: x.models.map(m => ({ name: m.name, share: m.percent, value: `${m.percent}%`, more: usd(m.usd) })) },
      { title: 'Chat and helper agents', list: x.who.map(w => ({ name: w.name === 'agents' ? 'Helper agents' : 'Main chat', share: w.percent, value: `${w.percent}%`, more: usd(w.usd) })) },
    ].filter(g => g.list.length)
    // A day at the cap was counted too high by an old version, so hours would mislead.
    const total = x.days.some(d => d.mins >= FULL_DAY) ? usd(x.usd) : `${usd(x.usd)} · ${hours(x.mins)}`
    const nameWidth = Math.min(20, Math.max(...rows.flatMap(g => g.list.map(y => y.name.length))) + 1)
    const asText = [
      `Claude Code, last 7 days: ${total}${change ? ` (${change})` : ''}`,
      ...(weekLine ? [weekLine] : []),
      ...rows.flatMap(g => ['', g.title, ...g.list.map(r => `- ${r.name}: ${[r.value, r.more].filter(Boolean).join(' · ')}`)]),
    ].join('\n')
    const top2 = isTerminal ? 'md' : 'sm' // `sm` is no row in a terminal
    const barOf = (share: number) => {
      const n = share > 0 ? Math.max(1, Math.round(share / 10)) : 0
      const tint = color(th, 'accent', e.surface)
      return isTerminal ? (
        <Box width={11} flexShrink={0}><Text color={tint}>{'━'.repeat(n)}</Text></Box>
      ) : (
        <Box width={11} height={0.3} flexShrink={0}>{n ? <Box width={n} height={0.3} backgroundColor={tint ?? 'text'} /> : null}</Box>
      )
    }
    return (
      <Box flexDirection="column" gap="xs" paddingRight="sm">
        <Text key="in-total" weight="semibold">{`Last 7 days: ${total}`}</Text>
        {change ? <Text key="in-change" size="caption" dimColor>{change}</Text> : null}
        {weekLine ? <Text key="in-week" size="caption" color={endsAt! > 100 ? color(th, 'warn', e.surface) : undefined}>{weekLine}</Text> : null}
        {rows.map(g => (
          <Box key={`in-${g.title}`} flexDirection="column" gap="xs" paddingTop={top2}>
            <Text weight="semibold" color={color(th, 'accent', e.surface)}>{g.title}</Text>
            {g.list.map(r => (
              <Box key={`in-${g.title}-${r.name}`} flexDirection="row" gap="sm" alignItems="center">
                <Box width={nameWidth} flexShrink={0}><Text size="caption" wrap="truncate" dimColor={!r.share}>{r.name}</Text></Box>
                {barOf(r.share)}
                <Box width={Math.max(...g.list.map(y => y.value.length))} flexShrink={0} justifyContent="flex-end"><Text size="caption" tabular dimColor={!r.share}>{r.value}</Text></Box>
                {r.more ? <Text size="caption" dimColor tabular>{r.more}</Text> : null}
              </Box>
            ))}
          </Box>
        ))}
        {x.since ? <Text key="in-since" size="caption" dimColor>{`Projects and models are counted from ${dayName(x.since)}.`}</Text> : null}
        {x.who.length && x.whoSince ? <Text key="in-who-since" size="caption" dimColor>{`Helper agents are counted from ${dayName(x.whoSince)}.`}</Text> : null}
        <Text key="in-note" size="caption" dimColor>Dollars are API prices. On a Pro or Max plan they are an estimate, not a bill.</Text>
        <Box key="in-actions" flexDirection="row" paddingTop={top2}>
          {smallButton({ Text, Button }, 'in-copy', 'Copy as text', async press => {
            await $.ui.copy({ text: asText, surface: press.surface })
            $.ui.toast('Copied.', { place: 'bar', key: 'usage-copy' })
          }, { weight: 'medium', color: color(th, 'link', e.surface) })}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: UPDATES_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const up = await read($, updates)
    const th = (await getPrefs($)).theme
    const busy = await read($, updating)
    const recheck = <Button key="upd-check" plain label="Check now" onPress={() => void checkUpdates($, true).catch(() => undefined)} />
    if (!up) return <Box flexDirection="column" gap="xs">{emptyLine(Text, 'no-check', 'No update check yet.')}{recheck}</Box>
    const when = up.checkedAt ? `Checked ${new Date(up.checkedAt).toLocaleString()}.` : 'Could not reach the update sources yet.'
    return (
      <Box flexDirection="column" gap="xs">
        {up.isBelowMinimum ? (
          <Text key="upd-min" color="error" weight="semibold">{`The band needs Claude Code ${MIN_CLAUDE} or later. Run claude update, then restart.`}</Text>
        ) : null}
        {up.items.map((x, i) => {
          const due = isDue(x, e.surface)
          const isApps = x.name === CLAUDE && e.surface === 'desktop'
          const isWaiting = !due && !isApps && isNewer(x.installed, x.current)
          return (
            <Box key={`upd-${i}`} flexDirection="column" gap="xs" paddingTop="sm">
              <Box key={`upd-head-${i}`} flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
                <Text weight="medium">{x.name}</Text>
                <Text size="caption" tabular color={due ? color(th, 'warn', e.surface) : undefined} dimColor={!due}>
                  {due ? `${x.current} → ${x.latest}` : isApps ? `${x.current} · the app's own copy` : isWaiting ? `${x.current} → ${x.installed} is installed: restart Claude Code to use it` : x.latest ? `${x.current} · up to date` : `${x.current} · newest unknown`}
                </Text>
              </Box>
              {isApps ? <Text key="upd-app" size="caption" dimColor>The Claude app updates it together with the app. To check for one: Help › Check for Updates on Windows, Claude › Check for Updates on a Mac.</Text> : null}
              {due && x.name.startsWith('cockpit') ? (
                <Box key={`upd-news-${i}`} flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
                  <Text size="caption" dimColor>{`What's new: ${CHANGELOG_URL}`}</Text>
                  <Button key="upd-notes" plain label="Copy" onPress={press => void $.ui.copy({ text: CHANGELOG_URL, surface: press.surface })} />
                </Box>
              ) : null}
              {due ? (
                <Box key={`upd-cmd-${i}`} flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
                  <Button key={`upd-run-${i}`} label={busy === x.name ? 'Updating…' : 'Update now'} onPress={() => void runUpdate($, x)} />
                  <Text size="caption" dimColor>or run</Text>
                  <Box mono><Text size="caption">{x.command}</Text></Box>
                  <Button key={`upd-copy-${i}`} plain label="Copy" onPress={press => void $.ui.copy({ text: x.command, surface: press.surface })} />
                </Box>
              ) : null}
            </Box>
          )
        })}
        <Text key="upd-note" size="caption" dimColor>
          {isFromMarketplace(pluginRoot($))
            ? 'To get new cockpit versions by themselves, type /plugin, open Marketplaces, pick cockpit and turn on auto-update.'
            : 'This cockpit runs from a folder on your computer. Update now brings the newest version into that folder.'}
        </Text>
        <Box key="upd-foot" flexDirection="row" gap="md" alignItems="center">
          <Text size="caption" dimColor>{when}</Text>
          {recheck}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: DETAILS_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const u = await read($, usage)
    if (!u) return emptyLine(Text, 'no-details', 'No figures yet.')
    return (
      <Box flexDirection="column" gap="xs" paddingRight="sm">
        {await detailRows($, u, e.surface, e.props.bodyColumns ?? 60, true, { Box, Text, Button })}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: AGENTS_PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const rows = await read($, agents)
    const t = (await read($, now)) || Date.now()
    if (!rows.length) return emptyLine(Text, 'no-agents', 'No agents are working right now.')
    return (
      <Box flexDirection="column" gap="xs">
        {rows.map(a => (
          <Box key={`agent-${a.id}`} flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
            <Text size="caption">{a.task}</Text>
            <Text size="caption" dimColor tabular>
              {[
                a.type,
                span(minsUntil(t, a.startedAt)),
                a.model && `${modelName(a.model)}${a.effort ? ` ${a.effort}` : ''}`,
                a.tokens && `${Math.round(a.tokens / 1000)}k tokens${a.window ? ` (${Math.round((100 * a.tokens) / a.window)}% of its context)` : ''}`,
                a.usd && `~${usd(a.usd)}`,
              ].filter(Boolean).join(' · ')}
            </Text>
          </Box>
        ))}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: CHANGES_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const changes = await read($, lastTurn)
    const test = await read($, tested)
    const testLine = test ? <Text key="chg-tested" size="caption" color={test === 'failed' ? 'error' : undefined}>{TESTED_HELP[test]}</Text> : null
    if (!changes.length) {
      return testLine ? <Box flexDirection="column" gap="xs">{testLine}{emptyLine(Text, 'no-changes', 'No files changed in the last turn.')}</Box> : emptyLine(Text, 'no-changes', 'No changes yet.')
    }
    const names = changes.map(c => c.path.split(/[\\/]/).pop() ?? c.path)
    return (
      <Box flexDirection="column" gap="xs">
        {testLine}
        <Text size="caption" dimColor>Click a file to ask about it.</Text>
        {changes.map((c, i) => (
          <Box key={`chg-${i}`} flexDirection="row" flexWrap="wrap" gap="sm" alignItems="center">
            <Button
              key={`chg-file-${i}`}
              plain
              label={names[i]!}
              onPress={() => void $.prompt.fill({ text: `Explain what you changed in ${c.path} and why` })}
            />
            {c.added ? <Text size="caption" tabular color="success">{`+${c.added}`}</Text> : null}
            {c.removed ? <Text size="caption" tabular color="error">{`−${c.removed}`}</Text> : null}
            <Text size="caption" dimColor wrap="truncate-start">{c.path}</Text>
          </Box>
        ))}
        <Box key="chg-actions" flexDirection="row" flexWrap="wrap" gap="md" paddingTop="sm">
          <Button
            key="chg-review"
            plain
            label="Review these changes"
            onPress={() => void $.prompt.fill({ text: `Review the changes you just made to ${names.join(', ')}: list bugs, risks and anything missing` })}
          />
          <Button
            key="chg-test"
            plain
            label="Test these changes"
            onPress={() => void $.prompt.fill({ text: `Write or update tests for your changes to ${names.join(', ')}, then run them` })}
          />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PROMPTS_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, saved)
    return (
      <Box flexDirection="column" gap="xs">
        <Text size="caption" dimColor>Click a prompt to put it in the prompt box.</Text>
        {list.map((text, i) => (
          <Box key={`sp-${i}`} flexDirection="row" gap="sm" alignItems="center">
            <Button key={`sp-use-${i}`} plain label={text} onPress={() => void $.prompt.fill({ text })} />
            <Button key={`sp-del-${i}`} plain dimColor label="✕" onPress={() => void storeSaved($, was => was.filter(x => x !== text))} />
          </Box>
        ))}
        {list.length ? null : emptyLine(Text, 'no-prompts', 'No saved prompts yet.')}
        <Box key="sp-actions" flexDirection="row" flexWrap="wrap" gap="md" paddingTop="sm">
          <Button
            key="sp-add"
            plain
            label="+ Save what is in the prompt box"
            onPress={async () => {
              const box = await $.prompt.read()
              const text = box.text.trim()
              if (text && !list.includes(text)) await storeSaved($, was => (was.includes(text) ? was : [...was, text]))
              else $.ui.toast(text ? 'Already saved.' : 'Type a prompt first, then save it.')
            }}
          />
          <Button key="sp-starter" plain dimColor label="Restore starters" onPress={() => void storeSaved($, () => STARTER_PROMPTS)} />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: SETTINGS_PANE }, async ($, e) => {
    const elements = $.ui.resolve(e)
    const { Box, Text, Button, Select, Input } = elements
    const Svg = svgOf(elements)
    const p = await getPrefs($)
    const md = await read($, modes)
    const ev = await read($, env)
    const loaded = await read($, autoSkills)
    const openGroups = await read($, settingsOpen)
    const sTint = (r: Role) => color(p.theme, r, e.surface)
    const armed = await read($, resetArmed)
    const isNarrow = (e.props.bodyColumns ?? 60) < 50
    const typed = await read($, pinQuery)
    const query = typed.trim().toLowerCase()
    const canUndo = (await read($, undo)).length > 0
    const idle = await idleChips($, p, e.surface)
    const isTerminal = e.surface === 'terminal'
    const set = (patch: (q: Prefs) => Partial<Prefs>) => () => void changePrefs($, q => withPatch(q, patch(q)))
    const flipIn = (list: string[], v: string) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v])

    // A switch drawn as a pill: ● on, ○ off. Pills wrap, so a group stays short.
    // On has a coloured dot; off is plain and dim with an empty dot.
    const pill = (key: string, label: string, isOn: boolean, flip: () => void) => (
      <Button key={key.startsWith('preset-') ? key : `set-${key}`} plain label={`${isOn ? '●' : '○'} ${label}`} onPress={flip}>
        <Text size="caption" color={isOn ? sTint('good') : undefined} dimColor={!isOn}>{isOn ? '●' : '○'}</Text>
        <Text size="caption" weight={isOn ? 'medium' : 'regular'} dimColor={!isOn}>{` ${label}`}</Text>
      </Button>
    )
    // One width for all of a group's switches, so they line up in columns.
    const pills = (key: string, nodes: RenderChildren[]) => {
      const longest = Math.max(...nodes.map(n => String((n as { props?: { label?: string } } | null)?.props?.label ?? '').length))
      const width = Math.min(longest + 4, Math.max(16, (e.props.bodyColumns ?? 60) - 4))
      return (
        <Box key={key} flexDirection="row" flexWrap="wrap" rowGap="xs">
          {nodes.map((n, i) => <Box key={`${key}-${i}`} width={width} flexShrink={0}>{n}</Box>)}
        </Box>
      )
    }
    // A list of ready numbers plus "Custom…", which opens a field for any number from min to max.
    const choose = (
      key: string,
      label: string,
      value: number,
      values: number[],
      fmt: (v: number) => string,
      apply: (v: number) => Partial<Prefs>,
      range: { min: number; max: number },
    ) => {
      const customId = `custom-${key}`
      const isCustomOpen = openGroups.includes(customId)
      const options = [
        ...values.map(v => ({ value: String(v), label: fmt(v) })),
        ...(values.includes(value) ? [] : [{ value: String(value), label: `${fmt(value)} (custom)` }]),
        { value: 'custom', label: 'Custom…' },
      ]
      const close = () => void update($, settingsOpen, xs => xs.filter(x => x !== customId))
      // Custom swaps the list for a number field in the same row; ✕ swaps back.
      return isCustomOpen ? (
        <Box key={`set-${key}-box`} flexDirection="row" alignItems="center" gap="sm">
          <Input
            key={`set-${key}-custom`}
            label={`${label} (${range.min} to ${range.max})`}
            value={String(value)}
            submitLabel="Set"
            onSubmit={v => {
              const raw = String(v).replace(/[%$]|min/g, '').trim()
              // Zero means off, so a small amount becomes 1.
              const n = Number(raw) > 0 ? Math.max(1, Math.round(Number(raw))) : Number(raw)
              if (!raw || !Number.isFinite(n) || n < range.min || n > range.max) {
                $.ui.toast(`Type a number from ${range.min} to ${range.max}.`, { place: 'bar', key: 'usage-custom' })
                return
              }
              close()
              void changePrefs($, q => withPatch(q, apply(n)))
              $.ui.toast(`${label}: ${fmt(n)}`, { place: 'bar', key: 'usage-custom' })
            }}
          />
          <Button key={`set-${key}-cancel`} plain dimColor label="✕" onPress={close} />
        </Box>
      ) : (
        <Select
          key={`set-${key}`}
          label={label}
          value={String(value)}
          options={options}
          onSelect={v => {
            if (v === 'custom') return void update($, settingsOpen, xs => (xs.includes(customId) ? xs : [...xs, customId]))
            void changePrefs($, q => withPatch(q, apply(Number(v))))
          }}
        />
      )
    }
    const note = (key: string, text: string) => <Text key={key} size="caption" dimColor>{text}</Text>
    // Skills: one list, each skill once, with where it runs now.
    const here = await read($, sessionSkills)
    const autoNames = loaded.map(a => a.name)
    // By name, so a click never moves a row from under the pointer.
    const listed = [...new Set([...autoNames, ...p.pinned, ...here.on, ...here.off])].sort((a, b) => a.localeCompare(b))
    const isOn = (name: string) => isOnHere(name, p.pinned, autoNames, here)
    const sourceOf = (name: string) => {
      const a = loaded.find(x => x.name === name)
      return a ? a.source === 'plugin hook' ? 'loaded by a plugin' : `your ${a.source} asks for it when it fits` : p.pinned.includes(name) ? 'pinned: every session' : 'this session only'
    }
    const thisN = listed.filter(isOn).length
    const skillSummary = [p.pinned.length && `${p.pinned.length} pinned`, listed.length && `${thisN} on now`].filter(Boolean).join(' · ') || 'none yet'
    const skillRow = (name: string, sub: string) => {
      const isHere = isOn(name)
      const isPinned = p.pinned.includes(name)
      return (
        <Box key={`skill-${name}`} flexDirection="column">
          <Text wrap="truncate">{`/${name}  `}<Text size="caption" dimColor>{sub}</Text></Text>
          <Box key={`skill-${name}-use`} flexDirection="row" flexWrap="wrap" columnGap="md">
            {pill(`here-${name}`, isHere ? 'On in this session' : 'Off in this session', isHere, () => void setHere($, name, !isHere))}
            {isPinned || !autoNames.includes(name) ? (
              <Button key={`sk-pin-${name}`} plain dimColor label={isPinned ? '✕ Remove pin' : '+ Pin for every session'} onPress={() => void togglePin($, name)} />
            ) : null}
          </Box>
        </Box>
      )
    }
    // `sm` is no row at all in a terminal, so sections there need a step more.
    const sectionTop = e.surface === 'terminal' ? 'md' : 'sm'
    // A group folds open and shut; its header says what is inside at a glance.
    const group = (id: string, title: string, summary: string, body: RenderChildren[]) => {
      const isOpenGroup = openGroups.includes(id)
      return (
        <Box key={`g-${id}`} flexDirection="column" gap="xs" paddingTop={sectionTop}>
          <Box key={`gh-${id}`} flexDirection="row" flexWrap="wrap" alignItems="center" gap="sm">
            <Button key={`grp-${id}`} plain label={`${isOpenGroup ? '▾' : '▸'} ${title}`} onPress={() => void update($, settingsOpen, xs => toggleGroup(xs, id))}>
              <Text weight="semibold" color={sTint('accent')}>{`${isOpenGroup ? '▾' : '▸'} ${title}`}</Text>
            </Button>
            <Text size="caption" dimColor>{summary}</Text>
          </Box>
          {isOpenGroup ? (
            <Box key={`gb-${id}`} flexDirection="column" gap="xs" paddingLeft="md">
              {body}
            </Box>
          ) : null}
        </Box>
      )
    }

    const alertSummary = [
      p.alerts ? `popups at ${p.ctxAlert}% context, ${p.limitAlert}% limits` : 'no context or limits popups',
      p.autoCompact ? `compacts at ${p.autoCompact}%` : '',
      p.budget ? `$${p.budget} a day` : '',
      p.breakReminder ? `break after ${p.breakMinutes} min` : '',
      p.celebrate ? 'records' : '',
    ].filter(Boolean).join(' · ')
    const soundSummary = p.soundAsk || p.soundDone ? `${SOUND_LABELS[p.sound]}: ${[p.soundAsk && 'needs you', p.soundDone && 'done'].filter(Boolean).join(', ')}` : 'off'
    const autoSummary = p.autoModel ? [...PICKABLE.filter(m => p.autoModels.includes(m)), p.autoEffort && 'thinking'].filter(Boolean).join(', ') || 'nothing to pick from' : 'off'
    const extrasSummary = [!p.off.includes('tasks') && 'task list', p.agentLines && `${p.agentLines} agent line${p.agentLines === 1 ? '' : 's'}`, p.foldKey && `fold key ${p.foldKey.toUpperCase()}`, !p.off.includes('weather') && p.weatherPlace && 'weather', !p.off.includes('pet') && 'pet'].filter(Boolean).join(', ') || 'all off'
    const part = (key: string, text: string) => <Box key={key} paddingTop={sectionTop}><Text size="caption" weight="medium">{text}</Text></Box>
    const sky = await read($, weather)
    const setUnit = (unit: Prefs['weatherUnit']) => async () => {
      await changePrefs($, q => ({ ...q, weatherUnit: unit }))
      await refreshWeather($)
    }
    const isRiskOff = p.off.includes('risk')
    const riskSummary = [
      isRiskOff ? 'Risk chip off' : `warns about ${RISK_LABELS.filter(x => !p.riskOff.includes(x)).length} of ${RISK_LABELS.length}`,
      p.riskAsk ? 'asks first' : '',
    ].filter(Boolean).join(' · ')
    const helps = [p.suggest && `up to ${p.maxSkills} skills, ${p.maxConnectors} connectors`, p.promptHints && 'tips', p.modelHint && 'model'].filter(Boolean).join(' · ')
    const matches = query ? (ev?.skills ?? []).filter(sk => !listed.includes(sk.name) && `${sk.name} ${sk.description}`.toLowerCase().includes(query)) : []

    const onBand = CHIP_ORDER.filter(c => !p.off.includes(c)).length
    // Every chip in one place, most checked first; what each one shows folds open below.
    const chipsHelpOpen = openGroups.includes('help')
    const isArranging = openGroups.includes('order')
    const arranged = fullOrder(p.order).filter(c => !p.off.includes(c))
    const move = (c: Chip, step: -1 | 1) => () => void changePrefs($, q => ({ ...q, order: moveChip(q.order, q.off, c, step) }))

    return (
      <Box flexDirection="column" gap="xs">
        <Box key="top" flexDirection="row" flexWrap="wrap" alignItems="center" gap="md">
          {pill('shown', 'Show the band', !p.isHidden, set(q => ({ isHidden: !q.isHidden })))}
          <Text size="caption" dimColor>Changes save as you click.</Text>
          {canUndo ? (
            <Button key="undo" plain label="Undo" onPress={() => void undoPrefs($)}>
              <Text size="caption" weight="medium" color={sTint('link')}>Undo</Text>
            </Button>
          ) : null}
        </Box>

        <Box key="presets" flexDirection="row" flexWrap="wrap" alignItems="center" columnGap="md" rowGap="xs">
          <Text size="caption" dimColor>Start from:</Text>
          {(['minimal', 'balanced', 'everything'] as PresetName[]).map(n => (
            pill(`preset-${n}`, `${n[0]!.toUpperCase()}${n.slice(1)}`, p.preset === n, () => void changePrefs($, q => applyPreset(q, n)))
          ))}
          {p.preset === 'custom' || p.custom ? (
            pill('preset-custom', 'Custom', p.preset === 'custom', () => void changePrefs($, applyCustom))
          ) : null}
        </Box>

        <Box key="chips" flexDirection="column" gap="xs" paddingTop={sectionTop}>
          <Box key="chips-head" flexDirection="row" alignItems="center" gap="sm">
            <Text weight="semibold" color={sTint('accent')}>On the band</Text>
            <Text size="caption" dimColor>{`${onBand} of ${CHIP_ORDER.length} on`}</Text>
          </Box>
          {pills('chip-pills', CHIP_ORDER.map(c => pill(`chip-${c}`, CHIP_SHORT[c], !p.off.includes(c), set(q => ({ off: flipIn(q.off, c) as Prefs['off'] })))))}
          {idle.length ? note('chips-idle', `On, but nothing to show right now: ${idle.map(c => CHIP_SHORT[c]).join(', ')}.`) : null}
          {smallButton({ Text, Button }, 'grp-order', `${isArranging ? '▾' : '▸'} Change the order`, () => void update($, settingsOpen, xs => flipIn(xs, 'order')), { dimColor: true })}
          {isArranging ? (
            <Box key="chips-order" flexDirection="column" gap="xs" paddingLeft="md">
              {note('order-help', 'First is leftmost. When the band runs out of room, the last ones move first.')}
              {arranged.map((c, i) => (
                <Box key={`order-${c}`} flexDirection="row" gap="sm" alignItems="center">
                  <Box width={10} flexShrink={0}><Text size="caption">{CHIP_SHORT[c]}</Text></Box>
                  <Box width={4} flexShrink={0}>{i ? smallButton({ Text, Button }, `up-${c}`, '↑', move(c, -1), { color: sTint('link') }) : null}</Box>
                  <Box width={4} flexShrink={0}>{i < arranged.length - 1 ? smallButton({ Text, Button }, `down-${c}`, '↓', move(c, 1), { color: sTint('link') }) : null}</Box>
                </Box>
              ))}
              {p.order.length ? smallButton({ Text, Button }, 'order-reset', 'Back to the built-in order', set(() => ({ order: [] })), { color: sTint('link') }) : null}
            </Box>
          ) : null}
          {smallButton({ Text, Button }, 'grp-help', `${chipsHelpOpen ? '▾' : '▸'} What each chip shows`, () => void update($, settingsOpen, xs => flipIn(xs, 'help')), { dimColor: true })}
          {chipsHelpOpen ? (
            <Box key="chips-help" flexDirection="column" gap="xs" paddingLeft="md">
              {CHIP_ORDER.map(c => note(`help-${c}`, CHIP_HELP[c]))}
            </Box>
          ) : null}
        </Box>

        {group('alerts', 'Alerts', alertSummary, [
          note('alert-help', 'A short popup above the message box when:'),
          pills('alert-pills', [
            pill('alerts', 'Context or limits run high', p.alerts, set(q => ({ alerts: !q.alerts }))),
            pill('break', 'Time for a break', p.breakReminder, set(q => ({ breakReminder: !q.breakReminder }))),
            pill('celebrate', 'New record or badge', p.celebrate, set(q => ({ celebrate: !q.celebrate }))),
          ]),
          p.alerts ? choose('ctx', 'Context alert at', p.ctxAlert, [50, 60, 70, 80, 85, 90, 95], v => `${v}%`, v => ({ ctxAlert: v }), { min: 1, max: 100 }) : null,
          p.alerts ? choose('limit', '5h and weekly alert at', p.limitAlert, [50, 60, 70, 80, 85, 90, 95], v => `${v}%`, v => ({ limitAlert: v }), { min: 1, max: 100 }) : null,
          p.breakReminder ? choose('breakmin', 'Break after', p.breakMinutes, [45, 60, 90, 120], v => `${v} min`, v => ({ breakMinutes: v }), { min: 5, max: 600 }) : null,
          choose('autocompact', 'Compact by itself at', p.autoCompact, [0, 60, 70, 80, 90], v => (v ? `${v}%` : 'Off'), v => ({ autoCompact: v }), { min: 0, max: 100 }),
          p.autoCompact ? note('autocompact-help', 'Shrinks the conversation to a summary, like /compact. Small details can get lost.') : null,
          choose('budget', 'Daily budget', p.budget, [0, 5, 10, 20, 50, 100], v => (v ? `$${v}` : 'Off'), v => ({ budget: v }), { min: 0, max: 10000 }),
          p.budget ? note('budget-help', 'Pops up at 80% and at 100% of the budget. It never stops Claude.') : null,
          choose('agentalert', 'Helper agents alert at', p.agentAlert, [0, 1, 2, 5, 10, 20], v => (v ? `$${v}` : 'Off'), v => ({ agentAlert: v }), { min: 0, max: 10000 }),
          p.agentAlert ? note('agentalert-help', 'Pops up while helper agents still work, when together they used this much at API prices, and again each time it doubles.') : null,
          pills('rules-pills', [pill('rules', 'Repeat my rules after compacting', p.keepRules, set(q => ({ keepRules: !q.keepRules })))]),
          note('rules-help', 'Claude hears what you said not to do, such as “don’t touch config.json”, again after each compact. /band rules lists them.'),
        ])}

        {group('sound', 'Sounds', soundSummary, [
          pills('sound-pills', [
            pill('soundask', 'When Claude needs you', p.soundAsk, set(q => ({ soundAsk: !q.soundAsk }))),
            pill('sounddone', 'When Claude is done', p.soundDone, set(q => ({ soundDone: !q.soundDone }))),
          ]),
          note('sound-help', 'Needs you: Claude asks a question or for permission. Done: a reply is finished and no helper agent still works.'),
          p.soundDone ? choose('soundafter', 'Only after replies longer than', p.soundAfter, [0, 10, 30, 60, 300], v => (v ? `${v} s` : 'Any'), v => ({ soundAfter: v }), { min: 0, max: 3600 }) : null,
          // Picking one plays it.
          pills('sound-kinds', SOUNDS.map(n => pill(`sound-${n}`, SOUND_LABELS[n], p.sound === n, () => {
            void changePrefs($, q => ({ ...q, sound: n }))
            void playSound($, { ...p, sound: n }, 'Claude needs you.').catch(() => undefined)
          }))),
          note('sound-kinds-help', 'Click one to hear it. Spoken words need a voice on the computer: Windows and Mac have one.'),
        ])}

        {group('risk', 'Risky commands', riskSummary, [
          pills('ask-pills', [pill('ask', 'Ask me before these run', p.riskAsk, set(q => ({ riskAsk: !q.riskAsk })))]),
          note('ask-help', 'Claude waits for your OK first, even in modes that skip permissions.'),
          note('risk-help', isRiskOff ? 'The Risk chip is off, so the band shows no warnings. Turn it on above. The list still sets what to ask about:' : 'Warn on the band when Claude does any of these:'),
          pills('risk-pills', RISK_LABELS.map(r => pill(`risk-${r}`, r, !p.riskOff.includes(r), set(q => ({ riskOff: flipIn(q.riskOff, r) }))))),
        ])}

        {group('type', 'While you type', helps || 'all off', [
          pills('type-pills', [
            pill('suggest', 'Skills and connectors', p.suggest, set(q => ({ suggest: !q.suggest }))),
            pill('popular', 'Popular plugins you lack', p.popular, set(q => ({ popular: !q.popular }))),
            pill('onehint', 'One line at a time', p.oneHint, set(q => ({ oneHint: !q.oneHint }))),
            pill('hints', 'Prompt tips', p.promptHints, set(q => ({ promptHints: !q.promptHints }))),
            pill('modelhint', 'Model and thinking', p.modelHint, set(q => ({ modelHint: !q.modelHint }))),
          ]),
          note('type-help', 'One line at a time shows the best suggestion and folds the rest behind “+N more”. Popular plugins come up when you have no skill made for the task.'),
          p.suggest ? choose('maxskills', 'Skills shown', p.maxSkills, [1, 2, 3, 4, 5], v => String(v), v => ({ maxSkills: v }), { min: 1, max: 10 }) : null,
          p.suggest ? choose('maxconn', 'Connectors shown', p.maxConnectors, [0, 1, 2, 3], v => String(v), v => ({ maxConnectors: v }), { min: 0, max: 10 }) : null,
        ])}

        {group('auto', 'Automatic model', autoSummary, [
          pills('auto-pills', [
            pill('auto', 'Pick the model for each prompt', p.autoModel, () => {
              void changePrefs($, q => ({ ...q, autoModel: !q.autoModel }))
              void update($, auto, () => ({ pick: null, isPaused: false }))
            }),
          ]),
          note('auto-help', 'Quick questions run on Haiku, everyday work on Sonnet, hard or long jobs on Opus. It judges the words of your prompt, so it can be wrong. Your default model stays as it is.'),
          note('auto-models-help', 'It may use:'),
          pills('auto-models', [
            ...PICKABLE.map(m => pill(`auto-${m}`, `${m[0]!.toUpperCase()}${m.slice(1)}`, p.autoModels.includes(m), set(q => ({ autoModels: flipIn(q.autoModels, m) as Prefs['autoModels'] })))),
            pill('auto-effort', 'Thinking level too', p.autoEffort, set(q => ({ autoEffort: !q.autoEffort }))),
          ]),
          note('auto-long', 'It never leaves Fable, and in a long chat it does not move to a cheaper model, because that would reread everything. A model you pick yourself pauses it for the session; Automatic in the model list brings it back.'),
        ])}

        {group('extras', 'Extras', extrasSummary, [
          part('x-tasks', "Claude's task list"),
          pills('x-tasks-pills', [
            pill('tasks-line', 'Its own line', p.tasksAs === 'line', set(() => ({ tasksAs: 'line' }))),
            pill('tasks-chip', 'A chip in the row', p.tasksAs === 'chip', set(() => ({ tasksAs: 'chip' }))),
          ]),
          p.off.includes('tasks') ? note('x-tasks-off', 'The Tasks chip is off. Turn it on above to see the list.') : null,
          part('x-agents-head', 'Helper agents'),
          choose('agentlines', 'Lines for helper agents', p.agentLines, [0, 1, 2, 3, 5], v => (v ? String(v) : 'Off'), v => ({ agentLines: v }), { min: 0, max: 10 }),
          note('x-agents', 'While agents work, each gets a line under the band: its task, time, model and tokens.'),
          part('x-fold-head', 'Fold and hide'),
          <Select
            key="set-foldkey"
            label="Fold key"
            value={p.foldKey || 'none'}
            options={[{ value: 'none', label: 'No button, no key' }, ...'abcdefghijklmnopqrstuvwxyz'.split('').map(x => ({ value: x, label: x.toUpperCase() }))]}
            onSelect={v => void changePrefs($, q => ({ ...q, foldKey: v === 'none' ? '' : String(v) }))}
          />,
          note('x-fold', 'Folded, the band keeps context, the 5h limit and warnings. In a terminal press Ctrl+X, then Tab, then this key, or click Fold.'),
          smallButton({ Text, Button }, 'tidy-start', 'Hide chips with ✕', () => void usageCommand($, 'tidy'), { weight: 'medium', color: sTint('link') }),
          part('x-weather-head', 'Weather'),
          <Input
            key="set-place"
            label="Weather in"
            placeholder="type a town"
            value={p.weatherPlace}
            submitLabel="Set"
            onSubmit={async v => {
              const town = String(v).replace(/\s+/g, ' ').trim().slice(0, 60)
              // Typing a town is asking for the chip.
              await changePrefs($, q => withPatch(q, { weatherPlace: town, ...(town ? { off: q.off.filter(c => c !== 'weather') } : {}) }))
              await refreshWeather($)
            }}
          />,
          sky?.problem ? note('x-weather-problem', sky.problem) : null,
          pills('x-weather-pills', [
            pill('unit-c', 'Celsius', p.weatherUnit === 'c', setUnit('c')),
            pill('unit-f', 'Fahrenheit', p.weatherUnit === 'f', setUnit('f')),
          ]),
          note('x-weather', 'Data by Open-Meteo.com. The town you type is sent there, at most twice an hour, and nothing else. Leave it empty to ask nobody.'),
          part('x-pet', 'Pet'),
          p.off.includes('pet') ? note('x-pet-off', 'The Pet chip is off. Turn it on above to see it.') : null,
          pills('x-pets', PETS.map(n => pill(`pet-${n}`, `${n[0]!.toUpperCase()}${n.slice(1)} ${petFace(n, 'calm')}`, p.petKind === n, set(() => ({ petKind: n }))))),
          <Input
            key="set-petname"
            label="Its name"
            placeholder="up to 12 letters"
            value={p.petName}
            submitLabel="Set"
            onSubmit={v => void changePrefs($, q => ({ ...q, petName: String(v).replace(/\s+/g, ' ').trim().slice(0, 12) }))}
          />,
        ])}

        {group('look', 'Look', `${STYLE_LABELS[p.style]} style, theme: ${THEME_LABELS[p.theme]}, ${p.rows >= 2 ? 'two rows' : 'one row'}, ${p.compact ? 'short' : 'full'} labels`, [
          <Box key="styles" flexDirection="column" gap="xs">
            {STYLE_NAMES.map(n => (
              <Box key={`style-line-${n}`} flexDirection="row" alignItems="center" columnGap="md">
                <Box width={15} flexShrink={0}>{pill(`style-${n}`, STYLE_LABELS[n], p.style === n, set(() => ({ style: n })))}</Box>
                {n === 'quiet'
                  ? <Text size="caption" weight="medium"><Text color={sTint('good')}>● </Text>All clear</Text>
                  : n === 'flight'
                    ? <Box width={16} flexDirection="row">{flightLine({ Box, Text }, p.theme, e.surface, 41, 16, p)}</Box>
                    : n === 'panel' && isTerminal
                      ? <Box flexDirection="row"><Text dimColor>│ </Text>{styledMeter({ Box, Text }, n, p.theme, e.surface, 41, p)}<Text dimColor> │</Text></Box>
                      : styledMeter({ Box, Text, Svg }, n, p.theme, e.surface, 41, p)}
                {n === 'quiet' ? null : <Text size="caption" weight="medium" tabular>{n === 'fuel' ? '59% left' : '41%'}</Text>}
              </Box>
            ))}
          </Box>,
          note('style-help', `${STYLE_LABELS[p.style]}: ${STYLE_HELP[p.style]}`),
          <Box key="themes" flexDirection="column" gap="xs">
            {THEME_NAMES.map(n => (
              <Box key={`theme-line-${n}`} flexDirection="row" flexWrap="wrap" columnGap="md" alignItems="center">
                <Box width={10} flexShrink={0}>
                  <Button key={`theme-${n}`} plain label={`${p.theme === n ? '●' : '○'} ${THEME_LABELS[n]}`} onPress={set(() => ({ theme: n }))}>
                    <Text size="caption" weight={p.theme === n ? 'semibold' : 'regular'} color={color(n, 'accent', e.surface)}>
                      {`${p.theme === n ? '●' : '○'} ${THEME_LABELS[n]}`}
                    </Text>
                  </Button>
                </Box>
                {isNarrow ? null : <Text size="caption" weight="semibold" color={color(n, 'accent', e.surface)}>Room left</Text>}
                {[Math.floor(p.warnAt / 2), p.warnAt, p.badAt].map(v => (
                  <Box key={`pv-${n}-${v}`} flexDirection="row" gap="xs" alignItems="center">
                    {themedBar({ Box, Text }, n, e.surface, v, BAR_W, p)}
                    <Text size="caption" weight="medium" tabular color={figureColor(n, v, e.surface, p)}>{`${v}%`}</Text>
                  </Box>
                ))}
              </Box>
            ))}
          </Box>,
          note('theme-help', 'Click a theme to use it everywhere in cockpit. Red always means danger.'),
          pills('look', [
            pill('rows', 'Second row', p.rows >= 2, set(q => ({ rows: q.rows >= 2 ? 1 : 2 }))),
            pill('compact', 'Short labels', p.compact, set(q => ({ compact: !q.compact }))),
            pill('meters', 'Meter bars', p.meters === 'bar', set(q => ({ meters: q.meters === 'bar' ? 'number' : 'bar' }))),
          ]),
          note('look-help', 'Without a second row, chips that do not fit fold behind “+N more”. Short labels also hide reset times.'),
          choose('warnat', 'Meters turn orange at', p.warnAt, [50, 60, 70, 80], v => `${v}%`, v => (v < p.badAt ? { warnAt: v } : { warnAt: v, badAt: v + 5 }), { min: 1, max: 95 }),
          choose('badat', 'Meters turn red at', p.badAt, [75, 80, 85, 90, 95], v => `${v}%`, v => (v > p.warnAt ? { badAt: v } : { badAt: v, warnAt: v - 5 }), { min: 6, max: 100 }),
          note('card-help', 'Show in the details card:'),
          pills('card-pills', CARD_SECTIONS.map(c => pill(`card-${c}`, CARD_LABELS[c], !p.cardOff.includes(c), set(q => ({ cardOff: flipIn(q.cardOff, c) as Prefs['cardOff'] }))))),
          !p.off.includes('modes') && md.length
            ? note('modes-head', 'Modes in the band (a mode chip turns its mode on or off when clicked):')
            : null,
          !p.off.includes('modes') && md.length
            ? pills('modes', md.map(m => pill(`mode-${m.name}`, m.name, !p.hiddenModes.includes(m.name), set(q => ({ hiddenModes: flipIn(q.hiddenModes, m.name) })))))
            : null,
          !p.off.includes('modes') && !md.length
            ? note('modes-none', 'Modes show here once a plugin turns one on (like caveman or ponytail).')
            : null,
        ])}

        {group('skills', 'Skills', skillSummary, [
          note('skills-help', 'Pinned skills load in every session. On and Off change this session only and keep the pin.'),
          ...listed.map(name => skillRow(name, sourceOf(name))),
          <Input
            key="pin-find"
            label="Add a skill"
            placeholder="type part of its name"
            value={typed}
            submitLabel="Search"
            onInput={v => void update($, pinQuery, () => v)}
            onSubmit={v => void update($, pinQuery, () => v)}
          />,
          ...matches.slice(0, 6).map(sk => skillRow(sk.name, sk.description)),
          query && !matches.length ? note('pin-none', `No other skill matches “${query}”.`) : null,
          matches.length > 6 ? note('pin-more', `${matches.length - 6} more match. Type more of the name to narrow it down.`) : null,
        ])}

        {group('share', 'Your setup', 'copy it to another computer or a teammate', [
          smallButton({ Text, Button }, 'setup-copy', 'Copy my setup', async press => {
            await $.ui.copy({ text: setupText(await getPrefs($)), surface: press.surface })
            $.ui.toast('Copied. Paste it in Settings, Your setup, on the other computer.', { place: 'bar', key: 'usage-copy' })
          }, { weight: 'medium', color: sTint('link') }),
          <Input
            key="setup-paste"
            label="Use a setup"
            placeholder="paste it here"
            submitLabel="Use"
            onSubmit={async v => {
              const ok = readSetup(String(v), await getPrefs($)) != null
              if (ok) {
                await changePrefs($, q => readSetup(String(v), q) ?? q)
                // Out of the field, so the next words typed don't land in it.
                void $.ui.focus({ requestId: 'usage-settings', key: 'setup-copy' })
              }
              $.ui.toast(ok ? 'Setup in use. Undo at the top takes it back.' : 'That is not a cockpit setup. Copy it again with Copy my setup.', { place: 'bar', key: 'usage-setup' })
            }}
          />,
          note('setup-help', 'It holds your look, chips and alerts. Pinned skills and risk warnings are never part of it.'),
        ])}

        <Box key="defaults" paddingTop={sectionTop} flexDirection="column" gap="xs" alignItems="flex-start">
          {smallButton({ Text, Button }, 'set-defaults', armed ? 'Sure? Resets all but pinned skills and hidden modes' : 'Back to defaults', () => {
            if (!armed) return void update($, resetArmed, () => true)
            void update($, resetArmed, () => false)
            void changePrefs($, q => resetPrefs(q, false))
          }, armed ? { weight: 'medium', color: sTint('bad') } : { weight: 'medium', color: sTint('link') })}
          <Text size="caption" dimColor>Saved on this computer, kept between sessions.</Text>
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const u = await read($, usage)
    // Drawing may not write state, so the boot runs just after this draw, on the clock.
    if (u === null && !isBooting) {
      try {
        $.clock.after(0, () => void boot($).catch(() => undefined))
        isBooting = true
      } catch {
        // If the host refuses a timer here, the next session event boots instead.
      }
    }
    const pr = await getPrefs($)
    lastDraw.set(e.surface, e.props.hasSurvey ? 'Claude Code is asking a short survey in its place. Answer or close the survey.' : e.props.isCollapsed ? FOLDED : undefined)
    if (u === null || !u.context || !u.limits || e.props.hasSurvey || pr.isHidden) return next(e)

    const s = await read($, stats)
    // A terminal opens the details in a pane instead.
    const open = e.surface !== 'terminal' && (await read($, isOpen))
    const showDetails = () => (isTerminal ? openDetails($) : update($, isOpen, v => !v))
    const p5 = await read($, pace)
    const tc = await read($, turn)
    const g = await read($, git)
    const mdl = await read($, model)
    const md = await read($, modes)
    const l = await read($, life)
    const t = (await read($, now)) || Date.now()
    const elements = $.ui.resolve(e)
    const { Box, Text, Button } = elements
    // The terminal has no Svg.
    const Svg = svgOf(elements)
    const isTerminal = e.surface === 'terminal'
    // A phone, or a very thin window: short labels, notes under their values, footer buttons that wrap.
    const isNarrow = (e.props.bodyColumns ?? 120) < 46
    // Extras beside a value (reset time, last prompt's cost) only where they push no chip out.
    const isWide = (e.props.bodyColumns ?? 120) >= 100
    // ✕ beside every chip. The styles that hide or stretch chips wait until that is done.
    const tidying = await read($, isTidying)
    const folded = pr.isFolded && !tidying
    // In a very thin window the wide styles draw as Classic, and so does a flight without its meter bars.
    const isLined = pr.style === 'flight' || pr.style === 'rows'
    const style: StyleName = (isNarrow && (isLined || pr.style === 'panel')) || (isLined && pr.meters !== 'bar') || tidying || (folded && (isLined || pr.style === 'panel')) ? 'classic' : pr.style
    const isQuiet = style === 'quiet'
    const isFuel = style === 'fuel'
    // A frame around every chip, its name on the frame.
    const isFramed = style === 'panel' && isTerminal
    const isDials = style === 'panel' && !isTerminal
    // "All clear" must hold for what matters most, so Quiet watches these also when their chips are off.
    const shows = (c: Chip) => (isQuiet && (c === 'context' || c === 'limits' || c === 'risk')) || !pr.off.includes(c)

    // Sizes are text cells on every surface.
    const th: ThemeName = pr.theme
    const hue = (r: Role) => color(th, r, e.surface)
    const strong = 'medium' as const

    // Many terminals draw ⚠ two cells wide, over the space after it.
    const warnSign = isTerminal ? '⚠  ' : '⚠ '
    const meter = (key: string, label: string, raw?: number, extra?: string, quiet?: string, isEstimate?: boolean, clock?: number) => {
      const pct = raw == null ? undefined : clamp(raw)
      const drawn = pct == null || pr.meters !== 'bar' ? null : styledMeter({ Box, Text, Svg }, style, th, e.surface, pct, pr, clock, `${label} ${pct}%`)
      const figure = (
        <Text size="caption" weight={strong} tabular color={pct == null ? undefined : figureColor(th, pct, e.surface, pr)}>
          {pct == null ? '–' : `${isEstimate ? '~' : ''}${isFuel ? 100 - pct : pct}%${isFuel ? ' left' : ''}`}
        </Text>
      )
      const notes = [
        quiet ? <Text key="quiet" size="caption" dimColor tabular>{quiet}</Text> : null,
        extra ? <Text key="extra" size="caption" color={hue('warn')} tabular>{extra}</Text> : null,
      ]
      const name = isFramed ? null : <Text size="caption" dimColor>{label}</Text>
      return isDials ? (
        <Box key={key} flexDirection="row" gap="sm" alignItems="center" flexShrink={0}>
          {drawn}
          <Box flexDirection="column">
            {name}
            <Box flexDirection="row" gap="xs">{figure}{notes}</Box>
          </Box>
        </Box>
      ) : (
        <Box key={key} flexDirection="row" gap="xs" alignItems="center" flexShrink={0}>
          {name}
          {drawn}
          {figure}
          {notes}
        </Box>
      )
    }

    // A dim word that says what it is, then the value: the same shape as the meters, no emoji.
    const chip = (key: string, label: string, value: string, tint?: string) => (
      <Box key={key} flexDirection="row" gap="xs" alignItems="center" flexShrink={0}>
        {isFramed ? null : <Text size="caption" dimColor>{label}</Text>}
        <Text size="caption" weight={strong} tabular color={tint}>{value}</Text>
      </Box>
    )

    const { hereMins, five, fiveEta, etaOf, cacheLeft, cacheWarm, lastUsd } = figures(u, p5, tc, t)
    const ctxPct = u.context.percent == null ? undefined : clamp(u.context.percent)
    const isRunning = tc.startedAt != null

    // One row, never wrapped: each item has a priority and an estimated width in
    // cells; the lowest-priority items drop out first when the row runs short.
    // Items also carry a group, by the question they answer: 0 room left, 1 safety, 2 the rest.
    // They render in group order, then the order they were added. Room sits on the left, the rest on the right.
    // `needsYou` marks what the Quiet style lights up.
    type Item = { key: string; group: 0 | 1 | 2; prio: number; cells: number; node: RenderChildren; needsYou: boolean }
    let items: Item[] = []
    // A terminal draws one cell per letter; the app's caption face is narrower.
    const add = (group: Item['group'], prio: number, text: string, node: RenderChildren, key: string, needsYou = false, title?: string) => {
      if (!isFramed) {
        items.push({ key, group, prio, cells: isTerminal ? text.length + 2 : Math.ceil(text.length * 0.8) + 2, node, needsYou })
        return
      }
      // The name moves up onto the frame, painted over its top edge; what has no frame sits level with the text inside the others.
      const inner = title ? Math.max(title.length + 2, text.startsWith(title) ? text.length - title.length - 1 : text.length) : text.length
      const framed = title ? (
        <Box key={`frame-${key}`} position="relative" flexShrink={0}>
          <Box borderStyle="round" borderColor={color(th, 'track', e.surface)} paddingX={1} minWidth={title.length + 5}>{node}</Box>
          <Box position="absolute" top={0} left={1}><Text size="caption" dimColor>{` ${title} `}</Text></Box>
        </Box>
      ) : <Box key={`level-${key}`} height={3} paddingY={1} flexShrink={0}>{node}</Box>
      items.push({ key, group, prio, cells: inner + (title ? 6 : 2), node: framed, needsYou })
    }
    const isLow = (pct?: number) => pct != null && clamp(pct) >= pr.warnAt
    // What a meter and its figure take, for the width estimate.
    const gauge = `${'▬'.repeat(METER_W[style])} 100%${isFuel ? ' left' : ''}`

    const short = (full: string) => (pr.compact || isNarrow ? (SHORT[full] ?? full) : full)
    // Flight path draws the context as its own line above the row; Dashboard does so for the context and every limit.
    const isFlying = style === 'flight' && ctxPct != null && shows('context')
    const isRows = style === 'rows'
    const lines: RenderChildren[] = []
    // What a dashboard bar may take beside its label, figure and note.
    const longW = Math.max(12, Math.min(60, (e.props.bodyColumns ?? 120) - 48))
    const dashLine = (key: string, label: string, raw: number, quiet?: string, extra?: string, clock?: number, isEstimate?: boolean) => {
      const pct = clamp(raw)
      return (
        <Box key={`line-${key}`} flexDirection="row" gap="sm" alignItems="center">
          <Box width={8} flexShrink={0}><Text size="caption" dimColor>{label}</Text></Box>
          {clock == null ? themedBar({ Box, Text }, th, e.surface, pct, longW, pr) : clockBar({ Box, Text }, th, e.surface, pct, longW, pr, clock)}
          <Box width={5} flexShrink={0} justifyContent="flex-end"><Text size="caption" weight={strong} tabular color={figureColor(th, pct, e.surface, pr)}>{`${isEstimate ? '~' : ''}${pct}%`}</Text></Box>
          {extra ? <Text size="caption" color={hue('warn')} tabular>{extra}</Text> : null}
          {quiet ? <Text size="caption" dimColor tabular wrap="truncate">{quiet}</Text> : null}
        </Box>
      )
    }
    if (isRows && ctxPct != null && shows('context')) lines.push(dashLine('ctx', short('Context'), ctxPct, u.context.tokens && u.context.window && !pr.compact ? `${k(u.context.tokens)} of ${k(u.context.window)}` : undefined, undefined, undefined, u.context.isEstimate))
    if (shows('context') && !isFlying && !(isRows && ctxPct != null)) add(0, 0, `${short('Context')} ${gauge}`, meter('ctx', short('Context'), u.context.percent, undefined, undefined, u.context.isEstimate), 'ctx', isLow(ctxPct), short('Context'))
    if (shows('context') && ctxPct != null && ctxPct >= 80) {
      add(0, 1, 'Compact', smallButton({ Text, Button }, 'compact', 'Compact', () => void pressCompact($), { weight: strong }), 'compact', true)
    }
    if (shows('limits') && !u.limits.length) {
      // No reading yet (before Claude's first reply), or an API key with no subscription limits.
      add(0, 1, `${short('5h')} –`, meter('five_hour', short('5h'), undefined), 'five_hour', false, short('5h'))
    }
    if (shows('limits')) {
      for (const x of u.limits) {
        const mins = etaOf(x)
        const ahead = aheadOfClock(x, t)
        const warn = mins != null ? `${warnSign}${isFuel ? 'empty' : 'full'} in ~${span(mins)}` : ahead != null ? (isFuel ? `${ahead}% too fast` : `${ahead}% ahead`) : undefined
        // Short labels and thinner windows keep the reset time in the details card.
        const resets = x.resetsAt && !pr.compact && isWide ? `${isFuel ? 'refills' : 'resets'} ${span(minsUntil(Date.parse(x.resetsAt), t))}` : undefined
        const label = short(LABELS[x.kind] ?? x.kind)
        if (isRows) {
          lines.push(dashLine(x.kind, label, x.percent, resets, warn, windowGone(x, t)))
          continue
        }
        // In the newer styles a limit in the red goes in first, like the risk warning.
        const isRed = style !== 'classic' && clamp(x.percent) >= pr.badAt
        add(0, isRed ? 0 : x === five ? 1 : isTerminal ? 2 : 4, `${label} ${gauge} ${resets ?? ''} ${warn ?? ''}`, meter(x.kind, label, x.percent, warn, resets, false, windowGone(x, t)), x.kind, isLow(x.percent) || warn != null, label)
      }
    }
    const { shown: riskLabels, mode: evMode } = await riskState($, pr.riskOff)
    if (shows('risk') && riskLabels.length) {
      const label = `${warnSign}${riskLabels.join(' · ')}`
      const hide = () =>
        void update($, riskDismissed, d => ({
          labels: [...new Set([...d.labels, ...riskLabels])].filter(l => l !== BYPASS_LABEL),
          mode: riskLabels.includes(BYPASS_LABEL) ? evMode : d.mode,
        }))
      add(
        1,
        // The newer styles take more room, so there the warning goes in before anything can push it out.
        style === 'classic' ? 1 : 0,
        label + ' ✕',
        <Box key="risk" flexDirection="row" alignItems="center" gap="xs" flexShrink={0}>
          <Text size="caption" weight="semibold" color="error">{label}</Text>
          <Button key="risk-dismiss" plain dimColor label="✕" onPress={hide} />
        </Box>,
        'risk',
        true,
        'Risk',
      )
      // Its own chip, so on a full band the offer gives way before the figures do.
      if (riskLabels.includes(BYPASS_LABEL) && !pr.riskAsk) {
        const askFirst = async () => {
          await changePrefs($, q => ({ ...q, riskAsk: true }))
          $.ui.toast('Claude now waits for your OK before risky commands. Change it in /band settings risk.', { place: 'bar', key: 'usage-ask' })
        }
        add(1, 7, 'Ask before risky commands', smallButton({ Text, Button }, 'risk-ask', 'Ask before risky commands', () => void askFirst(), { color: hue('link') }), 'risk-ask', true)
      }
    }
    const up = await read($, updates)
    const pending = up ? up.items.filter(x => isDue(x, e.surface)) : []
    if (shows('updates') && (pending.length || up?.isBelowMinimum)) {
      const n = Math.max(1, pending.length)
      const label = `↑ ${n} update${n === 1 ? '' : 's'}`
      add(
        2,
        up?.isBelowMinimum ? 0 : 6,
        label,
        <Button key="updates" plain onPress={() => void $.ui.open({ id: UPDATES_PANE, title: 'Updates' })}>
          <Text size="caption" weight={strong} color={up?.isBelowMinimum ? hue('bad') : hue('link')}>{label}</Text>
        </Button>,
        'updates',
        up?.isBelowMinimum === true,
        'Updates',
      )
    }
    const working = await read($, agents)
    if (shows('agents') && working.length) {
      const spent = agentsUsd(working)
      const isCostly = pr.agentAlert > 0 && spent >= pr.agentAlert
      const label = `${working.length} agent${working.length === 1 ? '' : 's'}${isCostly ? ` ~${usd(spent)}` : ''}`
      add(1, 4, label, smallButton({ Text, Button }, 'agents', label, () => void $.ui.open({ id: AGENTS_PANE, title: 'Agents' }), { weight: strong, color: isCostly ? hue('warn') : undefined }), 'agents', isCostly, 'Agents')
    }
    const changed = await read($, lastTurn)
    if (shows('changes') && !isRunning && changed.length) {
      const plus = changed.reduce((a, c) => a + (c.added ?? 0), 0)
      const minus = changed.reduce((a, c) => a + (c.removed ?? 0), 0)
      const files = `${changed.length} file${changed.length === 1 ? '' : 's'}`
      const label = `Changed ${files}${plus || minus ? ` +${plus} −${minus}` : ''}`
      add(
        1,
        3,
        label,
        <Button key="changes" plain label={label} onPress={() => void $.ui.open({ id: CHANGES_PANE, title: 'Last turn changed' })}>
          <Text size="caption" dimColor>{'Changed '}</Text>
          <Text size="caption" weight={strong}>{files}</Text>
          {plus || minus ? <Text size="caption" tabular color="success">{` +${plus}`}</Text> : null}
          {plus || minus ? <Text size="caption" tabular color="error">{` −${minus}`}</Text> : null}
        </Button>,
        'changes',
        false,
        'Changes',
      )
    }
    // Its own chip: the tests often run a turn after the edit, and on a full band it gives way before the model or the cost. A failure does not.
    const test = await read($, tested)
    if (shows('changes') && !isRunning && test) {
      add(1, test === 'failed' ? 3 : 8, TESTED_SHORT[test], smallButton({ Text, Button }, 'tested', TESTED_SHORT[test], () => void $.ui.open({ id: CHANGES_PANE, title: 'Last turn changed' }), test === 'failed' ? { color: 'error' } : { dimColor: true }), 'tested', test === 'failed', 'Tests')
    }
    if (shows('model') && mdl) {
      const eff = await read($, effortNow)
      const want = await read($, switching)
      const isLanding = want != null && ((want.model != null && !mdl.toLowerCase().startsWith(want.model)) || (want.effort != null && want.effort !== eff))
      const name = want?.model && !mdl.toLowerCase().startsWith(want.model) ? `${want.model[0]!.toUpperCase()}${want.model.slice(1)}` : mdl
      const level = want?.effort ?? eff
      const isAuto = (await activeAuto($)) != null
      const label = `${name}${level ? ` · ${level}` : ''}${isAuto ? ' auto' : ''}${isLanding ? '…' : ''}`
      add(
        2,
        3,
        label,
        <Button key="model" plain label={label} onPress={() => update($, picker, v => !v)}>
          <Text size="caption" weight={strong} color={hue('accent')}>{label}</Text>
        </Button>,
        'model',
        false,
        'Model',
      )
    }
    if (shows('modes')) {
      for (const m of md.filter(x => !pr.hiddenModes.includes(x.name))) {
        const isOn = m.level !== 'off'
        const label = `${isOn ? '●' : '○'} ${m.name}${isOn && m.level !== 'full' ? `:${m.level}` : ''}`
        add(
          2,
          4,
          label,
          <Button key={`mode-${m.name}`} plain label={label} onPress={() => void toggleMode($, m.name)}>
            <Text size="caption" color={isOn ? hue('good') : undefined} dimColor={!isOn}>{label}</Text>
          </Button>,
          `mode-${m.name}`,
          false,
          'Mode',
        )
      }
    }
    if (shows('git') && g) {
      const diff = `${g.added ? ` +${g.added}` : ''}${g.removed ? ` −${g.removed}` : ''}`
      add(
        1,
        8,
        `Git ${g.branch}${diff}`,
        <Box key="git" flexDirection="row" gap="xs" alignItems="center" flexShrink={0}>
          {isFramed ? null : <Text size="caption" dimColor>Git</Text>}
          <Text size="caption" weight="medium" wrap="truncate">{g.branch}</Text>
          {g.added ? <Text size="caption" tabular color="success">{`+${g.added}`}</Text> : null}
          {g.removed ? <Text size="caption" tabular color="error">{`−${g.removed}`}</Text> : null}
        </Box>,
        'git',
        false,
        'Git',
      )
    }
    if (shows('turn') && (isRunning || tc.lastMs != null)) {
      // Running: how long this turn has taken. Idle: how long the last one took.
      const label = isRunning ? 'Working' : 'Last reply'
      const v = clockFmt(isRunning ? t - tc.startedAt! : tc.lastMs!)
      add(1, 2, `${label} ${v}`, chip('turn', label, v, isRunning ? hue('accent') : undefined), 'turn', false, label)
    }
    if (shows('time')) add(2, 6, `Session ${span(hereMins)}`, chip('time', 'Session', span(hereMins)), 'time', false, 'Session')
    if (shows('counts')) {
      // Zeros say nothing, so a count shows once it has one.
      if (s.turns) add(2, 7, `Prompts ${s.turns}`, chip('turns', 'Prompts', String(s.turns)), 'turns', false, 'Prompts')
      if (s.tools) add(2, 7, `Tools ${s.tools}`, chip('tools', 'Tools', String(s.tools)), 'tools', false, 'Tools')
      if (s.files.length) add(2, 9, `Files ${s.files.length}`, chip('files', 'Files', String(s.files.length)), 'files', false, 'Files')
    }
    if (shows('cache') && u.cache) {
      // Warm: replies are cheaper and faster for the minutes shown; orange when it is about to cool.
      const soon = cacheWarm && cacheLeft != null && cacheLeft < 5
      const text = cacheWarm ? (cacheLeft != null ? span(cacheLeft) : 'warm') : u.context.tokens ? `cold, rereads ${k(u.context.tokens)}` : 'cold'
      add(0, soon ? 3 : 10, `Cache ${text}`, chip('cache', 'Cache', text, soon ? hue('warn') : cacheWarm ? undefined : 'inactive'), 'cache', soon, 'Cache')
    }
    if (shows('streak') && l && l.streak >= 1) {
      const days = `${l.streak} day${l.streak === 1 ? '' : 's'}`
      add(2, 7, `Streak ${days}`, chip('streak', 'Streak', days), 'streak', false, 'Streak')
    }
    if (shows('cost')) {
      const text = `${usd(u.usd ?? 0)}${lastUsd != null && isWide ? ` · last ${usd(lastUsd)}` : ''}`
      add(2, 0, `Cost ${text}`, chip('cost', 'Cost', text), 'cost', false, 'Cost')
    }
    const sky = await read($, weather)
    if (shows('weather') && sky?.temp != null && sky.asked === `${pr.weatherPlace}|${pr.weatherUnit}`) {
      const town = sky.name || pr.weatherPlace
      const label = town.length > 14 ? `${town.slice(0, 13)}…` : town
      const text = `${sky.temp}° ${sky.sky ?? ''}`
      add(2, 11, `${label} ${text}`, chip('weather', label, text), 'weather', false, label)
    }
    const waiting = await read($, isWaiting)
    if (shows('pet')) {
      const seen = await read($, activity)
      const isRed = riskLabels.length > 0 || [u.context.percent, ...u.limits.map(x => x.percent)].some(v => v != null && clamp(v) >= pr.badAt)
      const mood = moodOf({ isWaiting: waiting, isRed, isWorking: isRunning, idleMs: seen ? t - seen.last : 120_000 })
      const face = petFace(pr.petKind, mood)
      const says = `${petName(pr)} ${MOOD_TEXT[mood]}`
      add(2, 12, `${pr.petName} ${face}`, (
        <Button key="pet" plain label={says} onPress={() => void $.ui.toast(says, { place: 'bar', key: 'usage-pet' })}>
          {pr.petName && !isFramed ? <Text size="caption" dimColor>{`${pr.petName} `}</Text> : null}
          <Text size="caption" weight={strong} color={mood === 'alarm' ? hue('bad') : mood === 'waiting' ? hue('warn') : hue('accent')}>{face}</Text>
        </Button>
      ), 'pet', false, petName(pr))
    }
    // Claude's own task list: a bar, how many are done, and the one in hand.
    const tasks = await read($, todos)
    const doneN = tasks.filter(x => x.status === 'completed').length
    const doing = tasks.find(x => x.status === 'in_progress')?.content
    const hasTasks = shows('tasks') && tasks.length > 0 && (doneN < tasks.length || isRunning)
    const openTasks = () => void $.ui.open({ id: RECAP_PANE, title: 'This session' })
    // Filling up is good news here, so the bar never turns orange or red.
    const taskBar = (w: number) => themedBar({ Box, Text }, th, e.surface, clamp((100 * doneN) / tasks.length), w, pr, 'accent')
    const taskCount = `${doneN} of ${tasks.length}`
    const isTaskLine = hasTasks && pr.tasksAs === 'line' && !tidying
    if (hasTasks && !isTaskLine) {
      // Asked for as a chip, so it goes in before the chips that are only nice to have.
      add(1, 2, `Tasks ${'▬'.repeat(8)} ${taskCount}`, (
        <Box key="tasks" flexDirection="row" gap="xs" alignItems="center" flexShrink={0}>
          {isFramed ? null : <Text size="caption" dimColor>Tasks</Text>}
          {pr.meters === 'bar' ? taskBar(8) : null}
          {smallButton({ Text, Button }, 'tasks-open', taskCount, openTasks, { weight: strong })}
        </Box>
      ), 'tasks', false, 'Tasks')
    }
    const roomy = e.props.bodyColumns ?? 120
    const below: RenderChildren[] = []
    const taskLine = (room: number) => {
      const barW = pr.meters !== 'bar' ? 0 : isNarrow ? 8 : 20
      return (
        <Box key="line-tasks" flexDirection="row" gap="sm" alignItems="center">
          <Text size="caption" dimColor>Tasks</Text>
          {barW ? taskBar(barW) : null}
          <Box flexShrink={0}>{smallButton({ Text, Button }, 'tasks-open', taskCount, openTasks, { weight: strong })}</Box>
          {doing ? <Text size="caption" dimColor wrap="truncate">{cut(doing, Math.max(8, room - barW - 24))}</Text> : null}
        </Box>
      )
    }
    if (pr.agentLines && working.length && !folded && !tidying) {
      const shownAgents = working.slice(0, pr.agentLines)
      const factsOf = (a: AgentRow) => [span(minsUntil(t, a.startedAt)), a.model && modelName(a.model), a.tokens && `${k(a.tokens)} tokens`, a.usd && `~${usd(a.usd)}`].filter(Boolean).join(' · ')
      // Three columns, so the lines read as a table.
      const kindW = Math.min(16, Math.max(...shownAgents.map(a => a.type.length)))
      const factsW = isNarrow ? 0 : Math.max(...shownAgents.map(a => factsOf(a).length))
      const taskW = Math.max(8, Math.min(Math.max(...shownAgents.map(a => a.task.length)), roomy - kindW - factsW - 10))
      for (const a of shownAgents) {
        below.push(
          <Box key={`line-agent-${a.id}`} flexDirection="row" gap="sm" alignItems="center">
            <Box width={kindW} flexShrink={0}><Text size="caption" color={hue('accent')}>{cut(a.type, kindW)}</Text></Box>
            <Box width={taskW} flexShrink={0}><Text size="caption" wrap="truncate">{cut(a.task, taskW)}</Text></Box>
            {isNarrow ? null : <Text size="caption" dimColor tabular>{factsOf(a)}</Text>}
          </Box>,
        )
      }
      const more = working.length - pr.agentLines
      if (more > 0) below.push(<Box key="line-agents-more" flexDirection="row">{smallButton({ Text, Button }, 'agents-more', `+${more} more agent${more === 1 ? '' : 's'}`, () => void $.ui.open({ id: AGENTS_PANE, title: 'Agents' }), { dimColor: true })}</Box>)
    }
    if (pr.foldKey && !tidying) {
      const word = folded ? 'Unfold' : 'Fold'
      // A terminal draws the key in front: "f: Fold".
      add(2, folded ? 0 : 20, `f: ${word}`, (
        <Button key="fold" plain hotkey={pr.foldKey} label={word} onPress={() => void changePrefs($, q => ({ ...q, isFolded: !q.isFolded }))}>
          <Text size="caption" dimColor>{word}</Text>
        </Button>
      ), 'fold')
    }
    add(2, 0, '▸', smallButton({ Text, Button }, 'toggle', open ? '▾' : '▸', () => void showDetails(), { dimColor: true }), 'toggle')

    if (isQuiet) {
      const isCalm = !items.some(it => it.needsYou)
      items = items.filter(it => it.needsYou || ['model', 'updates', 'toggle'].includes(it.key))
      if (isCalm) {
        // Before the first reply there is nothing to judge by.
        const word = u.context.percent == null ? 'No reading yet' : 'All clear'
        const next5 = five?.resetsAt && !pr.compact ? `5h resets in ${span(minsUntil(Date.parse(five.resetsAt), t))}` : undefined
        add(0, 0, `● ${word} ${next5 ?? ''}`, (
          <Box key="clear" flexDirection="row" gap="md" alignItems="center" flexShrink={0}>
            <Text size="caption" weight={strong}><Text color={u.context.percent == null ? undefined : hue('good')}>● </Text>{word}</Text>
            {next5 ? <Text size="caption" dimColor tabular>{next5}</Text> : null}
          </Box>
        ), 'clear')
      }
    }

    // Folded: room left, and whatever needs the person.
    if (folded) {
      lines.length = 0
      items = items.filter(it => it.needsYou || ['ctx', 'five_hour', 'clear', 'risk', 'fold', 'toggle'].includes(it.key))
    }

    // Arranged by the person: one run from the left in their order, and what comes last drops first.
    const isArranged = pr.order.length > 0
    const chipOf = (key: string): Chip => (CHIPS.includes(key as Chip) ? key as Chip : key === 'ctx' || key === 'compact' || key === 'clear' ? 'context' : key === 'tested' ? 'changes' : key === 'risk-ask' ? 'risk' : key.startsWith('mode-') ? 'modes' : ['turns', 'tools', 'files'].includes(key) ? 'counts' : 'limits')
    const isControl = (it: Item) => it.key === 'toggle' || it.key === 'fold'
    if (tidying) {
      for (const it of items) {
        if (isControl(it)) continue
        const c = chipOf(it.key)
        it.cells += 3
        it.node = (
          <Box key={`tidy-${it.key}`} flexDirection="row" gap="xs" alignItems="center" flexShrink={0}>
            {it.node}
            {smallButton({ Text, Button }, `tidy-off-${it.key}`, '✕', () => void changePrefs($, q => withPatch(q, { off: [...new Set([...q.off, c])] })), { weight: strong, color: hue('link') })}
          </Box>
        )
      }
    }
    if (isArranged) {
      const order = fullOrder(pr.order)
      const place = (it: Item) => (isControl(it) ? -1 : order.indexOf(chipOf(it.key)))
      items.sort((a, b) => place(a) - place(b))
      // A warning always has room, and so do failed tests.
      for (const it of items) it.prio = it.key === 'fold' ? it.prio : it.key === 'risk' || (it.key === 'tested' && it.prio === 3) ? 0 : place(it) + 1
    }
    const isLeft = (it: Item) => (isArranged ? !isControl(it) : it.group === 0)

    const budget = Math.max(30, (e.props.bodyColumns ?? 120) - 6)
    const kept = new Set<string>()
    let used = 0
    let isFull = false
    for (const it of [...items].sort((a, b) => a.prio - b.prio)) {
      // In the person's own order a smaller chip never jumps ahead of one that did not fit.
      // The widths are generous guesses, so the last small control may use what they leave spare.
      if (it.key === 'fold' ? used + it.cells > budget + 6 : isFull || used + it.cells > budget) {
        isFull = isArranged
        continue
      }
      used += it.cells
      kept.add(it.key)
    }
    const ordered = isArranged ? items : [...items].sort((a, b) => a.group - b.group)
    const pick = (side: 'left' | 'right') =>
      ordered.filter(it => isLeft(it) === (side === 'left') && kept.has(it.key)).map(it => it.node)
    // What did not fit: a second row, or behind a +N button that unfolds them here.
    const moreShown = await read($, moreOpen)
    const left = items.filter(it => !kept.has(it.key)).sort((a, b) => a.prio - b.prio)
    // "not tested" alone is not worth a second row.
    const waitingRoom = left.filter(it => it.key !== 'fold') // a control, not worth a row either
    const dropped = waitingRoom.length === 1 && waitingRoom[0]!.key === 'tested' ? [] : waitingRoom
    // Where the first row is full, Fold sits at the end of the second, so its key always works there.
    const lateFold = dropped.length ? left.find(it => it.key === 'fold')?.node ?? null : null
    // With nothing for its left half, the second row carries the task list there instead of leaving a gap.
    const lateCells = dropped.reduce((sum, it) => sum + it.cells, lateFold ? 9 : 0)
    const isShared = isTaskLine && !folded && dropped.length > 0 && pr.rows >= 2 && !isFramed && !dropped.some(isLeft) && lateCells < roomy - 50
    if (isTaskLine && !folded && !isShared) below.unshift(taskLine(roomy))
    const overflow = dropped.length
      // A second row of frames would take six lines, so there the rest waits behind +N.
      ? pr.rows >= 2 && !isFramed && !folded
        ? (
            // Under the first row's halves: meters on the left, the rest on the right.
            <Box key="row2" flexDirection="row" alignItems="center" justifyContent="space-between" gap="md">
              <Box key="left2" flexDirection="row" alignItems="center" columnGap="md" flexWrap="wrap" flexShrink={isArranged ? 1 : 0}>
                {isShared ? taskLine(roomy - lateCells - 4) : dropped.filter(isLeft).map(it => it.node)}
              </Box>
              <Box key="right2" flexDirection="row" alignItems="center" justifyContent="flex-end" columnGap={isTerminal ? 'md' : 'sm'} flexWrap="wrap" flexShrink={1}>
                {dropped.filter(it => !isLeft(it)).map(it => it.node)}
                {lateFold}
              </Box>
            </Box>
          )
        : (
            <Box key="row2" flexDirection="row" alignItems="center" justifyContent="flex-end" columnGap={isTerminal ? 'md' : 'sm'} flexWrap="wrap">
              {moreShown ? dropped.map(it => it.node) : null}
              <Button
                key="more"
                plain
                dimColor
                label={moreShown ? 'less ▴' : `+${dropped.length} more ▾`}
                onPress={() => void update($, moreOpen, v => !v)}
              />
              {lateFold}
            </Box>
          )
      : null

    const flown = `${u.context.isEstimate ? '~' : ''}${ctxPct}%`
    const tidyRow = tidying ? (
      <Box key="tidy-row" flexDirection="row" flexWrap="wrap" gap="md" alignItems="center">
        <Text size="caption" dimColor>Click ✕ to take a chip off the band. Settings brings it back.</Text>
        {(await read($, undo)).length ? smallButton({ Text, Button }, 'tidy-undo', 'Undo', () => void undoPrefs($), { weight: strong, color: hue('link') }) : null}
        {smallButton({ Text, Button }, 'tidy-done', 'Done', () => void update($, isTidying, () => false), { weight: strong, color: hue('link') })}
      </Box>
    ) : null

    const flightRow = isFlying ? (
      <Box key="flight" flexDirection="row" gap="xs" alignItems="center">
        <Text size="caption" dimColor>{short('Context')}</Text>
        {flightLine({ Box, Text }, th, e.surface, ctxPct, isTerminal ? Math.max(10, (e.props.bodyColumns ?? 120) - short('Context').length - flown.length - 5) : 20, pr)}
        <Text size="caption" weight={strong} tabular color={figureColor(th, ctxPct, e.surface, pr)}>{flown}</Text>
      </Box>
    ) : null

    const row = (
      <Box key="rows" flexDirection="column" gap="xs">
      {tidyRow}
      {flightRow}
      {lines}
      <Box key="row" flexDirection="row" alignItems="center" justifyContent="space-between" gap="md">
        <Box key="left" flexDirection="row" alignItems="center" gap="md" flexShrink={0}>
          {pick('left')}
        </Box>
        <Box key="right" flexDirection="row" alignItems="center" gap={isTerminal ? 'md' : 'sm'} flexShrink={1} justifyContent="flex-end">
          {pick('right')}
        </Box>
      </Box>
      {overflow}
      {below}
      </Box>
    )

    const hint = await read($, hints)
    const fillWith = (prefix: string, pick?: string) => async () => {
      await startWith($, prefix, hint.draft)
      if (pick) {
        await change<Record<string, number>>($, 'picks', {}, was => ({ ...was, [pick]: (was[pick] ?? 0) + 1 }))
      }
    }
    const advice = pr.promptHints ? adviceFor(hint.draft) : undefined
    const nowModel = (mdl ?? '').toLowerCase()
    // Someone on Fable picked it on purpose, so the hint does not send them elsewhere.
    const best = pr.modelHint && !nowModel.startsWith('fable') ? pickModel(hint.draft) : undefined
    // In a long chat a new model reads it all again without the cache, so a cheaper one would not save anything.
    const rank = (m: string) => ['haiku', 'sonnet', 'opus'].findIndex(x => m.startsWith(x))
    const isLongChat = cacheWarm && (u.context.tokens ?? 0) >= 50_000
    const fit = best && isLongChat && rank(best.model) < rank(nowModel) ? undefined : best
    const nowEffort = await read($, effortNow)
    const cap = (w: string) => `${w[0]!.toUpperCase()}${w.slice(1)}`
    const fitLabel = fit ? `${cap(fit.model)} · ${fit.effort}` : ''
    const isSameModel = fit != null && nowModel.startsWith(fit.model)
    const isFit = isSameModel && nowEffort === fit.effort
    const pickerOpen = await read($, picker)
    const ui2 = { Text, Button }
    // Everything that acts at once looks the same: the theme's link colour.
    const action = { weight: strong, color: hue('link') }
    // Unfolded, the first word of every line sits in one column.
    const cols = e.props.bodyColumns ?? 120
    const isLineOnly = pr.oneHint && !(await read($, hintsOpen))
    const helpLine = (key: string, word: string, nodes: RenderChildren[]) => (
      <Box key={key} flexDirection="row" gap="sm">
        <Box width={isLineOnly ? undefined : 8} flexShrink={0}><Text size="caption" dimColor>{word}</Text></Box>
        <Box flexDirection="row" flexWrap="wrap" alignItems="center" gap="sm" flexShrink={1}>
          {nodes}
        </Box>
      </Box>
    )
    // On automatic there is nothing to click: say what the prompt will run on.
    const { pick: lastPick, isPaused } = await read($, auto)
    const willRun = pr.autoModel && !isPaused && !nowModel.startsWith('fable') && hint.draft ? autoPickFor(hint.draft, lastPick, pr, nowModel, u.context.tokens ?? 0) : null
    const modelRow = pr.autoModel && !isPaused ? (willRun && willRun !== lastPick ? helpLine('hint-model', 'Model', [
      <Text key="model-auto" size="caption">{[willRun.model && cap(willRun.model), willRun.effort].filter(Boolean).join(' · ')}</Text>,
      <Text key="model-why" size="caption" dimColor>{`automatic: ${willRun.why}`}</Text>,
    ]) : null) : fit && !isFit ? helpLine('hint-model', 'Model', [
      smallButton(ui2, 'model-use', isSameModel ? `Set thinking to ${fit.effort}` : `Switch to ${fitLabel}`, () => void switchSession($, { model: isSameModel ? undefined : fit.model, effort: fit.effort }, e.surface), action),
      <Text key="model-why" size="caption" dimColor>{fit.why}</Text>,
    ]) : null
    const imp = await read($, improved)
    const isImproved = imp != null && !imp.isWorking && imp.after === hint.draft.trim()
    const improveRow = pr.modelHint && !hint.draft.startsWith('/') && hint.draft.trim().length >= 12 ? (
      <Box key="hint-improve" flexDirection="row" flexWrap="wrap" alignItems="center" gap="sm">
        {isImproved ? <Text size="caption" dimColor>Prompt improved.</Text> : null}
        {isImproved
          ? smallButton(ui2, 'improve-undo', 'Undo', () => undoImprove($), action)
          : smallButton(ui2, 'improve', imp?.isWorking ? 'Improving…' : 'Improve prompt', () => void improveDraft($), action)}
      </Box>
    ) : null
    const pickerRow = pickerOpen ? (
      <Box key="picker" flexDirection="column" gap="xs">
        <Box key="picker-models" flexDirection="row" flexWrap="wrap" alignItems="center" gap="sm">
          <Text size="caption" dimColor>Model</Text>
          {MODELS.map(m => (
            <Button key={`pick-model-${m}`} plain dimColor={!nowModel.startsWith(m)} label={cap(m)} onPress={() => void pickNow($, { model: m }, e.surface)} />
          ))}
          <Button key="pick-model-auto" plain dimColor={!pr.autoModel || isPaused} label="Automatic" onPress={() => void autoOn($)} />
        </Box>
        <Box key="picker-efforts" flexDirection="row" flexWrap="wrap" alignItems="center" gap="sm">
          <Text size="caption" dimColor>Thinking</Text>
          {EFFORTS.map(x => (
            <Button key={`pick-effort-${x}`} plain dimColor={nowEffort !== x} label={x} onPress={() => void pickNow($, { effort: x }, e.surface)} />
          ))}
        </Box>
        <Text key="picker-note" size="caption" dimColor>
          {e.surface === 'desktop'
            ? 'Switches this chat at once. The app\'s own model label below can keep the old name; typing /model and the name yourself updates it too.'
            : 'Also becomes your default for new sessions. For this session only, type /model and press s.'}
        </Text>
      </Box>
    ) : null
    const fiveLeft = five?.resetsAt ? span(minsUntil(Date.parse(five.resetsAt), t)) : undefined
    const limitWarn =
      hint.draft && isBigJob(hint.draft) && five && (five.percent >= 75 || (fiveEta != null && fiveEta < 60))
        ? `This looks like a big job, and the 5h limit is at ${clamp(five.percent)}%${fiveLeft ? ` (resets in ${fiveLeft})` : ''}`
        : undefined
    const armedPlugin = await read($, installArmed)
    const busyWith = await read($, updating)
    // On one line only the best fits show; the others wait behind "+N more".
    const shownItems = isLineOnly ? hint.items.slice(0, cols >= 130 ? 2 : 1) : hint.items
    const skillsRow = shownItems.length ? helpLine('hint-items', shownItems.some(it => it.kind === 'skill') ? 'Skills' : 'Use', [
      ...shownItems.map(it =>
        it.kind === 'skill'
          ? smallButton(ui2, `hint-${it.name}`, `/${it.name.split(':').pop()}`, fillWith(`/${it.name} `, it.name), { weight: strong })
          : smallButton(ui2, `hint-${it.name}`, `${it.name} ↗`, fillWith(`Use ${it.name}: `), { weight: strong }),
      ),
      smallButton(ui2, 'hint-dismiss', '✕', () => update($, hints, was => ({ ...was, items: [] })), { dimColor: true }),
    ]) : null
    const popularRow = hint.popular ? helpLine('hint-popular', 'Popular', [
      <Text key="popular-name" size="caption">{hint.popular.name}</Text>,
      <Text key="popular-why" size="caption" dimColor>{`${k(hint.popular.installs)} installs, you don't have it`}</Text>,
      smallButton(ui2, 'popular-install', busyWith === hint.popular.name ? 'Installing…' : armedPlugin === hint.popular.name ? 'Sure? It loads in every session' : 'Install', () => void installPopular($, hint.popular!.name), action),
      smallButton(ui2, 'popular-no', '✕', () => void refusePopular($, hint.popular!.name), { dimColor: true }),
    ]) : null
    const tipRow = advice?.tip ? helpLine('hint-tip', 'Tip', [<Text key="tip-text" size="caption">{advice.tip}</Text>]) : null
    const addRow = advice?.add ? helpLine('hint-add', 'Add', [smallButton(ui2, 'advice-add', `+ ${advice.add}`, () => addToDraft($, advice.add!), action)]) : null
    // The most useful first: one click on a skill does more than a tip to read.
    const helpRows = [skillsRow, popularRow, modelRow, tipRow, addRow].filter(Boolean)
    const hidden = Math.max(0, helpRows.length - 1) + (skillsRow ? hint.items.length - shownItems.length : 0)
    const moreHelp = !pr.oneHint || (isLineOnly && !hidden) || !helpRows.length ? null
      : smallButton(ui2, 'hints-more', isLineOnly ? `+${hidden} more ▾` : 'less ▴', () => void update($, hintsOpen, v => !v), { dimColor: true })
    const hintRow =
      helpRows.length || limitWarn || improveRow || pickerRow ? (
        <Box key="hints" flexDirection="column" gap="xs">
          {pickerRow}
          {limitWarn ? (
            <Text key="hint-limit" size="caption" color={hue('warn')}>{`${warnSign}${limitWarn}`}</Text>
          ) : null}
          {isLineOnly ? null : helpRows}
          <Box key="hint-line" flexDirection="row" flexWrap="wrap" alignItems="center" columnGap="md" rowGap="xs">
            {/* Improve stays first: a suggestion that arrives late would push it out from under the click. */}
            {improveRow}
            {isLineOnly ? helpRows[0] : null}
            {moreHelp}
          </Box>
        </Box>
      ) : null

    const showWelcome = await read($, welcome)
    // The long caption is ~110 cells; the extra buttons need ~70. Below either, drop them so the card keeps to one line.
    const narrow = cols < 120
    const tight = cols < 70
    const closeWelcome = async () => {
      await change<boolean>($, 'welcomed', true, () => true)
      await update($, welcome, () => false)
    }
    const canUndoLook = showWelcome && (await read($, undo)).length > 0
    const welcomeRow = showWelcome ? (
      <Box key="welcome" flexDirection="column" gap="xs">
        <Text size="caption" dimColor>
          {narrow ? 'Cockpit is on. Pick a look:' : 'Cockpit is on. Pick a look, the band changes at once:'}
        </Text>
        <Box key="welcome-buttons" flexDirection="row" flexWrap="wrap" alignItems="center" columnGap="md" rowGap="xs">
          {(['minimal', 'balanced', 'everything'] as PresetName[]).map(n =>
            smallButton(ui2, `welcome-${n}`, `${pr.preset === n ? '●' : '○'} ${n[0]!.toUpperCase()}${n.slice(1)}`, () => void changePrefs($, q => applyPreset(q, n)), pr.preset === n ? { weight: strong } : { dimColor: true }),
          )}
          {pr.preset === 'custom' && !tight ? smallButton(ui2, 'welcome-custom', '● Custom', () => {}, { weight: strong }) : null}
          {canUndoLook ? smallButton(ui2, 'welcome-undo', 'Undo', () => void undoPrefs($), { dimColor: true }) : null}
          {tight ? null : smallButton(ui2, 'welcome-details', 'Details', async () => { await (isTerminal ? openDetails($) : update($, isOpen, () => true)); await closeWelcome() }, { dimColor: true })}
          {tight ? null : smallButton(ui2, 'welcome-settings', 'Settings', async () => { await $.ui.open({ id: SETTINGS_PANE, title: 'Band settings' }); await closeWelcome() }, { dimColor: true })}
          {smallButton(ui2, 'welcome-ok', 'Done', () => void closeWelcome(), { weight: strong, color: hue('link') })}
        </Box>
        <Box key="welcome-ask-row" flexDirection="row" alignItems="center" gap="md">
          {smallButton(ui2, 'welcome-ask', `${pr.riskAsk ? '●' : '○'} Ask me before risky commands`, () => void changePrefs($, q => ({ ...q, riskAsk: !q.riskAsk })), pr.riskAsk ? { weight: strong } : { dimColor: true })}
          {narrow ? null : <Text size="caption" dimColor>Claude waits for your OK before deleting folders, force pushing and similar.</Text>}
        </Box>
        {tight ? null : (
          <Text key="welcome-tip" size="caption" dimColor>
            {isTerminal ? 'Clicks do nothing? Type /tui fullscreen. Change anything later with /band settings.' : 'Change anything later: ▸ on the band, then Settings, or type /band settings.'}
          </Text>
        )}
      </Box>
    ) : null

    if (!open) {
      return (
        <Box flexDirection="column" gap="xs" paddingX="xs">
          {welcomeRow}
          {folded ? null : hintRow}
          {row}
        </Box>
      )
    }

    const details = await detailRows($, u, e.surface, e.props.bodyColumns ?? 120, false, { Box, Text, Button })
    return (
      <Box flexDirection="column" gap="xs" paddingX="xs">
        {welcomeRow}
        {folded ? null : hintRow}
        {row}
        <Box flexDirection="column" gap="xs" paddingX="sm" paddingY="xs" borderStyle="round" borderColor="promptBorder">
          {details}
        </Box>
      </Box>
    )
  }).catch(($, e, next) => {
    lastDraw.set(e.surface, 'cockpit hit an error while drawing it. Restart Claude Code, and report it if it comes back.')
    return next(e)
  })
}
