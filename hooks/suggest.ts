// Local, free matching of a prompt draft against skills and connectors.
// No model call: it runs on every keystroke and must cost no tokens.

import type { SkillEntry } from '../types'

export type Suggestion = { kind: 'skill' | 'connector'; name: string; score: number }

/** What each connector is for, and words in a prompt that point at it. */
export const CONNECTOR_INFO: Record<string, { desc: string; words: string[] }> = {
  Supabase: { desc: 'database, SQL, auth', words: ['supabase', 'database', 'sql', 'postgres', 'table', 'schema', 'migration', 'rls', 'מסד', 'טבלה'] },
  Vercel: { desc: 'deploys, domains, logs', words: ['vercel', 'deploy', 'deployment', 'production', 'prod', 'domain', 'preview', 'פריסה', 'דיפלוי', 'לייב'] },
  Firecrawl: { desc: 'web search, scraping', words: ['firecrawl', 'scrape', 'crawl', 'website', 'search', 'research', 'url', 'web', 'חיפוש', 'אתר'] },
  'Google Calendar': { desc: 'events, meetings', words: ['calendar', 'meeting', 'event', 'schedule', 'invite', 'יומן', 'פגישה', 'אירוע'] },
  Graphify: { desc: 'code graph, callers', words: ['graphify', 'callers', 'symbol', 'dependency', 'dependencies', 'impact'] },
  'Claude Docs': { desc: 'shared living docs', words: ['doc', 'document', 'docs', 'writeup', 'מסמך'] },
  Artifacts: { desc: 'publish pages', words: ['artifact', 'publish', 'share', 'page', 'dashboard', 'פרסם', 'דף'] },
  Browser: { desc: 'in-app browser', words: ['browser', 'localhost', 'screenshot', 'navigate', 'click', 'דפדפן'] },
  Chrome: { desc: 'your own Chrome', words: ['chrome', 'logged', 'tab', 'כרום'] },
  'Computer use': { desc: 'desktop apps', words: ['desktop', 'app', 'excel', 'word', 'notepad', 'window'] },
  'Scheduled tasks': { desc: 'run on a timer', words: ['schedule', 'cron', 'every', 'daily', 'remind', 'recurring', 'תזכורת'] },
  Terminal: { desc: 'your terminal tabs', words: ['terminal', 'shell', 'command', 'טרמינל'] },
  'Claude API docs': { desc: 'Claude API reference', words: ['anthropic', 'claude', 'api', 'sdk', 'model'] },
  'Connector registry': { desc: 'find more connectors', words: ['connector', 'integration', 'connect', 'mcp'] },
  Visualize: { desc: 'charts, diagrams', words: ['chart', 'diagram', 'visualize', 'graph', 'plot', 'flowchart', 'תרשים', 'גרף'] },
}

const STOP = new Set(
  'the a an and or for with from into onto this that these those you your yours our use using used when what which who how why can could would should will want need make made please just also more some any all not but have has had are was were been being its it them they then than there here about over under out only very like such each other into via per new add get set run see show let'.split(
    ' ',
  ),
)

/** Everyday verbs that sit in many skill names. Alone they say too little: "write a test" is not about a writing skill. */
const GENERIC = new Set('review write writing plan planning create creating build building test testing update design code data start analyze management using file files'.split(' '))

/** Lowercase words of 3+ letters in any alphabet (2+ in Hebrew), stop words out. */
export const words = (text: string) =>
  (text.toLowerCase().match(/[\u0590-\u05ff]{2,}|\p{L}[\p{L}\p{N}]{2,}/gu) ?? []).filter(w => !STOP.has(w))

type Index = { key: string; docs: { skill: SkillEntry; name: Set<string>; desc: Set<string> }[]; df: Map<string, number> }
let cached: Index | undefined

function indexOf(skills: SkillEntry[]): Index {
  const key = skills.map(s => s.name).join(',')
  if (cached?.key === key) return cached
  const docs = skills.map(skill => ({
    skill,
    name: new Set(words(skill.name.replace(/[-_:]/g, ' '))),
    desc: new Set(words(skill.description)),
  }))
  const df = new Map<string, number>()
  for (const d of docs) for (const w of new Set([...d.name, ...d.desc])) df.set(w, (df.get(w) ?? 0) + 1)
  cached = { key, docs, df }
  return cached
}

/**
 * The best few skills and connectors for a draft. A skill needs its name in the
 * draft, or two rare description words (more for a long description, which shares words with any prompt); words most skills share count for nothing,
 * and an everyday verb in the name ("write", "review") needs a second word with it.
 */
export function suggest(
  draft: string,
  skills: SkillEntry[],
  connectors: string[],
  used: string[] = [],
  max = { skills: 3, connectors: 2 },
): Suggestion[] {
  const text = draft.trim()
  if (text.length < 12 || text.startsWith('/')) return []
  const ws = new Set(words(text))
  if (!ws.size) return []

  const idx = indexOf(skills)
  const common = Math.max(3, skills.length * 0.12)
  const skillHits: Suggestion[] = []
  for (const d of idx.docs) {
    let score = 0
    let descHits = 0
    let nameHits = 0
    for (const w of ws) {
      // A generic word counts like a word from the description, unless it is the whole name.
      if (d.name.has(w) && GENERIC.has(w) && d.name.size > 1) {
        nameHits += 1
        score += 1
      } else if (d.name.has(w)) {
        nameHits += 2
        score += 3
      }
      else if (d.desc.has(w) && (idx.df.get(w) ?? 0) <= common) {
        descHits += 1
        score += 1
      }
    }
    if (nameHits >= 2 || nameHits + descHits >= 2 + Math.floor(d.desc.size / 25)) skillHits.push({ kind: 'skill', name: d.skill.name, score: score + (used.includes(d.skill.name) ? 1 : 0) })
  }
  skillHits.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))

  const connHits: Suggestion[] = []
  for (const name of connectors) {
    const info = CONNECTOR_INFO[name]
    if (!info) continue
    // Hebrew words also match with a prefix letter attached (ה, ב, ל...).
    const score = info.words.filter(w => ws.has(w) || (/[\u0590-\u05ff]/.test(w) && text.includes(w))).length
    if (score > 0) connHits.push({ kind: 'connector', name, score })
  }
  connHits.sort((a, b) => b.score - a.score)

  return [...skillHits.slice(0, max.skills), ...connHits.slice(0, max.connectors)]
}
