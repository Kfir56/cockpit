export type Limit = { kind: string; percent: number; resetsAt?: string }
export type Cache = { isWarm: boolean; expiresAt?: number; ttl: string }
export type Usage = {
  startedAt: number
  context: { percent?: number; tokens?: number; window: number; /** Claude Code's own estimate: no reply has been counted yet. */ isEstimate?: boolean }
  limits: Limit[]
  /** The limits are from an earlier session: this one has had no reply yet. */
  isLimitsOld?: boolean
  usd?: number
  cache?: Cache
}
export type Stats = { turns: number; tools: number; files: string[]; byTool: Record<string, number> }
/** First reading in the current 5h window, for the burn-rate forecast. */
export type Pace = { percent: number; at: number; resetsAt?: string }
/** `fromUsd` is the session cost as the turn began, `lastUsd` what the last finished turn added. */
export type TurnClock = { startedAt?: number; lastMs?: number; fromUsd?: number; lastUsd?: number }
export type Git = { branch: string; added: number; removed: number }
/** What this session has already added to the stored totals. */
export type Banked = { usd: number; mins: number; tools: number; turns: number }
export type Activity = { since: number; last: number; isBreakShown: boolean }

/** Chips the row can show; `/band off <chip>` hides one. */
export type Chip = 'context' | 'limits' | 'model' | 'git' | 'turn' | 'time' | 'counts' | 'cache' | 'streak' | 'cost' | 'modes' | 'changes' | 'risk' | 'updates' | 'agents' | 'tasks' | 'weather' | 'pet'
/** A helper agent at work: its task in a few words, and the kind of agent. */
export type AgentRow = { id: string; task: string; type: string; startedAt: number; model?: string; effort?: string; tokens?: number; window?: number; /** An estimate, at API prices. */ usd?: number }
/** Something that can be updated: what runs now, the newest seen, and the command that updates it. */
export type UpdateItem = { name: string; current: string; latest?: string; command: string; /** Already on this computer: a restart brings it in. */ installed?: string }
/** The last update check: each item, and whether Claude Code is older than the band needs. */
export type Updates = { checkedAt?: number; items: UpdateItem[]; isBelowMinimum: boolean }
/** A reply-style plugin that is on, read from its `~/.claude/.<name>-active` flag. */
/** A plugin mode from its `.<name>-active` flag: `level` is 'off' when the flag is gone. */
export type Mode = { name: string; level: string }
export type FileChange = { path: string; added?: number; removed?: number }
/** `servers` are the MCP server names behind it: two when the same service is connected twice. */
export type Connector = { name: string; tools: number; servers: string[] }
export type SkillEntry = { name: string; description: string; plugin?: string }
/** A plugin many people use that this person lacks. */
export type PopularPlugin = { name: string; installs: number }
/** `pluginsOff` are installed but switched off. */
export type Env = { connectors: Connector[]; plugins: string[]; pluginsOff: string[]; skills: SkillEntry[]; commands: number; mode?: string }
export type Todo = { content: string; status: string; /** Only tasks made with TaskCreate have one. */ id?: string }
export type Prefs = {
  isHidden: boolean
  off: Chip[]
  /** Popups when context or a limit crosses a threshold. */
  alerts: boolean
  ctxAlert: number
  limitAlert: number
  /** Skill and connector suggestions while typing. */
  suggest: boolean
  /** Offer popular plugins the person does not have, when one fits the prompt. */
  popular: boolean
  /** Typing help on one line, with the rest behind a button. */
  oneHint: boolean
  /** Tips when a prompt looks too vague. */
  promptHints: boolean
  /** Popups for records and badges. */
  celebrate: boolean
  breakReminder: boolean
  breakMinutes: number
  /** Daily budget in USD; 0 is off. */
  budget: number
  /** Popup when working helper agents together pass this many USD; 0 is off. */
  agentAlert: number
  /** Repeat the person's "don't touch X" rules to Claude after each compact. */
  keepRules: boolean
  /** Compact by itself after a reply once context passes this percent; 0 is off. */
  autoCompact: number
  /** Short labels (Ctx, Wk) to save room. */
  compact: boolean
  /** How meters draw: a bar with its percent, or the percent alone. */
  meters: 'bar' | 'number'
  /** Most skill and connector suggestions shown at once. */
  maxSkills: number
  maxConnectors: number
  /** Details-card sections turned off. */
  cardOff: CardSection[]
  /** Risk warnings turned off, by label. */
  riskOff: string[]
  /** Ask the person before a risky command runs. */
  riskAsk: boolean
  /** Modes left out of the modes chip, by name. */
  hiddenModes: string[]
  /** Skills Claude is told to load at the start of every session. */
  pinned: string[]
  /** The band's chips in the person's own order; empty is the built-in one. */
  order: Chip[]
  /** From these percents a meter turns orange and red. */
  warnAt: number
  badAt: number
  /** Rows the band may use: 1 puts chips that don't fit behind a +N button. */
  rows: number
  /** Suggest a model and effort level while typing. */
  modelHint: boolean
  /** The preset the chips and typing helpers match; 'custom' once changed by hand. */
  preset: 'minimal' | 'balanced' | 'everything' | 'custom'
  /** Colour theme for the whole mod (band, details card, Settings, panes); red always means danger. */
  theme: 'default' | 'calm' | 'teal' | 'grape' | 'mono'
  /** The shape of the band: how its meters draw and what it shows. The theme colours it. */
  style: 'classic' | 'flight' | 'quiet' | 'rows' | 'panel' | 'fuel' | 'dots' | 'blocks'
  /** Sounds: when Claude waits for an answer, and when it finishes a reply that took at least `soundAfter` seconds. */
  soundAsk: boolean
  soundDone: boolean
  soundAfter: number
  sound: 'chime' | 'bell' | 'drop' | 'voice'
  /** Choose the model for each prompt, among `autoModels`, and the thinking level too. */
  autoModel: boolean
  autoModels: ModelPick['model'][]
  autoEffort: boolean
  /** Claude's task list as a line of its own, or as a chip in the row. */
  tasksAs: 'line' | 'chip'
  /** Lines the band may use for helper agents, one each; 0 is off. */
  agentLines: number
  /** The band folded to its essentials, and the key that does it while the band has the focus ('' for no button). */
  isFolded: boolean
  foldKey: string
  /** The town the weather is for, as typed; empty asks nobody. */
  weatherPlace: string
  weatherUnit: 'c' | 'f'
  petKind: 'cat' | 'dog' | 'bear' | 'owl' | 'robot'
  petName: string
  /** Your own arrangement, kept when a preset replaces it, so Custom brings it back. */
  custom: CustomLook | null
}

export type CustomLook = Pick<Prefs, 'off' | 'rows' | 'cardOff' | 'suggest' | 'promptHints' | 'modelHint'>

export type ModelPick = { model: 'haiku' | 'sonnet' | 'opus'; effort: 'low' | 'medium' | 'high' | 'xhigh'; why: string }
/** What cockpit chose for the turns ahead; a missing part stays as the session has it. */
export type AutoPick = { model?: ModelPick['model']; effort?: ModelPick['effort']; why: string }
/** `asked` is the place and unit it was read for, so a changed setting reads again. */
export type Weather = { asked: string; at: number; name?: string; temp?: number; sky?: string; problem?: string }
export type AutoSkill = { name: string; source: string }

export type CardSection = 'context' | 'limits' | 'cache' | 'session' | 'today' | 'streak' | 'connected'

export type Records = { mins: number; usd: number; tools: number }
export type Lifetime = { usd: number; mins: number; tools: number; turns: number; sessions: number }
export type Day = { usd: number; mins: number }
/** What a day cost, split by model name, by project folder name, and between the main chat and helper agents (`who`, since 0.34.0). */
export type DaySpend = { models: Record<string, number>; projects: Record<string, number>; who?: Record<string, number> }
/** Across-session figures mirrored from $.store for drawing. */
export type Life = {
  todayUsd: number
  todayMins: number
  weekUsd: number
  weekMins: number
  streak: number
  records: Records
  lifetime: Lifetime
  unlocked: string[]
}

declare module 'claude-code' {
  interface PluginState {
    'cockpit': {
      usage: Usage | null
      stats: Stats
      now: number
      isOpen: boolean
      pace: Pace | null
      /** Context % after each measurement, newest last, at most 24. */
      history: number[]
      /** Threshold alerts already shown, as `kind:threshold:resetsAt`. */
      alerted: string[]
      turn: TurnClock
      git: Git | null
      model: string | null
      modes: Mode[]
      /** What this session can reach: connectors, plugins, skills. */
      env: Shaped<Env | null>
      /** Skills run this session, in first-use order. */
      skillsUsed: string[]
      /** Skills and connectors that fit the draft in the prompt box. */
      /** Files the running turn edited. */
      turnFiles: string[]
      /** What the last finished turn changed. */
      lastTurn: FileChange[]
      /** Whether tests ran after the last code change, and how they ended; null before any. */
      tested: 'none' | 'passed' | 'failed' | 'unclear' | null
      /** Saved prompts, mirrored from $.store for drawing. */
      saved: string[]
      /** Risky actions seen since the last prompt. */
      risks: string[]
      /** Warnings the risk ✕ hid, and the permission mode it hid "bypass permissions on" for. */
      riskDismissed: { labels: string[]; mode?: string }
      /** Agents working right now, oldest first. */
      agents: Shaped<AgentRow[]>
      /** Prompts sent this session, newest last, at most 40. */
      promptLog: string[]
      /** What the person said not to do in this chat (`id`), repeated to Claude after a compact. */
      rules: { id: string; list: string[] }
      /** The latest task list Claude kept (TodoWrite or the app's plan). */
      todos: Todo[]
      /** The automatic model choice; paused in this session once the person picks a model by hand. */
      auto: { pick: AutoPick | null; isPaused: boolean }
      /** Whether Claude waits for the person's answer. */
      isWaiting: boolean
      weather: Weather | null
      /** Whether each chip shows a ✕ that takes it off the band. */
      isTidying: boolean
      /** Effort level the last model request used. */
      effortNow: string | null
      /** Whether the chips that did not fit are shown (one-row mode). */
      moreOpen: boolean
      /** Whether Back to defaults was clicked once and waits for a second click. */
      resetArmed: boolean
      /** What each recent Settings click replaced, newest last, for Undo. Empty again when Settings opens. */
      undo: Partial<Prefs>[]
      /** What the person typed in Settings to find a skill to pin. */
      pinQuery: string
      /** Which Settings groups are unfolded (ids: alerts, risk, type, look, skills, help; custom-<key> opens a number field). */
      settingsOpen: string[]
      /** The MCP servers Claude called in this session. */
      serversUsed: string[]
      /** Whether the details list every connector, not only the ones used in this session. */
      connectorsOpen: boolean
      /** Whether the model and effort picker row is open. */
      picker: boolean
      /** The model or effort just picked, shown on the chip until the switch lands. */
      /** The Improve button: working, or the text before and after so it can be undone. */
      improved: { isWorking: boolean; before: string; after: string } | null
      switching: { model?: string; effort?: string } | null
      /** Whether the one-time welcome card shows now. */
      welcome: boolean
      /** Skills something else loads every session (CLAUDE.md, a plugin hook). */
      autoSkills: AutoSkill[]
      /** What plugin hooks told Claude as this session started. In memory only. */
      startContext: string[]
      /** Skills turned on or off for this session only, from Settings. */
      sessionSkills: { on: string[]; off: string[]; told: boolean; wasTold: boolean }
      hints: { draft: string; items: { kind: 'skill' | 'connector'; name: string; score: number }[]; popular?: PopularPlugin }
      /** The popular plugin whose Install button was pressed once. */
      installArmed: string | null
      /** Whether all the typing help shows, not only its first line. */
      hintsOpen: boolean
      prefs: Shaped<Prefs>
      /** Whether prefs were read from the store this load; false after a hot reload. */
      prefsLoaded: Shaped<boolean>
      life: Life | null
      banked: Banked
      isCounted: boolean
      activity: Activity | null
      /** Records already celebrated this session. */
      celebrated: string[]
      /** What can be updated (Claude Code, cockpit), from the last check. */
      updates: Updates | null
      /** The name of the item an update runs for now. */
      updating: string | null
    }
  }
}
