// The parts that have no drawing: automatic model choice, the task list tools, sounds, weather and the pet.

import type { AutoPick, ModelPick, Prefs, Todo, Weather } from '../types'
import { pickModel } from './fit'

// ---- automatic model choice ----

export const PICKABLE: ModelPick['model'][] = ['haiku', 'sonnet', 'opus']
const rankOf = (name: string) => PICKABLE.findIndex(m => name.toLowerCase().startsWith(m))

/** Past this many tokens a cheaper model rereads the whole chat without the cache, which costs more than it saves. */
const LONG_CHAT = 50_000

/**
 * What the next turns run on, judged by the prompt. With no clear fit the last choice stays, so a
 * "yes, go on" does not throw the cache away. `ran` is the model of the last request, by its shown name.
 */
export function autoPickFor(text: string, was: AutoPick | null, p: Pick<Prefs, 'autoModels' | 'autoEffort'>, ran: string, tokens: number): AutoPick | null {
  const best = pickModel(text)
  if (!best) return was
  const allowed = PICKABLE.filter(m => p.autoModels.includes(m))
  // A model that is not allowed gives way to the next stronger one, or to the strongest there is.
  const model = allowed.find(m => rankOf(m) >= rankOf(best.model)) ?? allowed.at(-1)
  if (model && tokens >= LONG_CHAT && rankOf(model) < rankOf(ran)) return was
  const effort = p.autoEffort ? best.effort : undefined
  return model || effort ? { model, effort, why: best.why } : null
}

/** What this request should name instead, or nothing. `base` is the turn's first model: a later change is Claude Code falling back, which stays. */
export function autoStep(pick: AutoPick | null, model: string, base: string, tokens: number): { model?: string; effort?: AutoPick['effort'] } {
  const own = model.replace(/^claude-/, '')
  // Someone on Fable picked it on purpose.
  if (!pick || model !== base || own.startsWith('fable')) return {}
  // A chat this long may not fit a smaller model's memory.
  const isTooLong = tokens > 150_000 && pick.model != null && rankOf(pick.model) < rankOf(own)
  const isOther = pick.model != null && !isTooLong && !own.startsWith(pick.model)
  return { ...(isOther ? { model: pick.model } : {}), ...(pick.effort ? { effort: pick.effort } : {}) }
}

// ---- Claude's task list ----

/** Follows TaskCreate and TaskUpdate. A new task after everything is done starts a new list. */
export function taskStep(prev: Todo[], tool: string, input: Record<string, unknown>, result: { text?: unknown; result?: unknown }): Todo[] | undefined {
  if (tool === 'TaskCreate') {
    const made = (result.result as { task?: { id?: unknown } } | undefined)?.task?.id
    const id = made != null ? String(made) : /#(\d+)/.exec(typeof result.text === 'string' ? result.text : '')?.[1]
    const content = String(input.subject ?? '').trim()
    if (!content) return undefined
    const open = prev.some(x => x.status !== 'completed') ? prev : []
    return [...open, { content, status: 'pending', id }]
  }
  if (tool !== 'TaskUpdate') return undefined
  const id = String(input.taskId ?? '')
  if (!id || !prev.some(x => x.id === id)) return undefined
  if (input.status === 'deleted') return prev.filter(x => x.id !== id)
  return prev.map(x => x.id !== id ? x : {
    ...x,
    content: typeof input.subject === 'string' && input.subject ? input.subject : x.content,
    status: typeof input.status === 'string' ? input.status : x.status,
  })
}

// ---- sounds ----

export const SOUNDS: Prefs['sound'][] = ['chime', 'bell', 'drop', 'voice']
export const SOUND_LABELS: Record<Prefs['sound'], string> = { chime: 'Chime', bell: 'Bell', drop: 'Drop', voice: 'Spoken words' }

/** Claude Code plays a mod's sound in a terminal on a Mac only. Elsewhere the computer's own player does; the file goes in as COCKPIT_SOUND or as an argument. */
export function playersFor(platform: string | undefined, file: string): string[][] {
  if (platform === 'windows') return [['powershell', '-NoProfile', '-NonInteractive', '-Command', '(New-Object Media.SoundPlayer $env:COCKPIT_SOUND).PlaySync()']]
  if (platform === 'linux' || platform === 'wsl') return [['paplay', file], ['aplay', '-q', file]]
  return []
}

// ---- weather (Open-Meteo, no account and no key) ----

/** World Meteorological Organization codes, as Open-Meteo gives them. */
export function skyOf(code: number): string {
  if (code === 0) return 'clear'
  if (code <= 2) return 'some clouds'
  if (code === 3) return 'cloudy'
  if (code <= 48) return 'fog'
  if (code <= 57) return 'drizzle'
  if (code <= 67) return 'rain'
  if (code <= 77) return 'snow'
  if (code <= 82) return 'showers'
  if (code <= 86) return 'snow showers'
  return 'thunderstorm'
}

const json = (text: string): any => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export function readPlace(text: string): { name: string; lat: number; lon: number } | undefined {
  const x = json(text)?.results?.[0]
  return typeof x?.latitude === 'number' && typeof x?.longitude === 'number' ? { name: String(x.name ?? ''), lat: x.latitude, lon: x.longitude } : undefined
}

export function readSky(text: string): Pick<Weather, 'temp' | 'sky'> | undefined {
  const x = json(text)?.current
  return typeof x?.temperature_2m === 'number' && typeof x?.weather_code === 'number' ? { temp: Math.round(x.temperature_2m), sky: skyOf(x.weather_code) } : undefined
}

// ---- the pet ----

export type Mood = 'waiting' | 'alarm' | 'working' | 'asleep' | 'happy' | 'calm'

export const PETS: Prefs['petKind'][] = ['cat', 'dog', 'bear', 'owl', 'robot']
const BODY: Record<Prefs['petKind'], [string, string]> = { cat: ['=', '='], dog: ['U', 'U'], bear: ['(', ')'], owl: ['{', '}'], robot: ['[', ']'] }
const EYES: Record<Mood, string> = { waiting: '?.?', alarm: 'x.x', working: 'o.o', asleep: '-.-', happy: '^w^', calm: '^.^' }
/** Plain letters, all one width, so the band never jumps when the mood changes. */
export const petFace = (kind: Prefs['petKind'], mood: Mood) => BODY[kind].join(EYES[mood])

export const MOOD_TEXT: Record<Mood, string> = {
  waiting: 'is waiting with Claude for your answer.',
  alarm: 'is worried: something on the band is red.',
  working: 'is watching Claude work.',
  asleep: 'is asleep. Nothing happened for a while.',
  happy: 'is happy: Claude just finished.',
  calm: 'is fine.',
}

export const petName = (p: Pick<Prefs, 'petKind' | 'petName'>) => p.petName || `${p.petKind[0]!.toUpperCase()}${p.petKind.slice(1)}`

export function moodOf(x: { isWaiting: boolean; isRed: boolean; isWorking: boolean; idleMs: number }): Mood {
  if (x.isWaiting) return 'waiting'
  if (x.isRed) return 'alarm'
  if (x.isWorking) return 'working'
  return x.idleMs >= 10 * 60_000 ? 'asleep' : x.idleMs < 60_000 ? 'happy' : 'calm'
}
