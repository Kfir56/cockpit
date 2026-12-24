// @ts-nocheck -- stubs answer only the fields the mod reads; the module itself is fully type-checked.
import { expect, mock, test } from 'claude-code/testing'
import { PRESETS, V060_DEFAULTS, applyPreset } from '../hooks/presets'
import { CHIPS, CHIP_HELP, CHIP_ORDER, DEFAULT_PREFS, normalizePrefs } from '../hooks/prefs'
import { THEMES, THEME_NAMES, color } from '../hooks/theme'
import { STYLE_HELP, STYLE_NAMES } from '../hooks/styles'
import { COCKPIT_VERSION, claudeUrl, updateSteps } from '../hooks/updates'

const BAND = {
  plugin: 'cockpit',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 6,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 6 },
    view: {},
  },
} as const

const USAGE = {
  startedAt: Date.now() - 42 * 60000,
  context: { percent: 31, tokens: 62000, window: 200000 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 40, resetsAt: new Date(Date.now() + 3600000).toISOString() },
    { kind: 'seven_day', percentUsed: 12 },
  ],
  cost: { usd: 1.5 },
}

// Every engine call the mod makes, answered as the engine would.
function stubEngine(on: Parameters<Parameters<typeof test>[1]>[1], seed: { store?: Record<string, unknown>; commands?: unknown[]; model?: string; ran?: string[]; run?: (e: { argv: string[] }) => unknown; claude?: string; latest?: { claude?: string; cockpit?: string }; fetched?: string[]; toasts?: string[]; gets?: string[]; sets?: unknown[]; ownClock?: boolean; refuse?: boolean; surfaces?: string[]; permMode?: () => string; agents?: unknown[]; toolCall?: () => unknown; live?: Record<string, unknown>; context?: unknown; tools?: unknown[]; onSet?: (key: string, store: Record<string, unknown>) => void } = {}) {
  // The welcome card is off by default so unrelated tests stay unchanged; a test turns it on with `welcomed: undefined`.
  const store: Record<string, unknown> = seed.live ?? { welcomed: true, ...seed.store }
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: seed.context ? { ...USAGE, context: seed.context } : USAGE }))
  on('session.surfaces', () => ({ value: seed.surfaces ?? ['desktop'] }))
  on('session.model', () => ({ value: seed.model ?? 'claude-opus-5-5' }))
  on('session.version', () => ({ value: { version: seed.claude ?? '2.1.353', base: seed.claude ?? '2.1.353' } }))
  on('http.fetch', (_, e) => {
    seed.fetched?.push(e.url)
    const v = seed.latest?.[e.url.includes('npmjs') ? 'claude' : 'cockpit']
    return { value: v ? { status: 200, ok: true, text: JSON.stringify({ version: v }), headers: {} } : { status: 404, ok: false, text: '', headers: {} } }
  })
  on('process.run', (_, e) =>
    seed.run?.(e) ??
    (e.argv[0] === 'node'
      ? { value: { exitCode: 0, stdout: 'ponytail=full\n', stderr: '' } }
      : e.argv.includes('--numstat')
      ? { value: { exitCode: 0, stdout: '7\t2\tsrc/app.ts\n', stderr: '' } }
      : e.argv.includes('rev-parse')
      ? { value: { exitCode: 0, stdout: 'main\n', stderr: '' } }
      : { value: { exitCode: 0, stdout: ' 2 files changed, 12 insertions(+), 3 deletions(-)\n', stderr: '' } }),
  )
  on('session.info', () => ({ value: { transcriptPath: '/t', configRoot: '/cfg' } }))
  on('fs.read', (_, e) =>
    /[\\/]cfg[\\/]\.ponytail-active$/.test(e.path) ? { value: 'full\n' } : { deny: 'missing' },
  )
  on('session.measure', () => ({ changed: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('tool.list', () => ({
    value: seed.tools ?? [
      { name: 'Bash', description: '', mcp: false },
      { name: 'mcp__abcdef01-2345-6789-abcd-ef0123456789__firecrawl_search', description: '', mcp: true },
      { name: 'mcp__claude-artifacts__guide', description: '', mcp: true },
      { name: 'mcp__ccd_session__mark_chapter', description: '', mcp: true },
    ],
  }))
  on('command.list', () => ({
    value: seed.commands ?? [
      { name: 'help', description: '', source: 'builtin' },
      { name: 'frontend-design', description: '', source: 'plugin', plugin: 'frontend-design' },
    ],
  }))
  on('settings.read', () => ({ value: seed.permMode ? { permissions: { defaultMode: seed.permMode() }, 'ponytail@ponytail': true } : { 'ponytail@ponytail': true, 'hyperframes@hyperframes': false } }))
  // A version per value, as the engine keeps: it moves with every write, also one made behind the mod's back by `onSet`.
  const versions: Record<string, { json: string | undefined; version: number }> = {}
  const versionOf = (key: string) => {
    const json = JSON.stringify(store[key])
    const was = versions[key] ?? { json: undefined, version: 0 }
    if (was.json !== json) versions[key] = { json, version: was.version + 1 }
    return versions[key]?.version ?? 0
  }
  on('store.get', (_, e) => {
    seed.gets?.push(e.key)
    return e.isVersioned ? { value: store[e.key], version: versionOf(e.key) } : { value: store[e.key] }
  })
  on('store.set', (_, e) => {
    if (e.key === 'prefs') seed.sets?.push(e.value)
    seed.onSet?.(e.key, store)
    const isSet = e.ifVersion == null || e.ifVersion === versionOf(e.key)
    if (isSet) store[e.key] = e.value
    return { value: e.ifVersion == null ? undefined : { isSet, version: versionOf(e.key) } }
  })
  on('command.register', () => ({ value: { command: 'band' } }))
  on('ui.toast', (_, e) => (seed.toasts?.push(e.text), { value: undefined }))
  if (!seed.ownClock) {
    on('clock.every', () => ({ value: undefined }))
    on('clock.after', () => ({ value: undefined }))
  }
  on('tool.call', () => seed.toolCall?.() ?? { result: {} })
  on('agent.list', () => ({ value: seed.agents ?? [] }))
  on('command.run', (_, e) => {
    if (seed.refuse) throw new Error('no access')
    return (seed.ran?.push(`/${e.command} ${e.args}`), { text: seed.ran ? `${e.command} set` : '' })
  })
}

test('the band shows meters, model, git and counts on every surface', async ($, on) => {
  stubEngine(on, { store: { days: {} } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Edit', file_path: '/a/b.ts', old_string: 'x', new_string: 'y' })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
    expect((await ui.find({ type: 'Text', text: '31%' }))?.text).toBe('31%')
    expect((await ui.find({ type: 'Button', key: 'model' }))?.props.label).toBe('Opus 5.5')
    expect((await ui.find({ type: 'Text', text: 'main' }))?.text).toBe('main')
    expect((await ui.find({ type: 'Button', key: 'mode-ponytail' }))?.props.label).toBe('● ponytail')
    expect(await ui.find({ type: 'Text', text: 'caveman' })).toBe(undefined)
    expect((await ui.find({ type: 'Text', text: '+12' }))?.text).toBe('+12')
    expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
    await ui.unmount()
  }
})

test('/band hide removes the band and /band brings it back', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const hidden = await $.command.run({ command: 'band', args: 'hide' })
  expect(hidden.text).toContain('hidden')
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: 'Context' })).toBe(undefined)
  await ui.unmount()

  await $.command.run({ command: 'band', args: '' })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  await ui.unmount()
})

test('/band show says why the band is still not on screen', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const show = async (args = 'show') => (await $.command.run({ command: 'band', args })).text
  expect(await show()).toContain('has not drawn it')

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, isCollapsed: true } })
  expect(await show()).toContain('Ctrl+X')
  expect(await show('')).toContain('Ctrl+X') // a bare /band does not hide a band that is already out of sight
  await ui.unmount()

  ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, hasSurvey: true } })
  expect(await show()).toContain('survey')
  await ui.unmount()

  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await show()).toBe('Band shown.')
  expect(await show('')).toContain('hidden')
  await ui.unmount()
})

test('/band show says so when the session has no screen', async ($, on) => {
  stubEngine(on, { surfaces: [] })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run({ command: 'band', args: 'show' })).text).toContain('no screen')
})

test('/band off git hides only that chip', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'band', args: 'off git' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: 'main' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  await ui.unmount()
})

test('a narrow band puts what does not fit on a second row', async ($, on) => {
  stubEngine(on, { store: { days: {} } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: 50 } })
  expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
  expect((await ui.find({ type: 'Text', text: 'main' }))?.text).toBe('main')
  await ui.unmount()
})

test('with one row, chips that do not fit hide behind +N', async ($, on) => {
  stubEngine(on, { store: { prefs: { rows: 1 } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: 50 } })
  expect((await ui.find({ type: 'Text', text: '5h' }))?.text).toBe('5h')
  expect(await ui.find({ type: 'Text', text: 'main' })).toBe(undefined)
  expect((await ui.find({ type: 'Button', key: 'more' }))?.props.label).toMatch(/^\+\d+ more/)
  await ui.press({ key: 'more' })
  expect((await ui.find({ type: 'Text', text: 'main' }))?.text).toBe('main')
  expect((await ui.find({ type: 'Button', key: 'more' }))?.props.label).toBe('less ▴')
  expect(await ui.find({ type: 'Text', text: 'Details' })).toBe(undefined)
  await ui.unmount()
})

test('the model chip shows effort, and the suggestion switches the session itself', async ($, on) => {
  const ran: string[] = []
  stubEngine(on, { model: 'claude-sonnet-5-5', ran })
  on('config.list', () => ({ value: [{ key: 'effortLevel', label: 'Effort', kind: 'choice', value: 'medium', provider: {}, isLocked: false }] }))
  on('prompt.edit', () => ({ text: 'refactor the whole auth module and find the root cause of the race condition', cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'model' }))?.props.label).toBe('Sonnet 5.5 · medium')
  expect(await label(ui, 'model-use')).toBe('Switch to Opus · xhigh')
  await ui.press({ key: 'model-use' })
  expect(ran).toEqual(['/model opus', '/effort xhigh'])

  await ui.press({ key: 'model' })
  await ui.press({ key: 'pick-effort-low' })
  expect(ran.at(-1)).toBe('/effort low')
  await ui.unmount()
})

const PANE = { title: 'x', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }
const pane = ($, id: string, surface = 'desktop') => $.ui.mount({ plugin: 'cockpit', component: 'Pane', requestId: id, surface, props: PANE })

test('the details card lists connectors, plugins and skills', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  expect((await ui.find({ type: 'Button', key: 'conn-Firecrawl' }))?.props.label).toBe('Firecrawl')
  expect((await ui.find({ type: 'Text', text: 'Plugins' }))?.text).toBe('Plugins')
  expect((await ui.find({ type: 'Button', key: 'browse' }))?.props.label).toMatch(/Browse/)
  await ui.unmount()
})

test('tool tally hides app plumbing and skills count from the Skill tool', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: [] })
  await $.tool.call({ tool: 'mcp__abcdef01-2345-6789-abcd-ef0123456789__firecrawl_search', query: 'x' })
  await $.tool.call({ tool: 'Skill', skill: 'frontend-design:frontend-design' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  expect(await ui.find({ type: 'Text', text: /update_plan/ })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /mostly firecrawl_search/ }))?.text).toMatch(/mostly firecrawl_search/)
  expect((await ui.find({ type: 'Button', key: 'used-frontend-design' }))?.props.label).toBe('/frontend-design')
  await ui.unmount()
})

test('clicking a connector starts a prompt with it', async ($, on) => {
  stubEngine(on)
  const filled: string[] = []
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  await ui.press({ key: 'conn-Firecrawl' })
  expect(filled).toEqual(['Use Firecrawl to '])
  await ui.unmount()
})

test('the skills pane lists skills by plugin and fills the prompt on click', async ($, on) => {
  stubEngine(on)
  const filled: string[] = []
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-skills')
  await p.press({ key: 'pick-frontend-design' })
  expect(filled).toEqual(['/frontend-design '])
  expect((await p.find({ type: 'Button', key: 'pin-frontend-design' }))?.props.label).toBe('Pin')
  await p.unmount()
})

test('typing a prompt suggests fitting skills and connectors, and a click uses one', async ($, on) => {
  stubEngine(on)
  const filled: string[] = []
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  on('prompt.edit', () => ({ text: 'deploy the frontend design to vercel production', cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'hint-frontend-design' })
  expect(filled).toEqual(['/frontend-design deploy the frontend design to vercel production'])
  await ui.unmount()
})

test('a connector that connects after the start is suggested, one waiting for a sign-in is not', async ($, on) => {
  const tools = [{ name: 'mcp__claude_ai_Atlassian__authenticate', description: '', mcp: true }]
  stubEngine(on, { tools, ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  on('prompt.edit', () => ({ text: 'move my meeting with the jira team to tomorrow', cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  await clock.advance(400)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'hint-Google Calendar' })).toBe(undefined)
  tools.push({ name: 'mcp__claude_ai_Google_Calendar__list_events', description: '', mcp: true })
  await clock.advance(5000)
  expect(await ui.find({ type: 'Button', key: 'hint-Google Calendar' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'hint-Atlassian' })).toBe(undefined)
  await ui.unmount()
})

test('a popular plugin installs after a second click, and ✕ stops offering one', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true }
  const ran: string[] = []
  const toasts: string[] = []
  let draft = 'write a prd and make a plan for the export feature'
  stubEngine(on, {
    live, toasts,
    run: e => (e.argv.join(' ').startsWith('claude plugin') ? (ran.push(e.argv.join(' ')), { value: { exitCode: 0, stdout: '', stderr: '' } }) : undefined),
  })
  on('prompt.edit', () => ({ text: draft, cursor: 0 }))
  const type = () => $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await type()
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^1\.2M installs/ })).toBeDefined()
  await ui.press({ key: 'popular-install' })
  expect(ran).toEqual([])
  expect(await label(ui, 'popular-install')).toMatch(/^Sure\?/)
  await ui.press({ key: 'popular-install' })
  expect(ran).toEqual(['claude plugin install superpowers@claude-plugins-official --scope user'])
  expect(toasts.at(-1)).toMatch(/superpowers is installed/)
  draft = 'write browser tests for the checkout page'
  await type()
  await ui.press({ key: 'popular-no' })
  expect(live.popularNo).toHaveLength(1)
  expect(await ui.find({ type: 'Button', key: 'popular-no' })).toBe(undefined)
  await ui.unmount()
})

test('typing help shows one line, and +N more opens the rest', async ($, on) => {
  stubEngine(on)
  on('prompt.edit', () => ({ text: 'fix the bug in the frontend design of the checkout', cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'hint-frontend-design' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'improve' })).toBeDefined()
  expect(await ui.find({ type: 'Box', key: 'hint-tip' })).toBe(undefined)
  expect(await label(ui, 'hints-more')).toMatch(/^\+\d more/)
  await ui.press({ key: 'hints-more' })
  expect(await ui.find({ type: 'Box', key: 'hint-tip' })).toBeDefined()
  expect(await label(ui, 'hints-more')).toBe('less ▴')
  await ui.unmount()
})

test('what a session costs is counted under its model and folder, and Insights shows it', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true }
  stubEngine(on, { live, model: 'claude-opus-5-5' })
  on('session.cwd', () => ({ value: 'C:\\\\work\\\\shop' }))
  const copied: string[] = []
  on('ui.copy', (_, e) => (copied.push(e.text), { value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const spend = Object.values(live.spend as Record<string, unknown>)
  expect(spend).toEqual([{ models: { 'Opus 5.5': 1.5 }, projects: { shop: 1.5 }, who: { chat: 1.5, agents: 0 } }])
  const p = await pane($, 'usage-insights')
  expect((await p.find({ type: 'Text', text: /^Last 7 days/ }))?.text).toMatch(/^Last 7 days: \$1\.50/)
  expect(await p.find({ type: 'Text', text: 'shop' })).toBeDefined()
  await p.press({ key: 'in-copy' })
  expect(copied[0]).toContain('- Opus 5.5: 100% · $1.50')
  await p.unmount()
})

test('a reopened chat measures its context against the size last seen, as an estimate', async ($, on) => {
  // Its limits are fresh at once, which is no sign of a reply.
  const live: Record<string, unknown> = { welcomed: true, lastWindows: { 'Opus 5.5': 400000 } }
  stubEngine(on, { live, context: { percent: 9, tokens: 90000, window: 1000000, breakdown: { model: 'Opus 5.5', rawMaxTokens: 1000000, totalTokens: 90000 } } })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^~?\d+%$/ }))?.text).toBe('~23%')
  // The full window is not kept as the size to measure against.
  expect(live.lastWindows).toEqual({ 'Opus 5.5': 400000 })
  // A reply makes the reading real, and corrects a size saved wrongly before.
  await $.turn.start({ text: 'go', turnId: 't1' })
  await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  expect((await ui.find({ type: 'Text', text: /^~?\d+%$/ }))?.text).toBe('9%')
  expect(live.lastWindows).toEqual({ 'Opus 5.5': 1000000 })
  await ui.unmount()
})

test('chips follow the order picked in Settings, and the built-in order comes back', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true, days: {}, prefs: { off: CHIPS.filter(c => !['context', 'cost', 'model'].includes(c)) } }
  stubEngine(on, { live })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-order' })
  expect(await p.find({ type: 'Button', key: 'up-context' })).toBe(undefined)
  await p.press({ key: 'up-cost' })
  await p.press({ key: 'up-cost' })
  const wide = { ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: 160 } }
  const ui = await $.ui.mount(wide)
  const words = async () => (await ui.findAll({ type: 'Text', text: /^(Context|Cost|Opus 5\.5)$/ })).map(x => x.text)
  expect(await words()).toEqual(['Cost', 'Context', 'Opus 5.5'])
  await p.press({ key: 'order-reset' })
  expect(await words()).toEqual(['Context', 'Opus 5.5', 'Cost'])
  expect((live.prefs as { order: string[] }).order).toEqual([])
  await ui.unmount()
  await p.unmount()
})

test('in your own order, a small chip does not jump ahead of one that did not fit', async ($, on) => {
  const shown = ['cost', 'context', 'model']
  stubEngine(on, { live: { welcomed: true, days: {}, prefs: { off: CHIPS.filter(c => !shown.includes(c)), rows: 1, order: shown } } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 34 } })
  expect(await ui.find({ type: 'Button', key: 'more' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Opus/ })).toBe(undefined)
  await ui.unmount()
})

test('a look picked in one session reaches another that is open', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true, days: {} }
  stubEngine(on, { live, ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  // Another session saves a change to the same store.
  live.prefs = { ...(live.prefs as object), theme: 'teal' }
  await clock.advance(31_000)
  const p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Text', text: 'On the band' }))?.props.color).toBe(THEMES.teal.accent)
  await p.unmount()
})

test('the settings pane turns a chip off and the choice is saved', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  expect((await p.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('● Git')
  await p.press({ key: 'set-chip-git' })
  await p.select({ key: 'set-budget', value: '20' })
  await p.unmount()

  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: 'main' })).toBe(undefined)
  await band.unmount()

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const again = await pane($, 'usage-settings')
  expect((await again.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('○ Git')
  expect((await again.find({ type: 'Select', key: 'set-budget' }))?.props.value).toBe('20')
  await again.unmount()
})

test('a risky command shows a warning chip until the next prompt', async ($, on) => {
  stubEngine(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git push --force origin main' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /force push/ }))?.text).toBe('⚠ force push')
  await $.prompt.submit({ text: 'next thing' })
  expect(await ui.find({ type: 'Text', text: /force push/ })).toBe(undefined)
  await ui.unmount()
})

// The test engine raises tool.run for an allowed call, then the stub answers it.
for (const [title, decision, shown] of [
  ['a refused risky command leaves no warning', 'deny', false],
  ['a risky command that ran and failed keeps its warning', 'allow', true],
] as const) {
  test(title, async ($, on) => {
    stubEngine(on, { toolCall: () => ({ deny: 'failed' }) })
    on('tool.check', () => ({ decision }))
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.tool.call({ tool: 'Bash', command: 'git push --force origin main' })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: /force push/ })) != null).toBe(shown)
    await ui.unmount()
  })
}

test('the permission question names the risk, only with Ask first on', async ($, on) => {
  stubEngine(on, { store: { prefs: { ...DEFAULT_PREFS, riskAsk: true } } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ask = (command: string) => $.ui.mount({ plugin: 'cockpit', component: 'Ask', surface: 'terminal', props: { tool: 'Bash', input: { command }, tool_use_id: 'u1' } })
  const risky = await ask('git push --force')
  expect(await risky.find({ type: 'Text', text: /cockpit: force push/ })).toBeDefined()
  await risky.unmount()
  const plain = await ask('npm test')
  expect(await plain.find({ type: 'Text', text: /cockpit/ })).toBe(undefined)
  await plain.unmount()
})

test('a turn of no length, as compacting ends with, keeps the last reply time', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: [] } } })
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const end = (durationMs: number) => $.turn.complete({ turnId: 't', durationMs, reason: 'answer', answer: '', isAborted: false })
  await end(65_000)
  await end(0)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '1:05' })).toBeDefined()
  await ui.unmount()
})

test('two risks in one command both show, and a saved choice from 0.14 still holds', async ($, on) => {
  stubEngine(on, { store: { prefs: { ...DEFAULT_PREFS, riskOff: ['recursive delete'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'rm -rf a && git clean -fdx && az group delete -n rg' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /⚠/ }))?.text).toBe('⚠ discards changes · deletes cloud resources')
  await ui.unmount()
})

test('Fable is in the picker, and on Fable the model hint stays quiet', async ($, on) => {
  const ran: string[] = []
  stubEngine(on, { model: 'claude-fable-5-2', ran })
  on('prompt.edit', () => ({ text: 'refactor the whole auth module and find the root cause of the race condition', cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'model-use' })).toBe(undefined)
  await ui.press({ key: 'model' })
  await ui.press({ key: 'pick-model-fable' })
  expect(ran).toEqual(['/model fable'])
  await ui.unmount()
})

test('the weekly limit says when it runs out, on the band and in the card', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const resetsAt = new Date(Date.now() + 1.5 * 86_400_000).toISOString()
  await $.session.measure({ context: USAGE.context, rateLimits: [{ kind: 'seven_day', percentUsed: 90, resetsAt }], cost: USAGE.cost, changed: ['rateLimits'] })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /⚠ full in ~14h/ }))?.text).toMatch(/^⚠ full in ~14h \d+m$/)
  await ui.press({ key: 'toggle' })
  expect((await ui.find({ type: 'Text', text: /at this pace full in/ }))?.text).toMatch(/~14h/)
  await ui.unmount()
})

test('the risk ✕ hides the warning until a new risky action', async ($, on) => {
  stubEngine(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git reset --hard' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /⚠/ }))?.text).toBe('⚠ git reset --hard')
  await ui.press({ key: 'risk-dismiss' })
  expect(await ui.find({ type: 'Button', key: 'risk-dismiss' })).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /⚠/ })).toBe(undefined)
  await $.tool.call({ tool: 'Bash', command: 'rm -rf x' })
  expect((await ui.find({ type: 'Text', text: /⚠/ }))?.text).toBe('⚠ recursive delete')
  await ui.unmount()
})

test('the risk chip comes back for a repeated command', async ($, on) => {
  stubEngine(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git reset --hard' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'risk-dismiss' })
  expect(await ui.find({ type: 'Text', text: /⚠/ })).toBe(undefined)
  await $.tool.call({ tool: 'Bash', command: 'git reset --hard' })
  expect((await ui.find({ type: 'Text', text: /⚠/ }))?.text).toBe('⚠ git reset --hard')
  await ui.unmount()
})

test('bypass mode offers to ask first, and one press turns it on', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { permMode: () => 'bypassPermissions', toasts })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const check = async () => (await $.tool.check({ tool: 'Bash', input: { command: 'rm -rf build' } })).decision
  expect(await check()).toBe('allow')
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'risk-ask' })
  expect(await ui.find({ type: 'Button', key: 'risk-ask' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /bypass permissions on/ }))?.text).toBe('⚠ bypass permissions on')
  expect(toasts.at(-1)).toMatch(/waits for your OK/)
  expect(await check()).toBe('ask')
  await ui.unmount()
})

test('the welcome card offers to ask first, off until pressed', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { sets, store: NOWELCOME })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await label(ui, 'welcome-ask')).toBe('○ Ask me before risky commands')
  await ui.press({ key: 'welcome-ask' })
  expect(await label(ui, 'welcome-ask')).toBe('● Ask me before risky commands')
  expect((sets.at(-1) as { riskAsk: boolean }).riskAsk).toBe(true)
  // It is not part of a look.
  expect(await label(ui, 'welcome-balanced')).toBe('● Balanced')
  await ui.press({ key: 'welcome-minimal' })
  expect(await label(ui, 'welcome-ask')).toBe('● Ask me before risky commands')
  await ui.unmount()
})

test('Insights splits out what helper agents cost, once per agent', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true }
  const agent = { id: 'a1', description: 'Find it', type: 'Explore', status: 'running', startTime: Date.now(), cost: { usd: 0.45 } }
  stubEngine(on, { live, agents: [agent], ownClock: true })
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  agent.cost.usd = 0.6
  await $.turn.complete({ turnId: 't1', agentId: 'a1', durationMs: 10, reason: 'answer', answer: 'done', isAborted: false })
  await $.turn.complete({ turnId: 't2', agentId: 'a1', durationMs: 10, reason: 'answer', answer: 'done', isAborted: false })
  const [day] = Object.values(live.spend as Record<string, { who: Record<string, number> }>)
  expect(Math.round(day!.who.agents! * 100)).toBe(60)
  expect(Math.round(day!.who.chat! * 100)).toBe(90)
  const p = await pane($, 'usage-insights')
  expect(await p.find({ type: 'Text', text: 'Helper agents' })).toBeDefined()
  expect(await p.find({ type: 'Text', text: '40%' })).toBeDefined()
  await p.unmount()
})

test('bypass permissions stays hidden until the mode changes', async ($, on) => {
  let mode = 'bypassPermissions'
  stubEngine(on, { permMode: () => mode })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  const start = () => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await start()
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /bypass permissions on/ }))?.text).toBe('⚠ bypass permissions on')
  await ui.press({ key: 'risk-dismiss' })
  expect(await ui.find({ type: 'Text', text: /bypass/ })).toBe(undefined)
  await $.prompt.submit({ text: 'next thing' })
  expect(await ui.find({ type: 'Text', text: /bypass/ })).toBe(undefined)
  mode = 'default'
  await start()
  expect(await ui.find({ type: 'Text', text: /bypass/ })).toBe(undefined)
  mode = 'bypassPermissions'
  await start()
  expect((await ui.find({ type: 'Text', text: /bypass permissions on/ }))?.text).toBe('⚠ bypass permissions on')
  await ui.unmount()
})

test('after a turn edits files, a chip opens what changed', async ($, on) => {
  stubEngine(on)
  const filled: string[] = []
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' })
  await $.tool.call({ tool: 'Edit', file_path: '/repo/src/app.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'changes' }))?.props.label).toBe('Changed 1 file +7 −2')
  await ui.unmount()
  const p = await pane($, 'usage-changes')
  await p.press({ key: 'chg-review' })
  expect(filled[0]).toMatch(/^Review the changes you just made to app\.ts/)
  await p.unmount()
})

test('beside Changes, the band says what the last test run showed, and a new edit makes it old', async ($, on) => {
  let answer: unknown = { result: {} }
  stubEngine(on, { toolCall: () => answer })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const edit = () => $.tool.call({ tool: 'Edit', file_path: '/repo/src/app.ts', old_string: 'a', new_string: 'b' })
  const run = (r: unknown) => ((answer = r), $.tool.call({ tool: 'Bash', command: 'npm test 2>&1 | tail -5' }).finally(() => (answer = { result: {} })))
  const chip = async (turnId: string, work: () => Promise<unknown>) => {
    await $.turn.start({ text: 'go', turnId })
    await work()
    await $.turn.complete({ turnId, durationMs: 5000, reason: 'answer', answer: 'All tests pass', isAborted: false })
    return (await ui.find({ type: 'Button', key: 'tested' }))?.props.label
  }
  expect(await chip('t1', async () => { await edit(); await run({ result: { stdout: '1 failed, 5 passed' } }) })).toBe('tests failed')
  expect(await chip('t2', async () => { await edit(); await run({ result: { stdout: '6 passed' } }) })).toBe('tests passed')
  expect(await chip('t3', async () => { await run({ result: { stdout: '6 passed' } }); await edit() })).toBe('not tested')
  // Tests asked for a turn after the edit count too, with no new change beside them.
  expect(await chip('t4', () => run({ result: { stdout: '6 passed' } }))).toBe('tests passed')
  expect(await ui.find({ type: 'Button', key: 'changes' })).toBe(undefined)
  const p = await pane($, 'usage-changes')
  expect(await p.find({ type: 'Text', text: /^Tests ran after the last code change and passed/ })).toBeDefined()
  await p.unmount()
  await ui.unmount()
})

test('with chips in your own order, failed tests keep their room when Changes comes last', async ($, on) => {
  let answer: unknown = { result: {} }
  const order = CHIPS.filter(c => c !== 'changes')
  stubEngine(on, { toolCall: () => answer, live: { welcomed: true, days: {}, prefs: { off: [], rows: 1, order: [...order, 'changes'] } } })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' })
  await $.tool.call({ tool: 'Edit', file_path: '/repo/src/app.ts', old_string: 'a', new_string: 'b' })
  answer = { result: { stdout: '1 failed, 5 passed' } }
  await $.tool.call({ tool: 'Bash', command: 'npm test 2>&1 | tail -5' })
  await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 70 } })
  expect(await ui.find({ type: 'Button', key: 'tested' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'changes' })).toBe(undefined)
  await ui.unmount()
})

test('saved prompts: starters fill the box, and the current draft can be saved', async ($, on) => {
  stubEngine(on)
  const filled: string[] = []
  on('prompt.fill', (_, e) => (filled.push(e.text), { isFilled: true }))
  on('prompt.read', () => ({ value: { text: 'Check the logs first' } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-prompts')
  await p.press({ key: 'sp-use-0' })
  expect(filled[0]).toBe('Review the changes you just made for bugs and missed edge cases. Skip style.')
  await p.press({ key: 'sp-add' })
  expect((await p.find({ type: 'Button', key: 'sp-use-5' }))?.props.label).toBe('Check the logs first')
  await p.unmount()
})

test('the recap lists prompts and open tasks', async ($, on) => {
  stubEngine(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'add a login page' })
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: [{ content: 'Build form', status: 'in_progress' }, { content: 'Add tests', status: 'pending' }] })
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', advance: true })
  const p = await pane($, 'usage-recap')
  expect((await p.find({ type: 'Text', text: '1. add a login page' }))?.text).toBe('1. add a login page')
  expect((await p.find({ type: 'Text', text: '▶ Add tests' }))?.text).toBe('▶ Add tests')
  expect(await p.find({ type: 'Text', text: /Build form/ })).toBe(undefined)
  await p.unmount()
})

test('a vague draft gets a tip', async ($, on) => {
  stubEngine(on)
  on('prompt.edit', () => ({ text: 'fix it', cursor: 6 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Say what/ }))?.text).toBe('Say what is wrong and what it should do instead')
  await ui.unmount()
})

test('a tip can add a ready sentence to the draft', async ($, on) => {
  let box = 'fix the login bug'
  stubEngine(on)
  on('prompt.edit', () => ({ text: box, cursor: 0 }))
  on('prompt.read', () => ({ value: { text: box, cursor: 0 } }))
  on('prompt.fill', (_, e) => ((box = e.text), { isFilled: true, text: e.text, cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'hints-more' })
  await ui.press({ key: 'advice-add' })
  expect(box).toBe('fix the login bug. Write a failing test that reproduces it, then fix it.')
  // once added, it is not offered again
  expect(await ui.find({ type: 'Button', key: 'advice-add' })).toBe(undefined)
  await ui.unmount()
})

test('a long chat is not offered a cheaper model', async ($, on) => {
  stubEngine(on, { model: 'claude-opus-5-5' })
  const usage = USAGE as Record<string, unknown>
  usage.promptCache = { isWarm: true, expiresAt: Date.now() + 3_000_000, ttl: '1h' }
  try {
    on('prompt.edit', () => ({ text: 'what is a race condition?', cursor: 0 }))
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect(await ui.find({ type: 'Button', key: 'improve' })).not.toBe(undefined)
    expect(await ui.find({ type: 'Button', key: 'model-use' })).toBe(undefined)
    await ui.unmount()
  } finally {
    delete usage.promptCache
  }
})

test('a pinned skill reaches the system prompt of the next session', async ($, on) => {
  stubEngine(on, { store: { days: {} } })
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'hi', scope: 'shared' }] }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run({ command: 'band', args: 'pin frontend-design' })).text).toMatch(/pinned/)
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-skills' })
  expect(await label(p, 'sk-pin-frontend-design')).toBe('✕ Remove pin')
  await p.press({ key: 'grp-look' })
  await p.press({ key: 'set-mode-ponytail' })
  await p.unmount()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Button', key: 'mode-ponytail' })).toBe(undefined)
  await band.unmount()
  const r = await $.prompt.compose({ model: 'm', promptModel: 'm', surfaces: ['desktop'], tools: [], outputStyle: null, traits: [] })
  expect(r.sections.at(-1)?.text).toMatch(/- frontend-design/)
})

test('settings from an older version and many skills still draw', async ($, on) => {
  stubEngine(on, {
    store: { prefs: { isHidden: false, off: ['git'] } },
    commands: Array.from({ length: 100 }, (_, i) => ({ name: `skill-${i}`, description: 'x', source: 'plugin', plugin: 'big' })),
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  expect((await p.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('○ Git')
  await p.press({ key: 'grp-skills' })
  expect((await p.find({ type: 'Input', key: 'pin-find' }))?.props.label).toBe('Add a skill')
  await p.unmount()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: 'Context' })).not.toBe(undefined)
  await band.unmount()
})

test('the streak chip shows from the first day when turned on', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: [] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^1 day$/ }))?.text).toBe('1 day')
  await ui.unmount()
})

test('a mode chip turns its mode off and back on', async ($, on) => {
  const writes: string[] = []
  let flag = 'ponytail=full\n'
  stubEngine(on, { store: { days: {} }, run: e => {
    if (e.argv[0] === 'node' && e.argv[2]?.includes('rmSync')) {
      writes.push(`${e.argv[3]}=${e.argv[4]}`)
      flag = e.argv[4] ? `${e.argv[3]}=${e.argv[4]}\n` : ''
      return { value: { exitCode: 0, stdout: '', stderr: '' } }
    }
    if (e.argv[0] === 'node') return { value: { exitCode: 0, stdout: flag, stderr: '' } }
    return { value: { exitCode: 0, stdout: 'main\n', stderr: '' } }
  } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'mode-ponytail' })
  expect((await ui.find({ type: 'Button', key: 'mode-ponytail' }))?.props.label).toBe('○ ponytail')
  await ui.press({ key: 'mode-ponytail' })
  expect((await ui.find({ type: 'Button', key: 'mode-ponytail' }))?.props.label).toBe('● ponytail')
  expect(writes).toEqual(['ponytail=', 'ponytail=full'])
  await ui.unmount()
})

test('alert percents take any number from 1 to 100, and skills are pinned by search', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-ctx', value: '70' })
  expect((await p.find({ type: 'Select', key: 'set-ctx' }))?.props.value).toBe('70')
  expect(await p.find({ type: 'Input', key: 'set-ctx-custom' })).toBe(undefined)
  await p.select({ key: 'set-ctx', value: 'custom' })
  await p.input({ key: 'set-ctx-custom', text: '73' })
  expect((await p.find({ type: 'Select', key: 'set-ctx' }))?.props.value).toBe('73')
  expect(await p.find({ type: 'Input', key: 'set-ctx-custom' })).toBe(undefined)
  await p.select({ key: 'set-ctx', value: 'custom' })
  await p.input({ key: 'set-ctx-custom', text: '150' })
  expect((await p.find({ type: 'Input', key: 'set-ctx-custom' }))?.props.value).toBe('73')

  await p.press({ key: 'grp-skills' })
  await p.input({ key: 'pin-find', text: 'front', kind: 'change' })
  await p.press({ key: 'sk-pin-frontend-design' })
  expect(await label(p, 'sk-pin-frontend-design')).toBe('✕ Remove pin')
  await p.input({ key: 'pin-find', text: '', kind: 'change' })
  await p.press({ key: 'set-here-frontend-design' })
  expect(await label(p, 'set-here-frontend-design')).toBe('○ Off in this session')
  expect(await label(p, 'sk-pin-frontend-design')).toBe('✕ Remove pin')
  await p.unmount()
})

// The node script that reads CLAUDE.md answers that caveman is loaded by your setup.
function setupRun(e: { argv: string[] }) {
  if (e.argv[0] === 'node' && e.argv[2]?.includes('CLAUDE_CONFIG_DIR'))
    return { value: { exitCode: 0, stdout: JSON.stringify([{ src: 'CLAUDE.md', text: 'Always use the caveman skill.' }]), stderr: '' } }
  return { value: { exitCode: 0, stdout: e.argv[0] === 'node' ? '' : 'main\n', stderr: '' } }
}
const SETUP_SKILLS = [
  { name: 'help', description: '', source: 'builtin' },
  { name: 'caveman:caveman', description: 'talk short', source: 'plugin', plugin: 'caveman' },
  { name: 'frontend-design', description: 'pages', source: 'plugin', plugin: 'frontend-design' },
]

test('a skill your setup loads and you pinned shows once in Settings', async ($, on) => {
  stubEngine(on, { store: { prefs: { pinned: ['caveman:caveman', 'frontend-design'] } }, commands: SETUP_SKILLS, run: setupRun })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  expect(await p.find({ type: 'Text', text: '2 pinned · 2 on now' })).not.toBe(undefined)
  await p.press({ key: 'grp-skills' })
  expect((await p.findAll({ type: 'Box', key: 'skill-caveman:caveman' })).length).toBe(1)
  expect(await p.find({ type: 'Text', text: /your CLAUDE\.md asks for it/ })).not.toBe(undefined)
  expect(await label(p, 'set-here-caveman:caveman')).toBe('● On in this session')
  await p.unmount()
})

test('this session and off reach Claude with the next message only', async ($, on) => {
  const seen: (readonly string[] | undefined)[] = []
  stubEngine(on, { commands: SETUP_SKILLS, run: setupRun })
  on('prompt.submit', (_, e) => (seen.push(e.context), { text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-skills' })
  await p.input({ key: 'pin-find', text: 'front', kind: 'change' })
  await p.press({ key: 'set-here-frontend-design' })
  await p.press({ key: 'set-here-caveman:caveman' })
  expect(await label(p, 'set-here-caveman:caveman')).toBe('○ Off in this session')
  expect(await p.find({ type: 'Button', key: 'sk-pin-caveman:caveman' })).toBe(undefined)
  await p.unmount()
  await $.prompt.submit({ text: 'go' })
  const note = (seen.at(-1) ?? []).join('\n')
  expect(note).toMatch(/this session only[\s\S]*- frontend-design/)
  expect(note).toMatch(/turned these skills off[\s\S]*- caveman:caveman/)
  await $.prompt.submit({ text: 'again' })
  expect(seen.at(-1)?.length ?? 0).toBe(0)
  // Not saved: pinned stays empty.
  expect((await $.command.run({ command: 'band', args: 'pin' })).text).toContain('No pinned skills')
})

const NPM = 'https://registry.npmjs.org/@anthropic-ai/claude-code/latest'

test('the updates chip stays hidden when everything is up to date', async ($, on) => {
  stubEngine(on, { latest: { claude: '2.1.353', cockpit: COCKPIT_VERSION } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', key: 'updates' })).toBe(undefined)
  await ui.unmount()
  const p = await pane($, 'usage-updates', 'terminal')
  expect((await p.find({ type: 'Text', text: '2.1.353 · up to date' }))?.text).toBe('2.1.353 · up to date')
  expect(await p.find({ type: 'Button', key: 'upd-copy-0' })).toBe(undefined)
  expect(await p.find({ type: 'Button', key: 'upd-notes' })).toBe(undefined)
  await p.unmount()
})

test('newer Claude Code and cockpit show as updates, with the command to copy', async ($, on) => {
  stubEngine(on, { latest: { claude: '2.1.360', cockpit: '99.0.0' } })
  const opened: string[] = []
  const copied: string[] = []
  on('ui.open', (_, e) => (opened.push(e.id), { value: { isPlaced: true } }))
  on('ui.copy', (_, e) => (copied.push(e.text), { value: { isCopied: true } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: '↑ 2 updates' }))?.props.color).toBe('suggestion')
  await ui.press({ key: 'updates' })
  expect(opened).toContain('usage-updates')
  await ui.unmount()

  const p = await pane($, 'usage-updates', 'terminal')
  expect((await p.find({ type: 'Text', text: '2.1.353 → 2.1.360' }))?.text).toBe('2.1.353 → 2.1.360')
  expect((await p.find({ type: 'Text', text: `${COCKPIT_VERSION} → 99.0.0` }))?.text).toBe(`${COCKPIT_VERSION} → 99.0.0`)
  expect((await p.find({ type: 'Text', text: 'claude update' }))?.text).toBe('claude update')
  await p.press({ key: 'upd-copy-0' })
  expect(copied[0]).toBe('claude update')
  const notes = 'https://github.com/Kfir56/cockpit/blob/main/CHANGELOG.md'
  expect((await p.find({ type: 'Text', text: `What's new: ${notes}` }))?.text).toBe(`What's new: ${notes}`)
  await p.press({ key: 'upd-notes' })
  expect(copied[1]).toBe(notes)
  await p.unmount()
})

test("in the desktop app, the app's own Claude Code is not called outdated", async ($, on) => {
  stubEngine(on, { latest: { claude: '2.1.360', cockpit: COCKPIT_VERSION } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'updates' })).toBe(undefined)
  await ui.unmount()
  const p = await pane($, 'usage-updates')
  expect(await p.find({ type: 'Text', text: "2.1.353 · the app's own copy" })).toBeDefined()
  expect(await p.find({ type: 'Button', key: 'upd-run-0' })).toBe(undefined)
  await p.unmount()
})

// Answers `claude --version` from `at.version`, and lets a test act on every other claude or git command.
const updateRun = (at: { version: string }, ran: string[], act: (cmd: string) => number = () => 0) => (e: { argv: string[] }) => {
  const cmd = e.argv.join(' ')
  if (cmd === 'claude --version') return { value: { exitCode: 0, stdout: `${at.version} (Claude Code)\n`, stderr: '' } }
  if (e.argv[0] !== 'claude' && !cmd.includes('pull')) return undefined
  ran.push(cmd)
  const exitCode = act(cmd)
  return { value: { exitCode, stdout: '', stderr: exitCode ? 'no access\n' : '' } }
}

test('Update now installs the new Claude Code and asks for a restart', async ($, on) => {
  const at = { version: '2.1.353' }
  const ran: string[] = []
  const toasts: string[] = []
  stubEngine(on, { toasts, latest: { claude: '2.1.360', cockpit: COCKPIT_VERSION }, run: updateRun(at, ran, () => ((at.version = '2.1.360'), 0)) })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const p = await pane($, 'usage-updates', 'terminal')
  await p.press({ key: 'upd-run-0' })
  expect(ran).toEqual(['claude update'])
  expect(toasts.at(-1)).toMatch(/2\.1\.360 is installed\. Restart/)
  expect(await p.find({ type: 'Text', text: /2\.1\.360 is installed: restart/ })).toBeDefined()
  expect(await p.find({ type: 'Button', key: 'upd-run-0' })).toBe(undefined)
  await p.unmount()
})

test('a version this computer is not offered stops showing as an update', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { toasts, latest: { claude: '2.1.360', cockpit: COCKPIT_VERSION }, run: updateRun({ version: '2.1.353' }, []) })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const p = await pane($, 'usage-updates', 'terminal')
  await p.press({ key: 'upd-run-0' })
  expect(toasts.at(-1)).toMatch(/no newer version/)
  expect(await p.find({ type: 'Button', key: 'upd-run-0' })).toBe(undefined)
  await p.unmount()
})

test('Update now says why it failed and keeps the command to copy', async ($, on) => {
  const ran: string[] = []
  const toasts: string[] = []
  stubEngine(on, { toasts, latest: { claude: '2.1.353', cockpit: '99.0.0' }, run: updateRun({ version: '2.1.353' }, ran, () => 1) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-updates')
  await p.press({ key: 'upd-run-1' })
  expect(ran.length).toBe(1)
  expect(ran[0]).toMatch(/^git -C .* pull --ff-only$/)
  expect(toasts.at(-1)).toMatch(/did not finish: no access/)
  expect(await p.find({ type: 'Button', key: 'upd-copy-1' })).toBeDefined()
  await p.unmount()
})

test('cockpit from a marketplace updates through its marketplace', () => {
  expect(updateSteps('cockpit (this band)', '/u/.claude/plugins/cache/cockpit/cockpit/0.1.0')).toEqual([
    ['claude', 'plugin', 'marketplace', 'update', 'cockpit'],
    ['claude', 'plugin', 'update', 'cockpit@cockpit'],
  ])
  expect(claudeUrl('stable')).toMatch(/claude-code\/stable$/)
  expect(claudeUrl(undefined)).toMatch(/claude-code\/latest$/)
})

test('a Claude Code older than the band needs shows a red chip', async ($, on) => {
  stubEngine(on, { claude: '2.1.340' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: '↑ 1 update' }))?.props.color).toBe('error')
  await ui.unmount()
})

test('/band off updates hides the chip, and /band updates opens the view', async ($, on) => {
  stubEngine(on, { latest: { claude: '2.1.360' } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'band', args: 'off updates' })
  let ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', key: 'updates' })).toBe(undefined)
  await ui.unmount()
  await $.command.run({ command: 'band', args: 'on updates' })
  ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Button', key: 'updates' }))?.key).toBe('updates')
  await ui.unmount()
  expect((await $.command.run({ command: 'band', args: 'updates' })).text).toBe('Updates pane opened.')
})

test('a recent check is reused: the web is not asked again within a few hours', async ($, on) => {
  const fetched: string[] = []
  stubEngine(on, {
    fetched,
    latest: { claude: '2.1.999' },
    store: { updatesSeen: { checkedAt: Date.now() - 60_000, claude: '2.1.360', cockpit: COCKPIT_VERSION } },
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(fetched).toEqual([])
  const p = await pane($, 'usage-updates', 'terminal')
  expect((await p.find({ type: 'Text', text: '2.1.353 → 2.1.360' }))?.text).toBe('2.1.353 → 2.1.360')
  await p.press({ key: 'upd-check' })
  expect(fetched).toContain(NPM)
  await p.unmount()
})

test('old settings with extraChips still load, and help lists every verb', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git', 'nope'], extraChips: ['effort'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const help = await $.command.run({ command: 'band', args: 'help' })
  for (const v of ['chips', 'stats', 'settings', 'skills', 'prompts', 'recap', 'changes', 'updates', 'pin', 'reset', 'hide', 'show', 'insights']) expect(help.text).toContain(`/band ${v}`)
  expect(help.text).toContain('/band reset all')
  expect((await $.command.run({ command: 'band', args: 'hide' })).text).toBe('Band hidden. `/band` shows it again.')
})

test('reset keeps pinned skills unless asked for all', async ($, on) => {
  stubEngine(on, { store: { prefs: { pinned: ['tdd'], hiddenModes: ['caveman'], off: ['git'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'band', args: 'reset' })
  expect((await $.command.run({ command: 'band', args: 'pin' })).text).toContain('/tdd')
  expect((await $.command.run({ command: 'band', args: 'chips' })).text).toContain('● git')
  await $.command.run({ command: 'band', args: 'reset all' })
  expect((await $.command.run({ command: 'band', args: 'pin' })).text).toContain('No pinned skills')
})

test('Back to defaults needs a second click', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.press({ key: 'set-defaults' })
  expect((await p.find({ type: 'Button', key: 'set-defaults' }))?.props.label).toBe('Sure? Resets all but pinned skills and hidden modes')
  expect((await p.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('○ Git')
  await p.press({ key: 'set-defaults' })
  expect((await p.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('● Git')
})

test('typing events are computed once per pause, whichever event fires', async ($, on) => {
  const gets: string[] = []
  stubEngine(on, { ownClock: true, gets })
  const clock = mock.clock(on, { now: Date.now() })
  const text = 'deploy the frontend design to vercel production'
  on('prompt.edit', () => ({ text, cursor: 0 }))
  on('prompt.change', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const before = gets.filter(k => k === 'picks').length
  const edit = () => $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  await edit()
  await $.prompt.change({ text, cursor: 0, origin: { kind: 'history' } })
  await edit()
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'hint-frontend-design' })).toBe(undefined)
  expect(gets.filter(k => k === 'picks').length).toBe(before)
  await clock.advance(400)
  expect(gets.filter(k => k === 'picks').length).toBe(before + 1)
  expect((await ui.find({ type: 'Button', key: 'hint-frontend-design' }))?.key).toBe('hint-frontend-design')
  await ui.unmount()
})

test('a prompt sent right after typing does not get its suggestions back', async ($, on) => {
  stubEngine(on, { ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  on('prompt.edit', () => ({ text: 'deploy the frontend design to vercel production', cursor: 0 }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  await $.prompt.submit({ text: 'deploy the frontend design to vercel production' })
  // Enter in the same instant as the last letter: the edit is reported after the send.
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  await clock.advance(1000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'hint-frontend-design' })).toBe(undefined)
  await ui.unmount()
})

test('Back to defaults asks again after the pane is closed and reopened', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'] } } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let p = await pane($, 'usage-settings')
  await p.press({ key: 'set-defaults' })
  expect((await p.find({ type: 'Button', key: 'set-defaults' }))?.props.label).toBe('Sure? Resets all but pinned skills and hidden modes')
  await p.unmount()
  await $.command.run({ command: 'band', args: 'settings' })
  p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Button', key: 'set-defaults' }))?.props.label).toBe('Back to defaults')
  await p.unmount()
})

test('budget popups fire once at 80% and once at 100% per day', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { store: { prefs: { budget: 2 } }, toasts })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const measure = (usd: number) => $.session.measure({ ...USAGE, cost: { usd } })
  await measure(1.7)
  await measure(2.1)
  await measure(2.1)
  expect(toasts.filter(t => t.includes("80% of today's budget"))).toHaveLength(1)
  expect(toasts.filter(t => t.includes('Daily budget reached'))).toHaveLength(1)
})

// The test cannot move Date.now or write the activity start back, so a stretch of 46 minutes
// is not possible here: a 0 minute limit stands in for "the limit has passed", a 45 minute one for "not yet".
async function breakToasts($, on, breakMinutes: number) {
  const toasts: string[] = []
  stubEngine(on, { store: { prefs: { breakReminder: true, breakMinutes } }, toasts, ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.submit({ text: 'keep going' })
  await clock.advance(30_000)
  await clock.advance(30_000)
  return toasts.filter(x => x.includes('straight'))
}

// breakMinutes: 0 relies on normalizePrefs not clamping it up.
test('break reminder shows once after the limit, not before', async ($, on) => {
  expect(await breakToasts($, on, 0)).toHaveLength(1)
})

test('break reminder stays quiet while the limit has not passed', async ($, on) => {
  expect(await breakToasts($, on, 45)).toHaveLength(0)
})

test('/band stats lists today, week, streak and achievements', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const text = (await $.command.run({ command: 'band', args: 'stats' })).text
  for (const part of ['Today:', 'Last 7 days:', 'Streak:', 'Achievements']) expect(text).toContain(part)
})

test('a brand-new install starts on Balanced', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '$1.50' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: 'main' }))?.text).toBe('main')
})

test('an existing user who never opened Settings keeps the 0.6.0 band', async ($, on) => {
  stubEngine(on, { store: { days: { '2026-12-18': { usd: 1, mins: 30 } } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
  const p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Button', key: 'preset-custom' }))?.props.label).toBe('● Custom')
})

test('stored prefs keep their values and read as Custom', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  expect((await p.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('○ Git')
  expect((await p.find({ type: 'Button', key: 'preset-custom' }))?.props.label).toBe('● Custom')
})

test('picking Minimal then flipping a chip shows Custom', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Button', key: 'preset-balanced' }))?.props.label).toBe('● Balanced')
  await p.press({ key: 'preset-minimal' })
  expect((await p.find({ type: 'Button', key: 'preset-minimal' }))?.props.label).toBe('● Minimal')
  await p.press({ key: 'grp-alerts' })
  await p.press({ key: 'set-chip-git' })
  expect((await p.find({ type: 'Button', key: 'preset-custom' }))?.props.label).toBe('● Custom')
})

test('changing the band switch keeps the preset, /band off flips it to Custom', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'preset-everything' })
  await p.press({ key: 'set-shown' })
  expect((await p.find({ type: 'Button', key: 'preset-everything' }))?.props.label).toBe('● Everything')
  await $.command.run({ command: 'band', args: 'off cost' })
  expect((await p.find({ type: 'Button', key: 'preset-custom' }))?.props.label).toBe('● Custom')
})

test('the default is Balanced and the 0.6.0 defaults stay frozen', async () => {
  expect(DEFAULT_PREFS).toEqual(applyPreset(DEFAULT_PREFS, 'balanced'))
  expect(PRESETS.balanced.off).toEqual(['time', 'counts', 'streak', 'cost', 'modes', 'weather', 'pet'])
  expect(V060_DEFAULTS.off).toEqual(['streak', 'counts', 'weather', 'pet'])
  expect(V060_DEFAULTS.preset).toBe('custom')
})

test('a new user stays on Balanced in the next session; an existing one stays on 0.6.0', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { sets })
  for (let i = 0; i < 2; i++) {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  }
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '$1.50' })).toBe(undefined)
  expect(sets.length).toBe(1)
  expect((sets[0] as { preset: string }).preset).toBe('balanced')
})

test('an existing user without prefs is saved once as 0.6.0 and keeps that band', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { sets, store: { days: {} } })
  for (let i = 0; i < 2; i++) await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
  expect(sets.length).toBe(1)
  expect((sets[0] as { preset: string }).preset).toBe('custom')
})

const NOWELCOME = { welcomed: undefined }

test('the welcome card shows once, and a preset click stores it', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { sets, store: NOWELCOME })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: 'Cockpit is on.', match: 'prefix' })).toBeDefined()
  expect((await ui.find({ type: 'Button', key: 'welcome-balanced' }))?.props.label).toBe('● Balanced')
  expect(await ui.find({ type: 'Button', key: 'welcome-custom' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: '$1.50' }))).toBe(undefined)
  await ui.press({ key: 'welcome-everything' })
  // The look changes at once and the card stays, so the looks can be compared.
  expect(await label(ui, 'welcome-everything')).toBe('● Everything')
  expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
  expect((sets.at(-1) as { preset: string }).preset).toBe('everything')
  await ui.press({ key: 'welcome-undo' })
  expect(await label(ui, 'welcome-balanced')).toBe('● Balanced')
  expect(await ui.find({ type: 'Button', key: 'welcome-undo' })).toBe(undefined)
  await ui.press({ key: 'welcome-everything' })
  await ui.press({ key: 'welcome-ok' })
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBe(undefined)
  await ui.unmount()
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
})

test('Done hides the welcome card for good, and /band welcome brings it back', async ($, on) => {
  stubEngine(on, { store: NOWELCOME })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'welcome-ok' }))?.props.label).toBe('Done')
  await ui.press({ key: 'welcome-ok' })
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBe(undefined)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBe(undefined)
  await $.command.run({ command: 'band', args: 'welcome' })
  expect((await ui.find({ type: 'Button', key: 'welcome-ok' }))?.props.label).toBe('Done')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBe(undefined)
})

test('an existing user sees Custom marked on the welcome card', async ($, on) => {
  stubEngine(on, { store: { ...NOWELCOME, days: { '2026-12-18': { usd: 1, mins: 30 } } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'welcome-custom' }))?.props.label).toBe('● Custom')
  await ui.press({ key: 'welcome-custom' })
  expect((await ui.find({ type: 'Button', key: 'welcome-custom' }))?.props.label).toBe('● Custom')
  expect((await ui.find({ type: 'Button', key: 'welcome-minimal' }))?.props.label).toBe('○ Minimal')
  expect((await ui.find({ type: 'Text', text: '$1.50' }))?.text).toBe('$1.50')
})

test('the welcome card fits a 50-column band', async ($, on) => {
  stubEngine(on, { store: NOWELCOME })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: 50 } })
  expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBeDefined()
})

test('the welcome card drops its extra buttons on a narrow band and uses the long caption only when it fits', async ($, on) => {
  stubEngine(on, { store: NOWELCOME })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const at = async (cols: number) => $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: cols } })
  const narrow = await at(50)
  expect(await narrow.find({ type: 'Button', key: 'welcome-ok' })).toBeDefined()
  expect(await narrow.find({ type: 'Button', key: 'welcome-balanced' })).toBeDefined()
  expect(await narrow.find({ type: 'Button', key: 'welcome-details' })).toBe(undefined)
  expect(await narrow.find({ type: 'Button', key: 'welcome-settings' })).toBe(undefined)
  expect((await narrow.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  const mid = await at(100)
  expect(await mid.find({ type: 'Text', text: 'the band changes at once', match: 'contains' })).toBe(undefined)
  expect(await mid.find({ type: 'Button', key: 'welcome-details' })).toBeDefined()
  const wide = await at(130)
  expect(await wide.find({ type: 'Text', text: 'the band changes at once', match: 'contains' })).toBeDefined()
})

test('every chip has help', async ($, on) => {
  for (const c of CHIPS) expect(CHIP_HELP[c].length).toBeGreaterThan(10)
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  // Every chip switch sits on top, most checked first; what each shows folds open.
  expect(await p.find({ type: 'Button', key: 'set-chip-risk' })).toBeDefined()
  expect(await p.find({ type: 'Text', text: CHIP_HELP.risk })).toBe(undefined)
  await p.press({ key: 'grp-help' })
  for (const c of CHIPS) expect(await p.find({ type: 'Text', text: CHIP_HELP[c] })).toBeDefined()
  await p.unmount()
})

test('settings list every chip once, Context and Limits first', () => {
  expect([...CHIP_ORDER].sort()).toEqual([...CHIPS].sort())
  expect(CHIP_ORDER.slice(0, 3)).toEqual(['context', 'limits', 'model'])
})

test('a chip switch reads on when on and off when off', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Button', key: 'set-chip-context' }))?.props.label).toBe('● Context')
  expect((await p.find({ type: 'Button', key: 'set-chip-git' }))?.props.label).toBe('○ Git')
  await p.unmount()
})

test('an existing user at 50 columns gets a one-line welcome row', async ($, on) => {
  stubEngine(on, { store: { ...NOWELCOME, days: { '2026-12-18': { usd: 1, mins: 30 } } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: 50 } })
  expect(await ui.find({ type: 'Button', key: 'welcome-ok' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'welcome-balanced' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'welcome-custom' })).toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'welcome-details' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
})

test('/band welcome tells you to show the band when it is hidden; reset replies say Balanced', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await $.command.run({ command: 'band', args: 'welcome' })).text).toBe('Welcome card shown.')
  await $.command.run({ command: 'band', args: 'hide' })
  expect((await $.command.run({ command: 'band', args: 'welcome' })).text).toMatch(/\/band show/)
  expect((await $.command.run({ command: 'band', args: 'reset' })).text).toMatch(/Balanced/)
  expect((await $.command.run({ command: 'band', args: 'reset all' })).text).toMatch(/Balanced/)
  expect((await $.command.run({ command: 'band', args: 'help' })).text).toMatch(/\/band reset +settings back to Balanced/)
})

test('the risk help does not promise every warning clears on the next prompt', async () => {
  expect(CHIP_HELP.risk).toMatch(/bypass permissions/)
})

test('/band off context hides the context meter and Compact but keeps 5h', async ($, on) => {
  stubEngine(on)
  USAGE.context.percent = 90
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'compact' }))?.props.label).toBe('Compact')
  await ui.unmount()

  await $.command.run({ command: 'band', args: 'off context' })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: 'Context' })).toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'compact' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: '5h' }))?.text).toBe('5h')
  USAGE.context.percent = 31
  await ui.unmount()
})

test('an existing user whose stored chips predate Context still sees it', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['streak', 'counts'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  await ui.unmount()
})

test('every preset and the 0.6.0 defaults show Context', () => {
  for (const p of Object.values(PRESETS)) expect(p.off).not.toContain('context')
  expect(V060_DEFAULTS.off).not.toContain('context')
  expect(DEFAULT_PREFS.off).not.toContain('context')
  expect(CHIPS[0]).toBe('context')
})

test('the safety chips sit before model and cost', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: [] } } })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' })
  await $.tool.call({ tool: 'Edit', file_path: '/repo/src/app.ts', old_string: 'a', new_string: 'b' })
  await $.tool.call({ tool: 'Bash', command: 'git push --force origin main' })
  await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const right = await ui.find({ type: 'Box', key: 'right' })
  // A Text drops its key when drawn, so the risk chip is told apart by its words.
  const textOf = (n): string => (typeof n === 'string' ? n : (n?.children ?? []).map(textOf).join(' '))
  const keys = right.children.map(c => c.props?.key ?? (c.children?.[0] === '⚠ force push' ? 'risk' : textOf(c).includes('$1.50') ? 'cost' : undefined))
  expect(keys.slice(0, 2)).toEqual(['risk', 'changes'])
  expect(keys.indexOf('model')).toBeGreaterThan(keys.indexOf('changes'))
  expect(keys.indexOf('cost')).toBeGreaterThan(keys.indexOf('model'))
  const left = await ui.find({ type: 'Box', key: 'left' })
  expect(left.children.map(c => c.props?.key ?? c.key).slice(0, 2)).toEqual(['ctx', 'five_hour'])
  await ui.unmount()
})

test('every limit meter, spend included, sits on the room side', async ($, on) => {
  stubEngine(on)
  USAGE.rateLimits.push({ kind: 'spend_limit', percentUsed: 20 })
  try {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const left = await ui.find({ type: 'Box', key: 'left' })
    expect(left.children.map(c => c.props?.key ?? c.key)).toContain('spend_limit')
    await ui.unmount()
  } finally {
    USAGE.rateLimits.pop()
  }
})

test('at phone width the band uses short labels and the card keeps its notes and buttons', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'mobile', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'mobile', props: { ...BAND.props, bodyColumns: 40 } })
  expect((await ui.find({ type: 'Text', text: 'Ctx' }))?.text).toBe('Ctx')
  expect(await ui.find({ type: 'Text', text: 'Context' })).toBe(undefined)
  await ui.press({ key: 'toggle' })
  expect(await ui.find({ type: 'Text', text: '/band stats · /band skills · /band settings' })).toBe(undefined)
  expect((await ui.find({ type: 'Button', key: 'settings' }))?.props.label).toBe('Settings')
  // the cost-rate note stays on the card (its value drifts with the test clock, so match its shape)
  expect((await ui.find({ type: 'Text', text: /^\$\d+\.\d{2}\/h/ }))?.text).toMatch(/\/h/)
  await ui.unmount()

  const wide = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await wide.find({ type: 'Text', text: 'Context' }))?.text).toBe('Context')
  expect((await wide.find({ type: 'Text', text: '/band stats · /band skills · /band settings' }))?.text).toBe('/band stats · /band skills · /band settings')
  await wide.unmount()
})

test('the card shows headed groups and the footer opens Changes and Updates', async ($, on) => {
  stubEngine(on)
  const opened: string[] = []
  on('ui.open', (_, e) => (opened.push(e.id), { value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  for (const h of ['Room left', 'Skills', 'This session', 'Your setup'])
    expect((await ui.find({ type: 'Text', text: h }))?.text).toBe(h)
  await ui.press({ key: 'card-changes' })
  expect(opened.at(-1)).toBe('usage-changes')
  await ui.press({ key: 'card-updates' })
  expect(opened.at(-1)).toBe('usage-updates')
  await ui.unmount()
})

test('in a terminal the arrow opens the details in a pane, with connector names only', async ($, on) => {
  stubEngine(on)
  const opened: string[] = []
  on('ui.open', (_, e) => (opened.push(e.id), { value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'toggle' })
  expect(opened).toEqual(['usage-details'])
  expect(await ui.find({ type: 'Text', text: 'Room left' })).toBe(undefined)
  await ui.unmount()

  const p = await $.ui.mount({ plugin: 'cockpit', component: 'Pane', requestId: 'usage-details', surface: 'terminal', props: PANE })
  expect(await p.find({ type: 'Text', text: 'Room left' })).toBeDefined()
  expect((await p.find({ type: 'Button', key: 'conn-Firecrawl' }))?.props.label).toBe('Firecrawl')
  expect(await p.find({ type: 'Text', text: /^(?!records).*· \d+ tools$/ })).toBe(undefined)
  await p.unmount()
  expect((await $.command.run({ command: 'band', args: 'details' })).text).toBe('Details pane opened.')
})

test('a service connected twice shows once, without the claude.ai prefix', async ($, on) => {
  stubEngine(on, { tools: ['mcp__claude_ai_Notion__search', 'mcp__Notion__search', 'mcp__Notion__fetch'].map(name => ({ name, description: '', mcp: true })) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  expect((await ui.findAll({ type: 'Button', key: 'conn-Notion' })).length).toBe(1)
  expect(await ui.find({ type: 'Text', text: /· 3 tools$/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'conn-Claude Ai Notion' })).toBe(undefined)
  await ui.unmount()
})

test('many connectors start folded with the used ones, and Show all opens the list', async ($, on) => {
  const names = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Echo']
  stubEngine(on, { tools: names.map(n => ({ name: `mcp__${n}__run`, description: '', mcp: true })) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  expect(await ui.find({ type: 'Text', text: 'none used yet' })).toBeDefined()
  await $.tool.call({ tool: 'mcp__Beta__run' })
  expect(await ui.find({ type: 'Button', key: 'conn-Beta' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'conn-Alpha' })).toBe(undefined)
  expect((await ui.find({ type: 'Button', key: 'conn-more' }))?.props.label).toBe('Show all 5 ▾')
  await ui.press({ key: 'conn-more' })
  for (const n of names) expect(await ui.find({ type: 'Button', key: `conn-${n}` })).toBeDefined()
  await ui.unmount()
})

test('the details say what each pinned or used skill does', async ($, on) => {
  stubEngine(on, {
    store: { prefs: { pinned: ['review'] } },
    commands: [{ name: 'review', description: 'Use when code is ready: reads the diff and lists bugs', source: 'user' }],
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  expect(await ui.find({ type: 'Text', text: 'every session · When code is ready: reads the diff and lists bugs' })).toBeDefined()
  const p = await pane($, 'usage-skills')
  expect(await p.find({ type: 'Button', key: 'pinned-pick-review' })).toBeDefined()
  await p.unmount()
  await $.tool.call({ tool: 'Skill', skill: 'review' })
  expect(await ui.find({ type: 'Text', text: 'used · When code is ready: reads the diff and lists bugs' })).toBeDefined()
  await ui.unmount()
})

test('a reload or an old chat does not add the same time and cost to today again', async ($, on) => {
  const saved = USAGE.startedAt
  const today = async () => (await $.command.run({ command: 'band', args: 'stats' })).text.split('\n')[0]
  try {
    USAGE.startedAt = Date.now() - 5 * 86400000
    stubEngine(on, { store: { days: {} } })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    expect(await today()).toBe('Today: $0.00 · 0m')
  } finally {
    USAGE.startedAt = saved
  }
})

test('what a chat already banked is remembered across a reload', async ($, on) => {
  stubEngine(on, { store: { days: {}, bankedBy: { t: { usd: 1.25, mins: 42, tools: 0, turns: 0, at: Date.now() } } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run({ command: 'band', args: 'stats' })).text).toContain('Today: $0.25')
})

const dayNow = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

test('what another open session saves at the same moment is not lost', async ($, on) => {
  const live: Record<string, any> = { welcomed: true, days: {}, saved: ['mine'] }
  const hit = new Set<string>()
  stubEngine(on, {
    live,
    onSet: (key, store) => {
      if (hit.has(key)) return
      hit.add(key)
      if (key === 'days') store.days = { [dayNow()]: { usd: 10, mins: 0 } }
      if (key === 'lifetime') store.lifetime = { usd: 100, mins: 5, tools: 7, turns: 3, sessions: 4 }
      if (key === 'bankedBy') store.bankedBy = { other: { usd: 10, mins: 1, tools: 0, turns: 0, at: Date.now() } }
      if (key === 'saved') store.saved = ['mine', 'theirs']
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(live.days[dayNow()].usd).toBe(11.5)
  expect(live.lifetime.usd).toBe(101.5)
  expect(live.lifetime.sessions).toBe(5)
  expect(Object.keys(live.bankedBy).sort()).toEqual(['other', 't'])
  const p = await pane($, 'usage-prompts')
  await p.press({ key: 'sp-del-0' })
  expect(live.saved).toEqual(['theirs'])
  await p.unmount()
})

test('a store that fails halfway never counts the same cost twice', async ($, on) => {
  const live: Record<string, any> = { welcomed: true, days: {} }
  let isBroken = true
  stubEngine(on, {
    live,
    onSet: key => {
      if (isBroken && key === 'lifetime') throw new Error('busy')
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  isBroken = false
  await $.session.measure({ ...USAGE, changed: ['cost'] })
  expect(live.days[dayNow()].usd).toBe(1.5)
})

test('a store that is busy as the session starts is tried again', async ($, on) => {
  const live: Record<string, any> = { welcomed: true, days: {} }
  const failed: Record<string, number> = {}
  stubEngine(on, {
    live,
    onSet: key => {
      failed[key] = (failed[key] ?? 0) + 1
      if (failed[key]! <= 2) throw new Error('Lock file is already being held')
    },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(live.lastLimits).toHaveLength(2)
  expect(live.prefs).toBeDefined()
  expect(live.days[dayNow()].usd).toBe(1.5)
  expect(live.lifetime.usd).toBe(1.5)
})

test('a prompt pasted before cockpit was ready still gets its help', async ($, on) => {
  stubEngine(on)
  on('prompt.read', () => ({ value: { text: 'fix the bug in the frontend design of the checkout', cursor: 0 } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'improve' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'hint-frontend-design' })).toBeDefined()
  await ui.unmount()
})

test('months of heavy use keep the saved data small and every pane drawing', async ($, on) => {
  const key = (i: number) => new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
  const many = (n: number, f: (i: number) => [string, unknown]) => Object.fromEntries(Array.from({ length: n }, (_, i) => f(i)))
  const live: Record<string, any> = {
    welcomed: true,
    days: many(400, i => [key(i), { usd: 90, mins: 900 }]),
    spend: many(400, i => [key(i), { models: { 'Opus 5.5': 90 }, projects: many(40, j => [`project-${j}`, 2]), who: { chat: 60, agents: 30 } }]),
    lifetime: { usd: 36000, mins: 360000, tools: 900000, turns: 80000, sessions: 4000 },
    records: { mins: 5000, usd: 900, tools: 9000 },
    bankedBy: many(400, i => [`s${i}.jsonl`, { usd: 9, mins: 60, tools: 90, turns: 9, at: Date.now() - i * 1000 }]),
  }
  live.bankedBy.t = { usd: 1, mins: 40, tools: 0, turns: 0, at: Date.now(), agents: many(3000, i => [`agent-${i}-abcdef`, 1.25]) }
  stubEngine(on, { live })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (let i = 0; i < 300; i++) await $.tool.call({ tool: 'Edit', file_path: `/a/file-${i}.ts`, old_string: 'x', new_string: 'y' })
  await $.session.measure({ ...USAGE, changed: ['cost'] })
  expect(Object.keys(live.days).length).toBe(60)
  expect(Object.keys(live.spend).length).toBe(60)
  expect(Object.keys(live.bankedBy).length).toBe(200)
  expect(Object.keys(live.bankedBy.t.agents).length).toBe(30)
  expect(live.lifetime.usd).toBe(36000.5)
  expect(JSON.stringify(live).length).toBeLessThan(300_000)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'toggle' })).toBeDefined()
  await ui.unmount()
  for (const id of ['usage-insights', 'usage-recap', 'usage-changes', 'usage-details', 'usage-agents']) {
    const p = await pane($, id)
    expect((await p.findAll({ type: 'Text' })).length).toBeGreaterThan(0)
    await p.unmount()
  }
})

test('Improve stands first on its line, so a late suggestion does not move it', async ($, on) => {
  stubEngine(on)
  on('prompt.edit', () => ({ text: 'fix the bug in the frontend design of the checkout', cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const keys = (await ui.findAll({ type: 'Button' })).map(b => b.key)
  expect(keys).toContain('hint-frontend-design')
  expect(keys.indexOf('improve')).toBeLessThan(keys.indexOf('hint-frontend-design'))
  await ui.unmount()
})

test('a terminal row never holds more letters than it has columns', async ($, on) => {
  const soon = (d: number) => new Date(Date.now() + d * 86400000).toISOString()
  const saved = USAGE.rateLimits
  USAGE.rateLimits = [
    { kind: 'five_hour', percentUsed: 71, resetsAt: soon(0.1) },
    { kind: 'seven_day', percentUsed: 6, resetsAt: soon(6.7) },
  ]
  try {
    stubEngine(on)
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
    for (const bodyColumns of [100, 110, 120, 130]) {
      const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns } })
      const row = await ui.find({ type: 'Box', key: 'row' })
      expect(row?.text.length).toBeGreaterThan(20)
      expect(row!.text.length).toBeLessThanOrEqual(bodyColumns - 6)
      await ui.unmount()
    }
  } finally {
    USAGE.rateLimits = saved
  }
})

test('context is measured against the size Claude Code compacts at', async ($, on) => {
  stubEngine(on, { context: { percent: 10, tokens: 100000, window: 1000000, breakdown: { rawMaxTokens: 400000 } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '25%' })).toBeDefined()
  await ui.press({ key: 'toggle' })
  expect(await ui.find({ type: 'Text', text: /of 400k tokens/ })).toBeDefined()
  await ui.unmount()
})

// Ends two replies at 85% context; returns how often the band compacted.
async function compactsAt85($, on, prefs: object, seed: object = {}, end: object = {}, isBroken = false) {
  let count = 0
  stubEngine(on, { store: { prefs }, context: { percent: 85, tokens: 170000, window: 200000 }, ownClock: true, ...seed })
  const clock = mock.clock(on, { now: Date.now() })
  on('session.compact', () => {
    count++
    if (isBroken) throw new Error('no summary')
    return { messages: [{ role: 'user', text: 'a summary', toolUses: [] }] }
  })
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const turnId of ['t1', 't2']) {
    await $.turn.complete({ turnId, durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false, ...end })
    await clock.advance(2000)
  }
  return count
}

test('the context meter drops after a typed /compact', async ($, on) => {
  const context = { percent: 85, tokens: 170000, window: 200000 }
  stubEngine(on, { context, ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  on('session.compact', () => ({ messages: [{ role: 'user', text: 'a summary', toolUses: [] }] }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '85%' })).toBeDefined()
  Object.assign(context, { percent: 5, tokens: 10000 })
  await $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'hi', toolUses: [] }] })
  await clock.advance(2000)
  await clock.settle()
  expect((await ui.find({ type: 'Text', text: /^\d+%$/ }))?.text).toBe('5%')
  await ui.unmount()
})

test("a rule such as don't touch is told again after every compact", async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true, days: {}, prefs: { ...DEFAULT_PREFS, autoCompact: 80 } }
  const toasts: string[] = []
  const notes: string[] = []
  stubEngine(on, { live, toasts, ownClock: true, context: { percent: 85, tokens: 170000, window: 200000 } })
  const clock = mock.clock(on, { now: Date.now() })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('session.append', (_, e, next) => (notes.push(e.message.content[0].text), next(e)))
  on('session.compact', () => ({ messages: [{ role: 'user', text: 'a summary', toolUses: [] }] }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const compact = async (more: object = {}) => {
    await $.session.compact({ trigger: 'auto', messages: [{ role: 'user', text: 'hi', toolUses: [] }], ...more })
    await clock.advance(2000)
    await clock.settle()
  }
  await compact()
  expect(notes).toEqual([])
  await $.prompt.submit({ text: "Fix the login form. Don't touch config.json." })
  await compact()
  await compact({ agentId: 'a1' })
  await compact({ trigger: 'precompute' })
  expect(notes).toHaveLength(1)
  expect(notes[0]).toMatch(/- Don't touch config\.json\.\n/)
  expect(toasts.at(-1)).toMatch(/told your rule again/)
  // The compact cockpit runs itself tells them too, once.
  await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  await clock.advance(3000)
  await clock.settle()
  expect(notes).toHaveLength(2)
  expect(toasts.at(-1)).toMatch(/^Compacted\. Claude is told your rule again .*Turn this off/)
  // Kept in memory only.
  expect(JSON.stringify(live)).not.toMatch(/config\.json/)
  expect((await $.command.run({ command: 'band', args: 'rules' })).text).toMatch(/Don't touch config\.json/)
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.press({ key: 'set-rules' })
  await p.unmount()
  await compact()
  expect(notes).toHaveLength(2)
  expect((await $.command.run({ command: 'band', args: 'rules' })).text).toMatch(/is off/)
  await $.command.run({ command: 'band', args: 'rules clear' })
  expect((await $.command.run({ command: 'band', args: 'rules' })).text).toMatch(/^No rules/)
})

test('a custom amount under one is one, not off', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true, days: {} }
  stubEngine(on, { live })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-agentalert', value: 'custom' })
  await p.input({ key: 'set-agentalert-custom', text: '0.25' })
  expect((live.prefs as { agentAlert: number }).agentAlert).toBe(1)
  await p.unmount()
})

test('agents that cost a lot speak up while they work, and again at double', async ($, on) => {
  const agent = (id: string, description: string, cost: number) => ({ id, description, type: 'Explore', status: 'running', startTime: Date.now(), cost: { usd: cost } })
  const list = [agent('a1', 'Find the config', 1.5), agent('a2', 'Read the logs', 0.2)]
  const toasts: string[] = []
  stubEngine(on, { agents: list, toasts, ownClock: true })
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const said = () => toasts.filter(t => t.includes('helper agent')).length
  const tick = () => $.turn.complete({ turnId: 't1', agentId: 'other', durationMs: 10, reason: 'answer', answer: '', isAborted: false })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(said()).toBe(0)
  expect(await label(ui, 'agents')).toBe('2 agents')
  list[0]!.cost.usd = 2
  await tick()
  expect(toasts.at(-1)).toMatch(/^2 helper agents have used ~\$2\.20.*Most: Find the config \(~\$2\.00\)/)
  expect(await label(ui, 'agents')).toBe('2 agents ~$2.20')
  list[0]!.cost.usd = 3
  await tick()
  expect(said()).toBe(1)
  list[0]!.cost.usd = 5
  await tick()
  expect(said()).toBe(2)
  await ui.unmount()
})

test('auto-compact is off by default', async ($, on) => {
  expect(await compactsAt85($, on, {})).toBe(0)
})

test('auto-compact runs once past its percent, even when context stays high', async ($, on) => {
  expect(await compactsAt85($, on, { autoCompact: 80 })).toBe(1)
})

test('auto-compact tries a failing compact once, not after every reply', async ($, on) => {
  expect(await compactsAt85($, on, { autoCompact: 80 }, {}, {}, true)).toBe(1)
})

test('auto-compact leaves a chat under its percent alone', async ($, on) => {
  expect(await compactsAt85($, on, { autoCompact: 90 })).toBe(0)
})

test('auto-compact waits while a helper agent works', async ($, on) => {
  const agents = [{ id: 'a1', type: 'Explore', description: 'look', status: 'running', startTime: Date.now() }]
  expect(await compactsAt85($, on, { autoCompact: 80 }, { agents })).toBe(0)
})

test('auto-compact stays out of the way after Esc', async ($, on) => {
  expect(await compactsAt85($, on, { autoCompact: 80 }, {}, { reason: 'aborted', isAborted: true })).toBe(0)
})

test('the card never says none while bypass permissions is on', async ($, on) => {
  stubEngine(on, { permMode: () => 'bypassPermissions' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'toggle' })
  expect((await ui.find({ type: 'Text', text: /no warnings/ }))).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /bypass permissions on/ })).toBeDefined()
  await ui.unmount()
})

test('a hidden bypass warning comes back when the mode changes and returns within one session', async ($, on) => {
  let mode = 'bypassPermissions'
  stubEngine(on, { permMode: () => mode })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'risk-dismiss' })
  expect(await ui.find({ type: 'Text', text: /⚠/ })).toBe(undefined)
  const turn = async (id: string) => {
    await $.turn.start({ text: 'go', turnId: id })
    await $.turn.complete({ turnId: id, durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  }
  mode = 'default'
  await turn('t1')
  mode = 'bypassPermissions'
  await turn('t2')
  expect((await ui.find({ type: 'Text', text: /bypass permissions on/ }))?.text).toBe('⚠ bypass permissions on')
  await ui.unmount()
})

test('every theme keeps red for danger', async () => {
  for (const t of THEME_NAMES) for (const s of ['desktop', 'terminal']) expect(color(t, 'bad', s)).toBe('error')
  expect(THEME_NAMES).toEqual(['default', 'calm', 'teal', 'grape', 'mono'])
  // Named keys only, no hex.
  for (const t of THEME_NAMES) for (const v of Object.values(THEMES[t])) expect(v === undefined || /^[A-Za-z]+$/.test(v)).toBe(true)
})

test('the Mono theme draws a 90% limit in red and a 40% one plain', async ($, on) => {
  stubEngine(on, { store: { prefs: { theme: 'mono' } } })
  USAGE.rateLimits[0].percentUsed = 90
  try {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: '90%' }))?.props.color).toBe('error')
    expect((await ui.find({ type: 'Text', text: '31%' }))?.props.color).toBe(undefined)
    await ui.unmount()
  } finally {
    USAGE.rateLimits[0].percentUsed = 40
  }
})

test('picking a theme in Settings saves it', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { store: { days: {} }, sets })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-look' })
  expect((await p.find({ type: 'Button', key: 'theme-calm' }))?.props.label).toBe('○ Ocean')
  expect((await p.find({ type: 'Button', key: 'theme-default' }))?.props.label).toBe('● Claude')
  await p.press({ key: 'theme-calm' })
  expect(sets.at(-1)?.theme).toBe('calm')
  await p.unmount()
  p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Button', key: 'theme-calm' }))?.props.label).toBe('● Ocean')
  // the folded Look header names the theme, so it can be found without unfolding
  expect(await p.find({ type: 'Text', text: 'Classic style, theme: Ocean, two rows, full labels' })).not.toBe(undefined)
  // one line per theme, each in its own colours
  const colours = async (v: RegExp) => (await p.findAll({ type: 'Text', text: v })).map(x => x.props.color)
  expect(await colours(/^30%$/)).toEqual(THEME_NAMES.map(() => undefined))
  expect(await colours(/^60%$/)).toEqual(THEME_NAMES.map(n => THEMES[n].warn))
  expect(await colours(/^85%$/)).toEqual(THEME_NAMES.map(() => 'error'))
  await p.unmount()
})

test('presets and a bad stored theme never change the theme', async ($, on) => {
  stubEngine(on, { store: { prefs: { theme: 'nonsense', preset: 'custom' } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-look' })
  expect((await p.find({ type: 'Button', key: 'theme-default' }))?.props.label).toBe('● Claude')
  expect(applyPreset({ ...DEFAULT_PREFS, theme: 'mono' }, 'everything').theme).toBe('mono')
  expect(V060_DEFAULTS.theme).toBe('default')
  expect(DEFAULT_PREFS.theme).toBe('default')
  expect(normalizePrefs({ theme: 'nonsense' } as never).theme).toBe('default')
  const { theme: _t, ...old } = DEFAULT_PREFS
  expect(normalizePrefs(old as never).theme).toBe('default')
  await p.unmount()
})

test('a reload without a new session keeps saved settings when a pin is saved', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { sets, store: { prefs: { ...DEFAULT_PREFS, preset: 'custom', isHidden: true, off: ['git'] } } })
  // No session.start: the prefs atom is absent, as after a hot reload with a new shape tag.
  expect((await $.command.run({ command: 'band', args: 'pin frontend-design' })).text).toMatch(/pinned/)
  const saved = sets.at(-1) as { isHidden: boolean; off: string[]; pinned: string[] }
  expect(saved.isHidden).toBe(true)
  expect(saved.off).toEqual(['git'])
  expect(saved.pinned).toContain('frontend-design')
})

test('the default theme draws green, orange and red values', async ($, on) => {
  stubEngine(on, { latest: { cockpit: '99.0.0' } })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  const saved = USAGE.rateLimits
  USAGE.rateLimits = [
    { kind: 'five_hour', percentUsed: 30 },
    { kind: 'seven_day', percentUsed: 70 },
    { kind: 'spend_limit', percentUsed: 90 },
  ]
  try {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    for (const surface of ['desktop', 'terminal'] as const) {
      // The app fills boxes; a terminal draws thin lines.
      const isLine = surface === 'terminal'
      const track = isLine ? 'subtle' : 'promptBorder'
      const ui = await $.ui.mount({ ...BAND, surface })
      expect((await ui.find({ type: 'Text', text: '30%' }))?.props.color).toBe(undefined)
      expect((await ui.find({ type: 'Text', text: '70%' }))?.props.color).toBe('warning')
      expect((await ui.find({ type: 'Text', text: '90%' }))?.props.color).toBe('error')
      const fills = isLine
        ? (await ui.findAll({ type: 'Text', text: /^[━╸]+$/ })).map(b => b.props?.color)
        : (await ui.findAll({ type: 'Box' })).map(b => b.props?.backgroundColor).filter(Boolean)
      expect(fills.filter(c => c === track)).toHaveLength(4)
      expect(fills.filter(c => c !== track).sort()).toEqual(['error', 'success', 'success', 'warning'])
      await ui.unmount()
    }
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    await $.turn.start({ text: 'go', turnId: 't1' })
    expect((await ui.find({ type: 'Text', text: '↑ 1 update' }))?.props.color).toBe('suggestion')
    expect((await ui.find({ type: 'Text', text: /^0:0\d$/ }))?.props.color).toBe('claude')
    await ui.unmount()
  } finally {
    USAGE.rateLimits = saved
  }
})

test('the model chip follows a /model that lands later', async ($, on) => {
  const seed = { model: 'claude-sonnet-5-5' }
  stubEngine(on, seed)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  seed.model = 'claude-opus-5-5'
  await $.session.measure({ ...USAGE, changed: [] })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'model' }))?.props.label).toMatch(/^Opus 5\.5/)
  await ui.unmount()
})

test('a model switch that has to wait says so instead of naming the old model', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { model: 'claude-sonnet-5-5', toasts, ownClock: true })
  mock.clock(on, { now: Date.now() })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'model' })
  await ui.press({ key: 'pick-model-opus' })
  expect(toasts.at(-1)).toMatch(/Switching to Opus/)
  // one click: the row closes as the switch starts
  expect(await ui.find({ type: 'Button', key: 'pick-model-opus' })).toBe(undefined)
  // and the chip shows the pick right away
  expect((await ui.find({ type: 'Button', key: 'model' }))?.props.label).toMatch(/^Opus.*…$/)
  await ui.unmount()
})

test('Improve rewrites the draft for the model in use, and Undo brings it back', async ($, on) => {
  let box = 'fix the login page it is broken'
  const asked: { model: string; system: string }[] = []
  let answer: unknown = { isAnswered: true, text: 'Fix the broken login page.', usage: {} }
  stubEngine(on, { model: 'claude-opus-5-5' })
  on('prompt.edit', () => ({ text: box, cursor: 0 }))
  on('prompt.read', () => ({ value: { text: box, cursor: 0 } }))
  on('prompt.fill', (_, e) => ((box = e.text), { isFilled: true, text: e.text, cursor: 0 }))
  on('model.complete', (_, e) => (asked.push(e), { value: answer }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.prompt.edit({ origin: { kind: 'person' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'x' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'improve' }))?.props.label).toMatch(/^Improve prompt/)
  expect(asked.length).toBe(0)
  await ui.press({ key: 'improve' })
  expect(asked.length).toBe(1)
  expect(asked[0].system).toMatch(/Opus: best on complex/)
  expect(box).toBe('Fix the broken login page.')
  await ui.press({ key: 'improve-undo' })
  expect(box).toBe('fix the login page it is broken')
  // no answer: the text stays
  answer = { isAnswered: false, reason: 'aborted', usage: {} }
  await ui.press({ key: 'improve' })
  expect(box).toBe('fix the login page it is broken')
  expect((await ui.find({ type: 'Button', key: 'improve' }))?.props.label).toMatch(/^Improve prompt/)
  await ui.unmount()
})

test('a refused model switch leaves the chip on the real model', async ($, on) => {
  stubEngine(on, { model: 'claude-sonnet-5-5', refuse: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'model' })
  await ui.press({ key: 'pick-model-fable' })
  expect((await ui.find({ type: 'Button', key: 'model' }))?.props.label).toMatch(/^Sonnet 5\.5(?!.*…)/)
  await ui.unmount()
})

test('the limits chip shows a dash before the first reading', async ($, on) => {
  const saved = USAGE.rateLimits
  USAGE.rateLimits = []
  try {
    stubEngine(on)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: '5h' }))?.text).toBe('5h')
    expect((await ui.find({ type: 'Text', text: '–' }))?.text).toBe('–')
    await ui.unmount()
  } finally {
    USAGE.rateLimits = saved
  }
})

test('settings switches are green when on and plain when off', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Text', text: '●' }))?.props.color).toBe('success')
  expect((await p.find({ type: 'Text', text: '○' }))?.props.color).toBe(undefined)
  expect((await p.find({ type: 'Text', text: '○' }))?.props.dimColor).toBe(true)
  await p.unmount()
})

test('a new session shows the context estimate and the last limits before any reply', async ($, on) => {
  const saved = USAGE.rateLimits
  USAGE.rateLimits = []
  try {
    const lastLimits = [
      { kind: 'five_hour', percent: 63, resetsAt: new Date(Date.now() - 60_000).toISOString() },
      { kind: 'seven_day', percent: 44, resetsAt: new Date(Date.now() + 86_400_000).toISOString() },
    ]
    const context = { window: 200000, breakdown: { rawMaxTokens: 200000, totalTokens: 24000 } }
    stubEngine(on, { store: { lastLimits }, context })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const shown = (await ui.findAll({ type: 'Text', text: /^~?\d+%$/ })).map(x => x.text)
    // The 5h window has reset since, so it starts at 0.
    expect(shown).toEqual(['~12%', '0%', '44%'])
    await ui.press({ key: 'toggle' })
    expect(await ui.find({ type: 'Text', text: /^Limits from your last session/ })).toBeDefined()
    // The first reply brings the real ones.
    USAGE.rateLimits = saved
    await $.session.measure({ ...USAGE, changed: [] })
    expect(await ui.find({ type: 'Text', text: '40%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Limits from your last session/ })).toBe(undefined)
    await ui.unmount()
  } finally {
    USAGE.rateLimits = saved
  }
})

test('a new session measures context against the window last seen for its model', async ($, on) => {
  const live: Record<string, unknown> = {}
  const context: Record<string, unknown> = { tokens: 42000, window: 1000000, breakdown: { model: 'Haiku 5.5', rawMaxTokens: 400000, totalTokens: 42000 } }
  stubEngine(on, { live, context })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(live.lastWindows).toEqual({ 'Haiku 5.5': 400000 })
  // The next session: no reply yet, and Claude Code names the full window.
  delete context.tokens
  context.breakdown = { model: 'Haiku 5.5', rawMaxTokens: 1000000, totalTokens: 40000 }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '10%' })).toBeDefined()
  expect(live.lastWindows).toEqual({ 'Haiku 5.5': 400000 })
  await ui.unmount()
})

test('an account without limits shows none after a reply, whatever was seen before', async ($, on) => {
  const saved = USAGE.rateLimits
  USAGE.rateLimits = []
  try {
    stubEngine(on, { store: { lastLimits: [{ kind: 'seven_day', percent: 44 }] } })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: '44%' })).toBe(undefined)
    await ui.unmount()
  } finally {
    USAGE.rateLimits = saved
  }
})

test('a skill another plugin loads at the start is listed, without reading the chat', async ($, on) => {
  const ran: string[][] = []
  stubEngine(on, { commands: SETUP_SKILLS, run: e => (ran.push(e.argv), { value: { exitCode: 0, stdout: e.argv[0] === 'node' ? '[]' : '', stderr: '' } }) })
  on('classic.SessionStart', () => ({ additionalContext: ['CAVEMAN MODE ACTIVE'] }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.classic.SessionStart({ source: 'startup' })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-skills' })
  expect(await p.find({ type: 'Text', text: /loaded by a plugin/ })).toBeDefined()
  expect(ran.flat().some(x => /jsonl/.test(x))).toBe(false)
  await p.unmount()
})

test('ask first keeps a refusal from elsewhere, and leaves other calls alone', async ($, on) => {
  stubEngine(on, { live: { welcomed: true, days: {}, prefs: { riskAsk: true } } })
  let answer: unknown = { decision: 'allow' }
  on('tool.check', () => answer)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const check = (command: string) => $.tool.check({ tool: 'Bash', input: { command } })
  expect((await check('ls')).decision).toBe('allow')
  expect((await check('git push --force')).decision).toBe('ask')
  answer = { decision: 'deny', reason: 'not here' }
  expect(await check('git push --force')).toEqual({ decision: 'deny', reason: 'not here' })
})

test('the model chip follows a switch made anywhere, at once', async ($, on) => {
  // Its own clock: the stubbed 30s tick fires at once and would read the stub's model back in.
  stubEngine(on, { model: 'claude-sonnet-5-6', ownClock: true })
  mock.clock(on, { now: Date.now() })
  on('classic.PostModelSwitch', () => ({}))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.classic.PostModelSwitch({ from_model: 'claude-sonnet-5-6', to_model: 'claude-opus-5-6', requested_model: 'opus', source: 'command' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'model' }))?.props.label).toMatch(/^Opus 5\.6/)
  await ui.press({ key: 'model' })
  expect(await ui.find({ type: 'Text', text: /own model label below can keep the old name/ })).toBeDefined()
  await ui.unmount()
})

test('the details card says when there is no limit reading yet', async ($, on) => {
  const saved = USAGE.rateLimits
  USAGE.rateLimits = []
  try {
    stubEngine(on)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    await ui.press({ key: 'toggle' })
    expect(await ui.find({ type: 'Text', text: 'No limits yet. They show after Claude replies.' })).toBeDefined()
    await ui.unmount()
  } finally {
    USAGE.rateLimits = saved
  }
})

test('a band loaded mid-session picks up the limits after the next reply', async ($, on) => {
  const saved = USAGE.rateLimits
  USAGE.rateLimits = []
  try {
    stubEngine(on)
    on('turn.start', (_, e) => ({ turnId: e.turnId }))
    on('turn.complete', () => ({ text: '' }))
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    USAGE.rateLimits = saved
    await $.turn.start({ text: 'hi', turnId: 't1' })
    await $.turn.complete({ turnId: 't1', durationMs: 1000, reason: 'answer', answer: 'hello', isAborted: false })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: '40%' }))?.text).toBe('40%')
    await ui.unmount()
  } finally {
    USAGE.rateLimits = saved
  }
})

test('Remind after takes a ready number or your own', async ($, on) => {
  const sets: unknown[] = []
  stubEngine(on, { store: { prefs: { breakReminder: true } }, sets })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-breakmin', value: '60' })
  expect(sets.at(-1)?.breakMinutes).toBe(60)
  await p.select({ key: 'set-breakmin', value: 'custom' })
  await p.input({ key: 'set-breakmin-custom', text: '25' })
  expect(sets.at(-1)?.breakMinutes).toBe(25)
  const options = (await p.find({ type: 'Select', key: 'set-breakmin' }))?.props.options.map(o => o.label)
  expect(options).toContain('25 min (custom)')
  expect(options).toContain('Custom…')
  await p.unmount()
})

test('the band uses words, not emoji, and hides zero counts', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: [] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: 'Session' }))?.text).toBe('Session')
  expect((await ui.find({ type: 'Text', text: 'Cost' }))?.text).toBe('Cost')
  expect(await ui.find({ type: 'Text', text: 'Tools' })).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /[⏳⏱💬🔧📝⚡🔥]/ })).toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'buddy' })).toBe(undefined)
  await ui.unmount()
})

test('Custom swaps the list for a field in the same place, and ✕ swaps back', async ($, on) => {
  stubEngine(on, { store: { prefs: { breakReminder: true } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-breakmin', value: 'custom' })
  expect(await p.find({ type: 'Select', key: 'set-breakmin' })).toBe(undefined)
  expect(await p.find({ type: 'Input', key: 'set-breakmin-custom' })).toBeDefined()
  await p.press({ key: 'set-breakmin-cancel' })
  expect(await p.find({ type: 'Select', key: 'set-breakmin' })).toBeDefined()
  await p.unmount()
})

// One test per style: together they mount the band often enough to pass one test's time limit.
for (const style of STYLE_NAMES) {
  test(`the ${style} style draws the context, the limits and the model on every surface`, async ($, on) => {
    const live: Record<string, unknown> = { welcomed: true }
    stubEngine(on, { live })
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const p = await pane($, 'usage-settings')
    await p.press({ key: 'grp-look' })
    if (style !== 'classic') await p.press({ key: `set-style-${style}` })
    expect((await p.find({ type: 'Button', key: `set-style-${style}` }))?.props.label).toMatch(/^●/)
    expect(await p.find({ type: 'Text', text: new RegExp(STYLE_HELP[style].slice(0, 20)) })).not.toBe(undefined)
    await p.unmount()
    if (style !== 'classic') expect((live.prefs as { style: string }).style).toBe(style)
    for (const [surface, bodyColumns] of [['terminal', 120], ['terminal', 40], ['desktop', 120], ['desktop', 40], ['vscode', 80], ['mobile', 80]] as const) {
      const ui = await $.ui.mount({ ...BAND, surface, props: { ...BAND.props, bodyColumns } })
      const all = (await ui.findAll({ type: 'Text' })).map(x => x.text).join(' ')
      expect(all).toContain(style === 'quiet' ? 'All clear' : style === 'fuel' ? '69% left' : '31%')
      expect(all).toContain(style === 'quiet' ? 'resets in' : style === 'fuel' ? '60% left' : '40%')
      expect((await ui.find({ type: 'Button', key: 'toggle' }))?.props.label).toBe('▸')
      await ui.unmount()
    }
  })
}

test('Instruments keeps a risk warning on screen and Instruments names its frames', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true, prefs: { style: 'panel', off: [], preset: 'everything' } }
  stubEngine(on, { live })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git push --force' })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', key: 'more' })).not.toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'risk-dismiss' })).not.toBe(undefined)
  for (const name of [' Context ', ' 5h ', ' Risk ']) expect(await ui.find({ type: 'Text', text: name })).not.toBe(undefined)
  await ui.unmount()
})

test('a limit in the red is not pushed out by a risk warning in a thin terminal', async ($, on) => {
  stubEngine(on, { store: { prefs: { style: 'panel', off: [] } } })
  USAGE.rateLimits[0].percentUsed = 90
  try {
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
    await $.tool.call({ tool: 'Bash', command: 'git push --force' })
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, bodyColumns: 80 } })
    expect(await ui.find({ type: 'Text', text: '90%' })).not.toBe(undefined)
    expect(await ui.find({ type: 'Button', key: 'risk-dismiss' })).not.toBe(undefined)
    await ui.unmount()
  } finally {
    USAGE.rateLimits[0].percentUsed = 40
  }
})

test('the Quiet style shows only what needs you, and still watches limits whose chip is off', async ($, on) => {
  stubEngine(on, { store: { prefs: { style: 'quiet', off: ['limits', 'context', 'risk'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: '31%' })).toBe(undefined)
  await ui.unmount()
  USAGE.rateLimits[0].percentUsed = 90
  try {
    await $.session.measure({ ...USAGE, changed: ['rateLimits'] } as never)
    ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const all = (await ui.findAll({ type: 'Text' })).map(x => x.text).join(' ')
    expect(all).toContain('90%')
    expect(all).not.toContain('All clear')
    expect(all).not.toContain('31%')
    await ui.unmount()
  } finally {
    USAGE.rateLimits[0].percentUsed = 40
  }
})

test('a theme colours Settings, the details card and the model chip, not just the meters', async ($, on) => {
  stubEngine(on, { store: { prefs: { theme: 'grape' } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  expect((await p.find({ type: 'Text', text: 'On the band' }))?.props.color).toBe(THEMES.grape.accent)
  expect((await p.find({ type: 'Text', text: '●' }))?.props.color).toBe(THEMES.grape.good)
  await p.unmount()
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Opus 5\.5/ }))?.props.color).toBe(THEMES.grape.accent)
  expect((await ui.find({ type: 'Text', text: '31%' }))?.props.color).toBe(undefined)
  await ui.unmount()
})

test('after a reload with no session start, the band reads the session itself', async ($, on) => {
  stubEngine(on, { ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.unmount()
  await clock.settle()
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: '5h' }))?.text).toBe('5h')
  await ui.unmount()
})

test('Settings opens one group at a time and keeps an open Custom field', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-help' })
  await p.press({ key: 'grp-risk' })
  expect(await p.find({ type: 'Button', key: 'set-risk-discards changes' })).toBeDefined()
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-ctx', value: 'custom' })
  await p.press({ key: 'grp-look' })
  expect((await p.find({ type: 'Button', key: 'grp-alerts' }))?.props.label).toBe('▸ Alerts')
  expect((await p.find({ type: 'Button', key: 'grp-look' }))?.props.label).toBe('▾ Look')
  expect(await p.find({ type: 'Button', key: 'set-card-today' })).toBeDefined()
  expect(await p.find({ type: 'Text', text: CHIP_HELP.risk })).toBeDefined()
  await p.press({ key: 'grp-alerts' })
  expect(await p.find({ type: 'Input', key: 'set-ctx-custom' })).toBeDefined()
  await p.press({ key: 'grp-alerts' })
  expect(await p.find({ type: 'Input', key: 'set-ctx-custom' })).toBe(undefined)
  await p.unmount()
})

test('the band, card and Settings draw at every width', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: [] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const bodyColumns of [40, 60, 80, 120]) {
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns } })
    expect(await ui.find({ type: 'Text', text: bodyColumns < 46 ? 'Ctx' : 'Context' })).toBeDefined()
    await ui.press({ key: 'model' })
    expect((await ui.find({ type: 'Box', key: 'picker-efforts' }))?.props.flexWrap).toBe('wrap')
    await ui.press({ key: 'model' })
    await ui.press({ key: 'toggle' })
    expect((await ui.find({ type: 'Box', key: 'd-changes' }))?.props.flexWrap).toBe('wrap')
    expect(await ui.find({ type: 'Button', key: 'settings' })).toBeDefined()
    await ui.press({ key: 'toggle' })
    await ui.unmount()
    const p = await $.ui.mount({ plugin: 'cockpit', component: 'Pane', requestId: 'usage-settings', surface: 'desktop', props: { ...PANE, bodyColumns } })
    await p.press({ key: 'grp-look' })
    expect((await p.findAll({ type: 'Text', text: 'Room left' })).length).toBe(bodyColumns < 50 ? 0 : THEME_NAMES.length)
    await p.press({ key: 'grp-look' })
    await p.unmount()
  }
})

test('empty panes say so the same way', async ($, on) => {
  stubEngine(on, { store: { saved: [] } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const [id, text] of [['usage-changes', 'No changes yet.'], ['usage-prompts', 'No saved prompts yet.'], ['usage-recap', 'No task list yet.']]) {
    const p = await pane($, id)
    expect((await p.find({ type: 'Text', text }))?.props).toMatchObject({ size: 'caption', dimColor: true })
    await p.unmount()
  }
})

test('limits show when they reset and how far ahead of pace, except with short labels', async ($, on) => {
  stubEngine(on)
  const five = USAGE.rateLimits[0]
  const was = { ...five }
  // 2 of 5 hours gone (40%), 55% used.
  Object.assign(five, { percentUsed: 55, resetsAt: new Date(Date.now() + 3 * 3600000 + 30000).toISOString() })
  try {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: /^resets/ }))?.text).toMatch(/^resets (3h 0m|2h 59m)$/)
    expect((await ui.find({ type: 'Text', text: /% ahead$/ }))?.text).toBe('15% ahead')
    const p = await pane($, 'usage-settings')
    await p.press({ key: 'grp-look' })
    await p.press({ key: 'set-compact' })
    await p.unmount()
    expect(await ui.find({ type: 'Text', text: /^resets/ })).toBe(undefined)
    await ui.unmount()
  } finally {
    Object.assign(five, was)
  }
})

test('a cold cache says how much the next reply rereads', async ($, on) => {
  stubEngine(on)
  const usage = USAGE as Record<string, unknown>
  usage.promptCache = { isWarm: false, ttl: '1h' }
  try {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: /^cold/ }))?.text).toBe('cold, rereads 62k')
    await ui.unmount()
  } finally {
    delete usage.promptCache
  }
})

test('the cost chip adds what the last prompt cost', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: [] } } })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  try {
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.turn.start({ text: 'go', turnId: 't1' })
    USAGE.cost.usd = 1.75
    await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: /last \$/ }))?.text).toMatch(/ · last \$0\.25$/)
    // The cost is the whole chat's and the prompts only those since it was opened, so no cost per prompt.
    await ui.press({ key: 'toggle' })
    expect((await ui.find({ type: 'Text', text: /last prompt \$/ }))?.text).toMatch(/^last prompt \$0\.25( · \$\d+\.\d{2}\/h)?$/)
    await ui.unmount()
  } finally {
    USAGE.cost.usd = 1.5
  }
})

test('Ask first holds a risky command, and only when it is on and the warning is on', async ($, on) => {
  stubEngine(on, { store: { prefs: { ...DEFAULT_PREFS } } })
  let core = 'allow'
  on('tool.check', () => ({ decision: core }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const check = async (command: string) => (await $.tool.check({ tool: 'Bash', input: { command } })).decision
  expect(await check('git push --force')).toBe('allow')

  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-risk' })
  await p.press({ key: 'set-ask' })
  await p.unmount()
  const held = await $.tool.check({ tool: 'Bash', input: { command: 'git push --force' } })
  expect(held.decision).toBe('ask')
  expect(held.reason).toMatch(/force push/)
  expect(await check('npm test')).toBe('allow')
  expect(await check('git push')).toBe('allow') // its warning is off by default
  core = 'deny'
  expect(await check('git push --force')).toBe('deny')
})

test('the agents chip counts working agents, lists their tasks and hides at zero', async ($, on) => {
  const list = [
    { id: 'a1', description: 'Find the config', type: 'Explore', status: 'running', startTime: Date.now() - 120000, model: 'claude-haiku-5-5', effort: 'low', tokenCount: 50000, contextWindowSize: 200000, cost: { usd: 0.21 } },
    { id: 'a2', description: 'Old work', type: 'Explore', status: 'completed', startTime: 0 },
  ]
  // Its own clock: the stubbed 30s tick fires at once and would read the finished agent back in.
  stubEngine(on, { agents: list, ownClock: true })
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'agents' }))?.props.label).toBe('1 agent')
  const p = await pane($, 'usage-agents')
  expect((await p.find({ type: 'Text', text: 'Find the config' }))?.text).toBe('Find the config')
  expect((await p.find({ type: 'Text', text: /Haiku/ }))?.text).toMatch(/Haiku 5\.5 low · 50k tokens \(25% of its context\) · ~\$0\.21$/)
  // The engine still lists it as running while its last turn completes.
  await $.turn.complete({ turnId: 't9', agentId: 'a1', durationMs: 10, reason: 'answer', answer: 'done', isAborted: false })
  expect(await ui.find({ type: 'Button', key: 'agents' })).toBe(undefined)
  expect((await p.find({ type: 'Text', text: /No agents/ }))?.text).toBe('No agents are working right now.')
  await p.unmount()
  await ui.unmount()
})

const label = async (p, key: string) => (await p.find({ type: 'Button', key }))?.props.label

test('Undo takes back Settings changes one at a time, and a pin made in between stays', async ($, on) => {
  const sets: Record<string, unknown>[] = []
  stubEngine(on, { sets })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  expect(await p.find({ type: 'Button', key: 'undo' })).toBe(undefined)
  await p.press({ key: 'set-chip-git' })
  await p.press({ key: 'preset-everything' })
  await $.command.run({ command: 'band', args: 'pin frontend-design' })
  await p.press({ key: 'undo' })
  expect(await label(p, 'preset-custom')).toBe('● Custom')
  expect(await label(p, 'set-chip-git')).toBe('○ Git')
  await p.press({ key: 'undo' })
  expect(await label(p, 'preset-balanced')).toBe('● Balanced')
  expect(await label(p, 'set-chip-git')).toBe('● Git')
  expect(await p.find({ type: 'Button', key: 'undo' })).toBe(undefined)
  expect((await $.command.run({ command: 'band', args: 'pin' })).text).toContain('/frontend-design')
  await p.unmount()
})

test('a change keeps what another open session saved', async ($, on) => {
  const sets: Record<string, unknown>[] = []
  const live: Record<string, unknown> = { welcomed: true, prefs: { ...DEFAULT_PREFS } }
  stubEngine(on, { sets, live })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  live.prefs = { ...DEFAULT_PREFS, pinned: ['frontend-design'], theme: 'mono' }
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'set-chip-git' })
  expect(sets.at(-1)).toMatchObject({ pinned: ['frontend-design'], theme: 'mono' })
  await p.unmount()
})

test('off here keeps the pin, and removing the pin keeps the skill on here', async ($, on) => {
  const live: Record<string, unknown> = { welcomed: true, prefs: { pinned: ['frontend-design'] } }
  const pins = () => (live.prefs as { pinned: string[] }).pinned
  stubEngine(on, { live })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-skills' })
  await p.press({ key: 'set-here-frontend-design' })
  expect(await label(p, 'set-here-frontend-design')).toBe('○ Off in this session')
  expect(pins()).toEqual(['frontend-design'])
  await p.press({ key: 'set-here-frontend-design' })
  await p.press({ key: 'sk-pin-frontend-design' })
  expect(pins()).toEqual([])
  expect(await label(p, 'set-here-frontend-design')).toBe('● On in this session')
  // Off and unpinned: the row still stays, so either can be undone.
  await p.press({ key: 'set-here-frontend-design' })
  expect(await label(p, 'sk-pin-frontend-design')).toBe('+ Pin for every session')
  await p.unmount()
})

test('a skill CLAUDE.md says not to use is not listed, and your own skill wins over a plugin one', async ($, on) => {
  stubEngine(on, {
    commands: [
      { name: 'terse', description: 'mine', source: 'user' },
      { name: 'terse:terse', description: 'the plugin one', source: 'plugin', plugin: 'terse' },
      { name: 'loud', description: '', source: 'user' },
    ],
    run: e =>
      e.argv[0] === 'node' && e.argv[2]?.includes('CLAUDE_CONFIG_DIR')
        ? { value: { exitCode: 0, stdout: JSON.stringify([{ src: 'CLAUDE.md', text: "Hebrew: use the terse skill. Don't use the loud skill." }]), stderr: '' } }
        : { value: { exitCode: 0, stdout: '', stderr: '' } },
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-skills' })
  expect(await p.find({ type: 'Button', key: 'set-here-terse' })).toBeDefined()
  expect(await p.find({ type: 'Button', key: 'set-here-terse:terse' })).toBe(undefined)
  expect(await p.find({ type: 'Button', key: 'set-here-loud' })).toBe(undefined)
  await p.unmount()
})

test("a background task's notification is not the person's prompt", async ($, on) => {
  stubEngine(on)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'git push --force origin main' })
  await $.prompt.submit({ text: 'task done', origin: { kind: 'task-notification' } })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /force push/ })).toBeDefined()
  await $.prompt.submit({ text: 'go on', origin: { kind: 'composer' } })
  expect(await ui.find({ type: 'Text', text: /force push/ })).toBe(undefined)
  await ui.unmount()
})

test('a skill picked in the Skills pane goes in front of what is typed', async ($, on) => {
  let box = 'build a landing page'
  stubEngine(on)
  on('prompt.read', () => ({ value: { text: box, cursor: 0 } }))
  on('prompt.fill', (_, e) => ((box = e.text), { isFilled: true, text: e.text, cursor: 0 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-skills')
  for (const _ of [1, 2]) await p.press({ key: 'pick-frontend-design' })
  expect(box).toBe('/frontend-design build a landing page')
  await p.unmount()
})

test('the context alert comes back after a compact', async ($, on) => {
  const toasts: string[] = []
  const context = { percent: 90, tokens: 180000, window: 200000 }
  stubEngine(on, { toasts, context })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const percent of [91, 10, 92, 93]) await $.session.measure({ ...USAGE, context: { ...context, percent }, changed: [] })
  expect(toasts.filter(x => x.startsWith('Context is at') || x.startsWith('Context is 9')).length).toBe(2)
})

test('one file outside the repository does not hide the line counts of the rest', async ($, on) => {
  const run = (e: { argv: string[] }) =>
    !e.argv.includes('--numstat') ? undefined
      : { value: e.argv.includes('--') ? { exitCode: 128, stdout: '', stderr: 'outside repository' } : { exitCode: 0, stdout: '7\t2\tsrc/app.ts\n', stderr: '' } }
  stubEngine(on, { run })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' })
  for (const file_path of ['/repo/src/app.ts', '/home/me/plan.md']) await $.tool.call({ tool: 'Edit', file_path, old_string: 'a', new_string: 'b' })
  await $.turn.complete({ turnId: 't1', durationMs: 5000, reason: 'answer', answer: 'done', isAborted: false })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await label(ui, 'changes')).toBe('Changed 2 files +7 −2')
  await ui.unmount()
})

test('the Compact button says why it could not compact', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { toasts, context: { percent: 85, tokens: 170000, window: 200000 } })
  on('session.compact', () => { throw new Error('a turn is running') })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'compact' })
  expect(toasts.at(-1)).toMatch(/Could not compact/)
  await ui.unmount()
})

test('an update check without a connection is not remembered as done', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { toasts })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-updates')
  expect(await p.find({ type: 'Text', text: /Could not reach/ })).toBeDefined()
  await p.press({ key: 'upd-check' })
  expect(toasts.at(-1)).toMatch(/Could not reach/)
  await p.unmount()
})

test('/band pin refuses a skill that does not exist', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect((await $.command.run({ command: 'band', args: 'pin nope' })).text).toMatch(/No skill is called nope/)
})

test('Undo brings back what Back to defaults reset, the ask-first switch included', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'], riskAsk: true, theme: 'grape' } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-risk' })
  await p.press({ key: 'set-defaults' })
  await p.press({ key: 'set-defaults' })
  expect(await label(p, 'set-ask')).toBe('○ Ask me before these run')
  await p.press({ key: 'undo' })
  expect(await label(p, 'set-ask')).toBe('● Ask me before these run')
  expect(await label(p, 'set-chip-git')).toBe('○ Git')
  await p.unmount()
})

test('Custom brings back your own arrangement after a preset, also in a later session', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['git'], rows: 1 } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let p = await pane($, 'usage-settings')
  await p.press({ key: 'preset-everything' })
  expect(await label(p, 'preset-custom')).toBe('○ Custom')
  await p.unmount()
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  p = await pane($, 'usage-settings')
  expect(await label(p, 'set-chip-git')).toBe('● Git')
  await p.press({ key: 'preset-custom' })
  expect(await label(p, 'preset-custom')).toBe('● Custom')
  expect(await label(p, 'set-chip-git')).toBe('○ Git')
  await p.unmount()
})

test('a kept arrangement that is damaged reads as safe values', () => {
  expect(normalizePrefs({ custom: { off: ['git', 'nope'], rows: 9, suggest: 'x' } }).custom).toEqual({
    off: ['git', 'weather', 'pet'], rows: 2, cardOff: [], suggest: true, promptHints: true, modelHint: true,
  })
  expect(normalizePrefs({ custom: 'x' }).custom).toBe(null)
})

test('Settings says which chips are on with nothing to show', async ($, on) => {
  stubEngine(on, { store: { prefs: { off: ['updates'] } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  const line = (await p.find({ type: 'Text', text: /^On, but nothing to show/ }))?.text
  expect(line).toMatch(/Risk, Changes, Tasks, Agents/)
  expect(line).not.toMatch(/Git|Updates|Context/)
  await p.unmount()
})

test('skill search keeps the space you type and says when nothing matches', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-skills' })
  await p.input({ key: 'pin-find', text: 'Front ', kind: 'change' })
  expect((await p.find({ type: 'Input', key: 'pin-find' }))?.props.value).toBe('Front ')
  expect(await p.find({ type: 'Button', key: 'sk-pin-frontend-design' })).toBeDefined()
  await p.input({ key: 'pin-find', text: 'zzz', kind: 'change' })
  expect(await p.find({ type: 'Text', text: 'No other skill matches “zzz”.' })).toBeDefined()
  await p.unmount()
})

test('an empty custom number is refused, not read as zero', async ($, on) => {
  stubEngine(on, { store: { prefs: { budget: 20 } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-budget', value: 'custom' })
  await p.input({ key: 'set-budget-custom', text: '' })
  expect((await p.find({ type: 'Input', key: 'set-budget-custom' }))?.props.value).toBe('20')
  await p.unmount()
})

test('a raised budget warns again on the same day', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { store: { prefs: { budget: 5 } }, toasts })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const measure = (usd: number) => $.session.measure({ ...USAGE, cost: { usd } })
  await measure(5.5)
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-alerts' })
  await p.select({ key: 'set-budget', value: '10' })
  await measure(10.5)
  expect(toasts.filter(t => t.includes('Daily budget reached'))).toHaveLength(2)
  await p.unmount()
})

test('/band settings <group> opens that group, and an unknown one lists the names', async ($, on) => {
  stubEngine(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'band', args: 'settings risk' })
  const p = await pane($, 'usage-settings')
  expect(await label(p, 'grp-risk')).toBe('▾ Risky commands')
  expect((await $.command.run({ command: 'band', args: 'settings nope' })).text).toContain('alerts, sound, risk, type, auto, extras, look, skills, share')
  await p.unmount()
})

test('bypass turned on during the session shows, though the settings do not say so', async ($, on) => {
  stubEngine(on)
  on('classic.UserPromptSubmit', () => ({}))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const send = (permission_mode: string) => $.classic.UserPromptSubmit({ prompt: 'go', permission_mode })
  expect(await ui.find({ type: 'Text', text: /bypass/ })).toBe(undefined)
  await send('bypassPermissions')
  expect((await ui.find({ type: 'Text', text: /bypass permissions on/ }))?.text).toBe('⚠ bypass permissions on')
  await send('default')
  expect(await ui.find({ type: 'Text', text: /bypass/ })).toBe(undefined)
  await ui.unmount()
})

test('without Node on the computer the band still draws and knows its own version', async ($, on) => {
  stubEngine(on, { latest: { claude: '2.1.353', cockpit: '99.0.0' }, run: e => (e.argv[0] === 'node' ? { deny: 'cannot start node' } : undefined) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '↑ 1 update' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '31%' })).toBeDefined()
  await ui.unmount()
})

test('when only the thinking level differs, the button says just that', async ($, on) => {
  stubEngine(on, { model: 'claude-sonnet-5-6', ownClock: true })
  const clock = mock.clock(on, { now: Date.now() })
  on('prompt.change', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await $.prompt.change({ text: 'the login button is broken on the settings screen', cursor: 0, origin: { kind: 'history' } })
  await clock.advance(500)
  expect((await ui.find({ type: 'Button', key: 'model-use' }))?.props.label).toBe('Set thinking to high')
  await ui.unmount()
})

const ON_ALL = { ...DEFAULT_PREFS, off: [] }
const newTasks = async $ => {
  await $.tool.call({ tool: 'TodoWrite', todos: [{ content: 'Read the code', status: 'completed' }, { content: 'Write the fix', status: 'in_progress' }, { content: 'Test it', status: 'pending' }] })
}

test("Claude's task list draws as a line or as a chip, and goes when it is done", async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await newTasks($)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await label(ui, 'tasks-open')).toBe('1 of 3')
    expect(await ui.find({ type: 'Text', text: 'Write the fix' })).toBeDefined()
    await ui.unmount()
  }
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-extras' })
  await p.press({ key: 'set-tasks-chip' })
  await p.unmount()
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await label(ui, 'tasks-open')).toBe('1 of 3')
  expect(await ui.find({ type: 'Text', text: 'Write the fix' })).toBe(undefined)
  await $.tool.call({ tool: 'TodoWrite', todos: [{ content: 'Test it', status: 'completed' }] })
  expect(await ui.find({ type: 'Button', key: 'tasks-open' })).toBe(undefined)
  await ui.unmount()
})

test('each helper agent gets a line, up to the number picked', async ($, on) => {
  const agent = (id: string, task: string) => ({ id, type: 'Explore', description: task, status: 'running', startTime: Date.now() - 120_000, model: 'claude-sonnet-5-6', tokenCount: 40_000 })
  stubEngine(on, { agents: [agent('a', 'Find the callers'), agent('b', 'Read the tests'), agent('c', 'Check the docs')], store: { prefs: { ...DEFAULT_PREFS, agentLines: 2 } } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: 'Find the callers' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Check the docs' })).toBe(undefined)
  expect(await label(ui, 'agents-more')).toBe('+1 more agent')
  // A busy band still has its Fold button, so the key works.
  expect(await label(ui, 'fold')).toBe('Fold')
  await ui.unmount()
})

test('Fold keeps the essentials and Unfold brings the rest back', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await newTasks($)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Button', key: 'fold' }))?.props.hotkey).toBe('f')
  await ui.press({ key: 'fold' })
  expect(await ui.find({ type: 'Text', text: '31%' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'model' })).toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'tasks-open' })).toBe(undefined)
  await ui.press({ key: 'fold' })
  expect(await ui.find({ type: 'Button', key: 'model' })).toBeDefined()
  await ui.unmount()
})

test('Tidy puts a ✕ beside each chip, and Undo brings a chip back', async ($, on) => {
  stubEngine(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'band', args: 'tidy' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'tidy-off-git' })
  expect(await ui.find({ type: 'Text', text: 'main' })).toBe(undefined)
  await ui.press({ key: 'tidy-undo' })
  expect(await ui.find({ type: 'Text', text: 'main' })).toBeDefined()
  await ui.press({ key: 'tidy-done' })
  expect(await ui.find({ type: 'Button', key: 'tidy-off-git' })).toBe(undefined)
  await ui.unmount()
})

test('a sound plays when Claude waits for an answer, not for a dialog the person opened', async ($, on) => {
  const played: string[] = []
  stubEngine(on, { store: { prefs: { ...DEFAULT_PREFS, soundAsk: true } } })
  on('audio.play', (_, e) => (played.push(e.clip.asset), { value: undefined }))
  on('session.state', (_, e) => ({ status: e.status }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.state({ status: 'waiting', waitingFor: 'dialog open' })
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await new Promise(done => setTimeout(done, 20))
  expect(played).toEqual(['sounds/chime.wav'])
})

test('the weather is asked for only once a town is set', async ($, on) => {
  const fetched: string[] = []
  stubEngine(on, { fetched, store: { prefs: ON_ALL } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(fetched.filter(u => u.includes('open-meteo'))).toEqual([])
  const p = await pane($, 'usage-settings')
  await p.press({ key: 'grp-extras' })
  await p.input({ key: 'set-place', text: 'Nowhere' })
  expect(fetched.filter(u => u.includes('open-meteo'))).toHaveLength(1)
  await p.unmount()
})

test('the pet and its name show, and a click says how it is', async ($, on) => {
  const toasts: string[] = []
  stubEngine(on, { toasts, store: { prefs: { ...DEFAULT_PREFS, off: ['weather'], petKind: 'owl', petName: 'Miso' } } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, bodyColumns: 200 } })
  expect(await ui.find({ type: 'Text', text: '{^.^}' })).toBeDefined()
  await ui.press({ key: 'pet' })
  expect(toasts.at(-1)).toBe('Miso is fine.')
  await ui.unmount()
})

test('the automatic model names the request, and a model picked by hand pauses it', async ($, on) => {
  const sent: unknown[] = []
  stubEngine(on, { store: { prefs: { ...DEFAULT_PREFS, autoModel: true } }, context: { percent: 5, tokens: 10_000, window: 200_000 } })
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.step', async function* (_, e) { sent.push([e.model, e.effort]); return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ask = async () => {
    await $.prompt.submit({ text: 'what is a closure in javascript?' })
    for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'claude-opus-5-5', effort: 'high', messageCount: 1 })) { /* drained */ }
  }
  await ask()
  expect(sent.at(-1)).toEqual(['haiku', 'low'])
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await label(ui, 'model')).toBe('Haiku · low auto')
  await ui.press({ key: 'model' })
  await ui.press({ key: 'pick-model-opus' })
  await ask()
  expect(sent.at(-1)).toEqual(['claude-opus-5-5', 'high'])
  await ui.unmount()
})
