// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { MAX_RULES, addRules, rulesOf } from '../hooks/rules'

const RULES = [
  "Don't touch config.json.",
  'please do not edit the tests, just fix the bug',
  'never commit to main',
  'leave the header as is and update the footer',
  'Refactor this without changing the public API',
  'only edit src/app.ts',
  "I don't want you to install packages",
  'you should not touch prod',
  "don't get rid of the footer",
  'אל תיגע בקובץ config.json',
  'תקן את הבאג בלי לשנות את הטסטים',
  'תשאיר את הכותרת כמו שהיא',
]
const NOT_RULES = [
  "I don't know why it fails",
  "Don't worry about style",
  "it doesn't work and I don't understand",
  "why don't you use zod?",
  "you don't need to add tests",
  "don't forget to run tests",
  'I never got an email',
  "users can't delete posts, fix it",
  "make sure buttons don't overlap",
  'The config should not change on reload',
  'אל תדאג, זה בסדר',
  'זה לא עובד',
]

test('finds what the person said not to do, and nothing else', () => {
  for (const s of RULES) expect([s, rulesOf(s).length]).toEqual([s, 1])
  for (const s of NOT_RULES) expect([s, rulesOf(s).length]).toEqual([s, 0])
})

test('keeps only the sentence with the rule, and skips code and quotes', () => {
  expect(rulesOf("Fix the login form. Don't touch config.json.")).toEqual(["Don't touch config.json."])
  expect(rulesOf("- Don't push yet\n- run tests")).toEqual(["Don't push yet"])
  expect(rulesOf("Explain this:\n```\nnever delete this line\n```\n> do not reply to this mail")).toEqual([])
})

test('a rule said twice is kept once, as the newest', () => {
  expect(addRules(["Don't push.", 'never use any'], ["don't push"])).toEqual(['never use any', "don't push"])
  expect(addRules(Array.from({ length: 20 }, (_, i) => `never use lib${i}`), []).length).toBe(MAX_RULES)
})
