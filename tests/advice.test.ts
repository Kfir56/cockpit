// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { adviceFor } from '../hooks/advice'

const ask = (x: string) => {
  const a = adviceFor(x)
  return `${a?.tip ?? '-'} | ${a?.add ?? '-'}`
}
const run = (cases: [string, RegExp][]) => cases.filter(([x, want]) => !want.test(ask(x))).map(([x]) => `${x} => ${ask(x)}`)

test('tips follow the kind of task', () => {
  expect(
    run([
      ['fix it', /^Say what is wrong.*\| -$/],
      ['fix the login bug', /^Say when it happens.*\| Write a failing test/],
      ['login fails after the session times out', /^- \| Write a failing test/],
      ['it still does not work', /^Say what you tried.*\| -$/],
      ['add a calendar widget', /^Name a similar file.*\| Run the tests after/],
      ['build a calendar widget like the one in HotDogWidget.php', /^- \| Run the tests after/],
      ['make the homepage look better', /^Paste a screenshot.*\| -$/],
      ['add tests for the notification service', /^Say which behavior.*\| Follow the existing tests/],
      ['refactor the auth module', /^- \| Keep the behavior the same/],
      ['review my changes', /^- \| Report only what affects correctness/],
      ['build me a full app like Airbnb', /^- \| Interview me/],
      ['build a landing page for my course', /^- \| Interview me/],
      ['תבנה לי אתר לעסק של אמא שלי עם גלריה וטופס יצירת קשר', /^- \| תראיין אותי/],
      ['the export button downloads an empty file', /^Say when it happens.*\| Write a failing test/],
      ['make it faster', /^Say what is slow/],
      ['the app feels slow', /^Say what is slow.*\| Measure it before/],
      ['תשפר את הביצועים של החיפוש', /^כדאי לכתוב מה איטי.*\| תמדוד/],
      ['nothing happens when I press save', /^- \| Write a failing test/],
      ['the image upload returns a 413', /\| Write a failing test/],
      ['הכפתור לא מגיב כשאני לוחץ עליו', /^- \| תכתוב בדיקה/],
      ['fix the failing tests', /^- \| Run the tests after/],
      ['migrate the project from javascript to typescript', /^- \| Go in small steps/],
      ['research the best vector databases and compare them', /^- \| Give a source/],
      ['look over my PR and tell me if anything is wrong', /^- \| Report only/],
      ['make it better', /^Say what is wrong/],
      ['improve the code', /^Say what is wrong/],
      ['I want a website for my dog walking business', /^- \| Interview me/],
      ['we have no tests for the api, add some', /^Say which behavior/],
      ['fix the header and be thorough', /^The thinking level/],
      ['תתקן את הבאג בהתחברות', /^כדאי לכתוב מתי.*\| תכתוב בדיקה/],
      ['תוסיף כפתור הדפסה', /^כדאי לציין קובץ.*\| תריץ/],
    ]),
  ).toEqual([])
})

test('no tip where a prompt is already clear', () => {
  expect(
    run(
      [
        'create a pr', 'commit and push this', "ok now let's commit that", 'Yes, commit this and push', 'update the README',
        'what would you improve in this file?', 'why is the sky blue?', 'yes, continue with that', 'כמה זה 15 אחוז מ-230?',
        'change the button color to blue', 'translate this to French', 'write an email to my landlord', 'run the tests',
        'review my changes, skip style', 'review the current spec', 'clean up the files you created', 'it works now, the bugs you found are gone',
        'fix all the lint errors', 'handle errors in the upload', 'convert this python script to typescript', 'make the footer dark', 'optimize the query in src/db.ts, measure it before and after',
        'look into the session history', 'I want to learn more about how this works', 'slow down the gallery', 'add ktor-server-test-host as a dependency in build.gradle, then run the tests', 'refactor utils.js and keep the same behavior', 'добавь тёмную тему',
        'users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it',
        "follow the pattern in HotDogWidget.php and build a calendar widget that lets you pick a month. no new libraries, run the tests after",
      ].map(x => [x, /^- \| -$/]),
    ),
  ).toEqual([])
})
