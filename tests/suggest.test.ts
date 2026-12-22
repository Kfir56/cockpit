// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { improveRequest } from '../hooks/improve'
import { pickModel } from '../hooks/fit'
import { suggest } from '../hooks/suggest'

const HARD_TASK = 'Find the root cause of the race condition in the payment queue, then redesign it so it stays correct with several workers.'

test('the model hint judges the whole prompt, not its opening', () => {
  const model = (x: string) => pickModel(x)?.model
  for (const open of ['', 'Easy idea. ', 'What do you think about a quick one? ', 'can you do something simple: ', 'רעיון קל. ']) expect(model(open + HARD_TASK)).toBe('opus')
  expect(model(`${HARD_TASK} What is a good name for it?`)).toBe('opus')
  expect(model('Small thing. Add a login page, connect it to the database, write tests and deploy it')).toBe('opus')
  expect(model('what is the capital of France?')).toBe('haiku')
  expect(model('explain what a closure is')).toBe('haiku')
  expect(model('מה ההבדל בין שני הדברים האלה')).toBe('haiku')
  expect(model('What is this? Add a dark mode switch to the header')).toBe('sonnet')
  const fit = (x: string) => `${pickModel(x)?.model} ${pickModel(x)?.effort}`
  expect(fit('fix the typo in the header')).toBe('sonnet low')
  expect(fit('add a dark mode switch to the header')).toBe('sonnet medium')
  expect(fit('the login button is broken on the settings screen')).toBe('sonnet high')
  expect(fit('build a landing page, connect the form, write tests and deploy it')).toBe('opus medium')
  expect(pickModel('refactor the whole auth module and find the root cause of the race condition')).toEqual({ model: 'opus', effort: 'xhigh', why: 'long, hard job' })
  expect(pickModel('hi')).toBe(undefined)
})

test('Improve asks for a rewrite that fits the model and thinking level', () => {
  const r = improveRequest('fix login in src/auth.ts', 'Opus 5.6', 'xhigh')
  expect(r.system.includes('Opus: best on complex')).toBe(true)
  expect(r.system.includes('Extra high:')).toBe(true)
  expect(r.prompt.includes('fix login in src/auth.ts')).toBe(true)
  expect(improveRequest('x', 'Haiku 5.5', null).system.includes('Medium:')).toBe(true)
})

test('an everyday verb in a skill name is not enough to suggest it', () => {
  const skills = [
    { name: 'superpowers:writing-plans', description: 'Use when you have a spec for a multi-step task' },
    { name: 'marketing:brand-review', description: 'Review content against your brand voice' },
    { name: 'code-review', description: 'Review the current diff for correctness bugs' },
    { name: 'debug', description: 'Reproduce, isolate and fix a bug' },
  ]
  const names = (draft: string) => suggest(draft, skills, []).map(x => x.name)
  expect(names('write a function that adds two numbers')).toEqual([])
  expect(names('review the login page please')).toEqual([])
  expect(names('review the code in this branch')).toEqual(['code-review'])
  expect(names('review our brand voice on the site')).toEqual(['marketing:brand-review'])
  expect(names('debug the login screen')).toEqual(['debug'])
})

test('a skill with a long description needs more than two shared words', () => {
  const skills = [
    { name: 'xlsx', description: 'Use this skill any time a spreadsheet file is the primary input or output: open, read, edit or fix an existing .xlsx or .csv file, adding columns, computing formulas, formatting, charting, cleaning messy data, create a new spreadsheet from scratch, convert between tabular formats, restructuring malformed rows, misplaced headers and junk, reference by name or path, casually, deliverable, total, price, items' },
    { name: 'invoice-tool', description: 'Total the price of items' },
  ]
  const names = (draft: string) => suggest(draft, skills, []).map(x => x.name)
  expect(names('the cart shows a wrong total when two items have a discount')).toEqual(['invoice-tool'])
  expect(names('fix the formulas and columns in this csv spreadsheet, rows are malformed')).toEqual(['xlsx'])
  expect(names('open the budget xlsx please')).toEqual(['xlsx'])
})
