// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { improveRequest } from '../hooks/improve'
import { pickModel } from '../hooks/fit'
import { CONNECTOR_INFO, askedSkills, suggest } from '../hooks/suggest'
import { popularFor } from '../hooks/popular'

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
  expect(names('add up the total price of these items')).toEqual(['invoice-tool'])
  expect(names('fix the formulas and columns in this csv spreadsheet, rows are malformed')).toEqual(['xlsx'])
  expect(names('open the budget xlsx please')).toEqual(['xlsx'])
})

// Skills people often have, with descriptions as short as they get, so the match is on what was asked.
const COMMON = [
  'superpowers:systematic-debugging', 'superpowers:test-driven-development', 'superpowers:writing-plans', 'superpowers:brainstorming',
  'superpowers:receiving-code-review', 'superpowers:using-git-worktrees', 'engineering:code-review', 'engineering:documentation',
  'engineering:incident-response', 'engineering:system-design', 'engineering:tech-debt', 'design:accessibility-review', 'design:ux-copy',
  'design:user-research', 'data:write-query', 'data:create-viz', 'data:build-dashboard', 'marketing:seo-audit', 'marketing:email-sequence',
  'marketing:content-creation', 'finance:close-management', 'pdf', 'pptx', 'xlsx', 'docx', 'productivity:update',
].map(name => ({ name, description: '' }))

test('a skill is suggested for what the prompt asks, in English and Hebrew', () => {
  const cases: [string, string][] = [
    ['users say the checkout is stuck on loading', 'systematic-debugging'],
    ['the image upload returns a 413', 'systematic-debugging'],
    ['page goes blank after login', 'systematic-debugging'],
    ['write some tests for this file', 'test-driven-development'],
    ['look over my PR and tell me if anything is wrong', 'code-review'],
    ['is this code safe to merge', 'code-review'],
    ['write a runbook for restarting the workers', 'documentation'],
    ['break this feature into small tasks before we start', 'writing-plans'],
    ['I got an idea for a game, help me shape it', 'brainstorming'],
    ['the api is down and customers are complaining', 'incident-response'],
    ['should we use kafka or sqs for the queue', 'system-design'],
    ['our code has a lot of duplicated logic', 'tech-debt'],
    ['can blind people use this form', 'accessibility-review'],
    ['what should the empty state say', 'ux-copy'],
    ['sql to count active users per month', 'write-query'],
    ['visualize the signups per week', 'create-viz'],
    ['build me a kpi dashboard', 'build-dashboard'],
    ['why is our site not showing up on google', 'seo-audit'],
    ['write a linkedin post about the launch', 'content-creation'],
    ['make slides for the investor meeting', 'pptx'],
    ['clean up this messy excel file', 'xlsx'],
    ['split this pdf into chapters', 'pdf'],
    ['יש באג בעמוד התשלום', 'systematic-debugging'],
    ['הכפתור לא מגיב כשאני לוחץ עליו', 'systematic-debugging'],
    ['תוסיף בדיקות לפונקציה הזאת', 'test-driven-development'],
    ['תסתכל על הקוד ותגיד לי אם יש בעיות', 'code-review'],
    ['תעשה מצגת למנהלים', 'pptx'],
    ['תסדר את קובץ האקסל', 'xlsx'],
  ]
  const top = (draft: string) => suggest(draft, COMMON, [])[0]?.name.split(':').pop()
  expect(cases.filter(([x, want]) => top(x) !== want).map(([x]) => `${x} => ${top(x)}`)).toEqual([])
})

test('small everyday asks get no skill', () => {
  const quiet = [
    'add error handling to the upload function', 'show an error message when the password is too short', 'add a test id to the button',
    'move the down arrow to the right side', 'set the timeout to 30 seconds', 'update the version number in package.json',
    'add an email field to the signup form', 'close the modal when I press escape', 'add a copy button next to the code',
    'save the choice of the user in local storage', 'add a link to the docs in the menu', 'add a chart icon next to the title',
    'watch the two runs and retry if one fails', 'run it and look for any errors', 'open https://example.com/issues/12/debug-dashboard-report',
    'why is the path missing from the readme', 'read /srv/app/docs/plans/user-research/notes.md first', 'bump the request timeout',
    'make the font bigger', 'translate the app to Spanish', 'תעשה את הכותרת יותר גדולה', 'תוסיף שדה של טלפון לטופס',
  ]
  expect(quiet.map(x => [x, suggest(x, COMMON, []).map(h => h.name).join(' ')]).filter(([, got]) => got).map(x => x.join(' => '))).toEqual([])
})

test('connectors follow what is asked, not everyday words', () => {
  const all = Object.keys(CONNECTOR_INFO)
  const first = (x: string) => suggest(x, [], all)[0]?.name
  const cases: [string, string | undefined][] = [
    ['create a table for orders in supabase', 'Supabase'], ['deploy this to production', 'Vercel'],
    ['scrape the prices from this website', 'Firecrawl'], ['what meetings do I have tomorrow', 'Google Calendar'],
    ['who calls the parseDate function', 'Graphify'], ['publish this as a page I can share', 'Artifacts'],
    ['open localhost and take a screenshot', 'Browser'], ['open notepad on my computer', 'Computer use'],
    ['remind me every morning to check the logs', 'Scheduled tasks'], ['create a jira ticket for this bug', 'Atlassian'],
    ['draw a flowchart of the login process', 'Visualize'], ['תזכיר לי כל בוקר לבדוק את הלוגים', 'Scheduled tasks'],
    ['מה יש לי ביומן מחר', 'Google Calendar'],
    ...['add a print button to the invoice page', 'add a price column to the table', 'add a search box to the header',
      'increase the timeout of the api call', 'translate the app to Spanish', 'change the word submit to send',
      'add a calendar widget to the sidebar', 'add a link to the docs in the menu'].map(x => [x, undefined] as [string, undefined]),
  ]
  expect(cases.filter(([x, want]) => first(x) !== want).map(([x]) => `${x} => ${first(x)}`)).toEqual([])
})

test('between skills that fit alike, the widely used one comes first, used or not', () => {
  const skills = [
    { name: 'engineering:debug', description: '', plugin: 'engineering' },
    { name: 'superpowers:systematic-debugging', description: '', plugin: 'superpowers' },
    { name: 'pdf', description: '' },
  ]
  const names = (draft: string) => suggest(draft, skills, []).map(x => x.name)
  expect(names('the checkout is stuck on loading')[0]).toBe('superpowers:systematic-debugging')
  // Popular never beats the fit.
  expect(names('split this pdf into chapters')).toEqual(['pdf'])
})

test('a popular plugin is offered only when nothing at hand fits', () => {
  const offer = (draft: string, skills: string[] = [], have: string[] = []) => popularFor(askedSkills(draft), skills, have)?.name
  expect(offer('design a landing page for my bakery')).toBe('frontend-design')
  expect(offer('תבנה לי דף נחיתה לעסק')).toBe('frontend-design')
  expect(offer('add unit tests for the date parser')).toBe('superpowers')
  expect(offer('write e2e tests for the checkout')).toBe('playwright')
  expect(offer('design a landing page for my bakery', ['frontend-design:frontend-design'])).toBe(undefined)
  expect(offer('design a landing page for my bakery', [], ['frontend-design'])).toBe(undefined)
  expect(offer('add unit tests for the date parser', ['engineering:testing-strategy'])).toBe(undefined)
  expect(offer('import this figma file', [], ['Figma'])).toBe(undefined)
  for (const x of ['the login is broken', 'review my changes', 'make the font bigger', 'commit and push this']) expect(offer(x)).toBe(undefined)
})
