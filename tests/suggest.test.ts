// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { pickModel } from '../hooks/suggest'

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
  expect(model('fix the typo in the header')).toBe('sonnet')
  expect(pickModel('refactor the whole auth module and find the root cause of the race condition')).toEqual({ model: 'opus', effort: 'xhigh', why: 'long, hard job' })
  expect(pickModel('hi')).toBe(undefined)
})
