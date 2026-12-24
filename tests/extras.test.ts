// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { autoPickFor, autoStep, moodOf, petFace, playersFor, readPlace, readSky, taskStep } from '../hooks/extras'
import { DEFAULT_PREFS, normalizePrefs } from '../hooks/prefs'
import { readSetup, setupText } from '../hooks/setup'

const all = { autoModels: ['haiku', 'sonnet', 'opus'], autoEffort: true }
const QUESTION = 'what is a closure in javascript?'

test('the automatic model follows the prompt, and stays put when nothing fits', () => {
  const quick = autoPickFor(QUESTION, null, all, 'Opus 5.6', 1000)
  expect(quick).toMatchObject({ model: 'haiku', effort: 'low' })
  expect(autoPickFor('yes, go on', quick, all, 'Haiku', 1000)).toBe(quick)
  // A model that is not allowed gives way to the next stronger one.
  expect(autoPickFor(QUESTION, null, { autoModels: ['opus'], autoEffort: false }, 'Opus 5.6', 1000)).toMatchObject({ model: 'opus', effort: undefined })
  expect(autoPickFor(QUESTION, null, { autoModels: [], autoEffort: false }, 'Opus 5.6', 1000)).toBe(null)
  // A long chat does not move to a cheaper model.
  expect(autoPickFor(QUESTION, null, all, 'Opus 5.6', 60_000)).toBe(null)
})

test('the request changes only when it is safe to', () => {
  const pick = { model: 'haiku', effort: 'low', why: '' }
  const opus = 'claude-opus-5-6'
  expect(autoStep(pick, opus, opus, 1000)).toEqual({ model: 'haiku', effort: 'low' })
  expect(autoStep(null, opus, opus, 1000)).toEqual({})
  // Claude Code fell back to another model in the middle of the turn.
  expect(autoStep(pick, 'claude-sonnet-5-6', opus, 1000)).toEqual({})
  expect(autoStep(pick, 'claude-fable-5-2', 'claude-fable-5-2', 1000)).toEqual({})
  expect(autoStep(pick, opus, opus, 200_000).model).toBe(undefined)
  expect(autoStep({ ...pick, model: 'opus' }, opus, opus, 1000).model).toBe(undefined)
})

test('the task list follows TaskCreate and TaskUpdate', () => {
  const one = taskStep([], 'TaskCreate', { subject: 'Write it' }, { text: 'Task #1 created successfully: Write it' })
  expect(one).toEqual([{ content: 'Write it', status: 'pending', id: '1' }])
  const two = taskStep(one, 'TaskCreate', { subject: 'Test it' }, { result: { task: { id: '2' } } })
  const done = taskStep(two, 'TaskUpdate', { taskId: '1', status: 'completed' }, {})
  expect(done.map(x => x.status)).toEqual(['completed', 'pending'])
  expect(taskStep(done, 'TaskUpdate', { taskId: '2', status: 'deleted' }, {})).toHaveLength(1)
  expect(taskStep(done, 'TaskUpdate', { taskId: '9', status: 'completed' }, {})).toBe(undefined)
  // Everything done: the next task starts a new list.
  expect(taskStep([{ content: 'a', status: 'completed', id: '1' }], 'TaskCreate', { subject: 'b' }, { text: '#2' })).toHaveLength(1)
})

test('weather answers are read, and nonsense is not', () => {
  expect(readPlace('{"results":[{"name":"Haifa","latitude":32.8,"longitude":35}]}')).toEqual({ name: 'Haifa', lat: 32.8, lon: 35 })
  expect(readPlace('{}')).toBe(undefined)
  expect(readSky('{"current":{"temperature_2m":14.4,"weather_code":61}}')).toEqual({ temp: 14, sky: 'rain' })
  expect(readSky('<html>')).toBe(undefined)
})

test('the pet shows the most pressing thing, always at one width', () => {
  expect(moodOf({ isWaiting: true, isRed: true, isWorking: true, idleMs: 0 })).toBe('waiting')
  expect(moodOf({ isWaiting: false, isRed: false, isWorking: false, idleMs: 700_000 })).toBe('asleep')
  expect(new Set(['cat', 'dog', 'owl'].flatMap(p => ['alarm', 'happy', 'asleep'].map(m => petFace(p, m).length))).size).toBe(1)
})

test('sounds need no player on a Mac, and the file is never part of the command on Windows', () => {
  expect(playersFor('macos', '/a.wav')).toEqual([])
  expect(playersFor('windows', "C:\\o'k\\a.wav")[0].join(' ')).not.toContain('a.wav')
  expect(playersFor('linux', '/a.wav').map(x => x[0])).toEqual(['paplay', 'aplay'])
})

test('settings saved before these chips keep the band as it was', () => {
  expect(normalizePrefs({ off: ['git'] }).off).toEqual(['git', 'weather', 'pet'])
  expect(normalizePrefs({ off: ['git'], preset: 'minimal' }).off).toContain('tasks')
  expect(normalizePrefs({ ...DEFAULT_PREFS, off: ['git'] }).off).toEqual(['git'])
  expect(normalizePrefs({ foldKey: 'FF', soundAfter: 'x', petName: ' a\n b ', autoModels: ['opus', 'x'] })).toMatchObject({ foldKey: 'f', soundAfter: 30, petName: 'a b', autoModels: ['opus'] })
})

test('a shared setup never carries the town or the automatic model', () => {
  const text = setupText({ ...DEFAULT_PREFS, weatherPlace: 'Haifa', autoModel: true, petKind: 'owl' })
  expect(text).not.toContain('Haifa')
  expect(readSetup(text, DEFAULT_PREFS)).toMatchObject({ petKind: 'owl', autoModel: false })
  expect(readSetup('cockpit-setup {"autoModel":true}', DEFAULT_PREFS).autoModel).toBe(false)
})
