// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { CHIPS, DEFAULT_PREFS, normalizePrefs } from '../hooks/prefs'
import { fullOrder, moveChip, readSetup, setupText } from '../hooks/setup'
import { figureColor } from '../hooks/theme'

test('a chip moves past the next one that is on, and no chip is lost', () => {
  expect(fullOrder(['cost']).slice(0, 2)).toEqual(['cost', 'context'])
  expect([...fullOrder([])].sort()).toEqual([...CHIPS].sort())
  // Limits is off, so Cache moves past Context in one step.
  const order = moveChip([], ['limits'], 'cache', -1)
  expect(order.filter(c => c !== 'limits').slice(0, 2)).toEqual(['cache', 'context'])
  expect(order).toHaveLength(CHIPS.length)
  expect(moveChip([], [], 'context', -1)).toEqual(fullOrder([]))
})

test('a setup survives the trip, and leaves pins and risk warnings alone', () => {
  const mine = { ...DEFAULT_PREFS, theme: 'teal', order: ['cost', 'context'], warnAt: 70, pinned: ['mine'], riskOff: [] }
  const text = setupText(mine)
  expect(text).not.toContain('mine')
  const theirs = { ...DEFAULT_PREFS, pinned: ['theirs'], riskAsk: true }
  const got = readSetup(`  here: ${text}\n`, theirs)
  expect([got.theme, got.order, got.warnAt, got.pinned, got.riskAsk]).toEqual(['teal', ['cost', 'context'], 70, ['theirs'], true])
  // Even one written by hand cannot reach them.
  const forged = readSetup('cockpit-setup {"pinned":["evil"],"riskOff":["force push"],"theme":"nonsense"}', theirs)
  expect([forged.pinned, forged.riskOff, forged.theme]).toEqual([['theirs'], DEFAULT_PREFS.riskOff, 'default'])
  for (const x of ['', 'hello', 'cockpit-setup', 'cockpit-setup {broken}', 'cockpit-setup []']) expect(readSetup(x, theirs)).toBe(undefined)
})

test('a style is kept, shared with a setup, and an unknown one reads as Classic', () => {
  expect(normalizePrefs({ style: 'flight' }).style).toBe('flight')
  expect(normalizePrefs({ style: 'nonsense' }).style).toBe('classic')
  expect(readSetup(setupText({ ...DEFAULT_PREFS, style: 'rows' }), DEFAULT_PREFS).style).toBe('rows')
})

test('figures turn orange and red at the levels picked', () => {
  const at = { warnAt: 70, badAt: 95 }
  // Saved the wrong way round, orange still starts below red.
  expect(normalizePrefs({ warnAt: 90, badAt: 50 })).toMatchObject({ warnAt: 49, badAt: 50 })
  expect([65, 75, 96].map(v => figureColor('default', v, 'desktop', at))).toEqual([undefined, 'warning', 'error'])
})
