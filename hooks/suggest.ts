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

/** Lowercase words of 3+ letters (Latin or Hebrew), stop words out. */
export const words = (text: string) =>
  (text.toLowerCase().match(/[a-z][a-z0-9]{2,}|[\u0590-\u05ff]{2,}/g) ?? []).filter(w => !STOP.has(w))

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
 * draft, or two rare description words; words most skills share count for nothing.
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
    for (const w of ws) {
      if (d.name.has(w)) score += 3
      else if (d.desc.has(w) && (idx.df.get(w) ?? 0) <= common) {
        descHits += 1
        score += 1
      }
    }
    if (score >= 3 || descHits >= 2) skillHits.push({ kind: 'skill', name: d.skill.name, score: score + (used.includes(d.skill.name) ? 1 : 0) })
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

const CODE_WORDS = /\b(bug|error|crash|fails?|broken|function|component|test|build|page|api|endpoint)\b|באג|שגיאה|נשבר|לא עובד/i
const SPECIFIC = /[\w-]+\.[a-z]{1,5}\b|\/[\w-]+|`[^`]+`|line \d+|:\d+|https?:\/\/|"[^"]{6,}"|error:|exception/i

/**
 * One short tip when a draft looks too vague to act on well, or undefined.
 * Checks only what a person can fix in a few words: a target, a symptom, a goal.
 */
export function vagueTip(draft: string): string | undefined {
  const text = draft.trim()
  if (text.length < 4 || text.startsWith('/')) return undefined
  const n = words(text).length
  if (/^(fix|make|do|change|update|improve)( it| this| that)?[.!?]*$/i.test(text) || /^(תתקן|תשפר|תעשה)( את זה)?[.!?]*$/.test(text)) {
    return 'Say what is wrong and what it should do instead'
  }
  if (CODE_WORDS.test(text) && !SPECIFIC.test(text) && n < 25) {
    return 'Name the file, or paste the exact error, so Claude does not have to guess'
  }
  if (n > 0 && n < 4 && text.length < 30) return 'Add what "done" looks like, so Claude knows when to stop'
  return undefined
}

const BIG = /\b(refactor|rewrite|migrate|build (a|an|the)|from scratch|whole|entire|every|all (the )?files|end[- ]to[- ]end|full app)\b|הכל|מאפס|כל הקבצים/i

/** Whether a draft reads like a long job (many turns and tokens). */
export const isBigJob = (draft: string) => BIG.test(draft) || draft.trim().length > 600

const QUICK = /^(what|which|where|when|who|is|are|does|do|can|how do i|how to|explain|rename|translate|typo|list|show)\b|^(מה|איך|איפה|למה|תסביר|תתרגם)/i
const HARD = /\b(architect\w*|design (a|an|the) [\w ]{0,20}(system|schema|protocol)|race conditions?|deadlock|memory leak|performance|security|vulnerabilit\w*|encrypt\w*|migrat\w*|refactor\w*|debug\w*|investigat\w*|root cause|why (does|is)|concurren\w*|distributed|scal(e|ing|able)|algorithms?|optimi[sz]\w*|trade-?offs?|edge cases?|complex|tricky)\b|ארכיטקטורה|באג מוזר|ביצועים|אבטחה|מורכב|אלגוריתם|תחקור/gi
const DOING = /\b(add|build|create|implement|write|fix|update|change|remove|test|deploy|connect|integrate|support|handle|make sure)\b|תוסיף|תבנה|תכתוב|תתקן|תשנה|תעדכן|תבדוק/gi

const distinct = (text: string, re: RegExp) => new Set((text.match(re) ?? []).map(x => x.toLowerCase())).size

const BUG = /\b(bugs?|errors?|crash\w*|fails?|failing|broken|doesn'?t work|not working)\b|באג|שגיאה|נשבר|לא עובד/i
const SMALL = /\b(typo|rename|wording|spelling)\b|שגיאת כתיב/i

/**
 * A model and effort level that fit a draft, following Anthropic's guidance:
 * Haiku for simple asks, Sonnet for scoped work, Opus for complex work; low for
 * small changes, medium for everyday work, high where edge cases matter. The whole text is scored, so an
 * easy opening does not hide a hard task further down: hard topics, several
 * things to do and length all add up. Undefined for drafts too short to judge.
 */
export function pickModel(draft: string): import('../types').ModelPick | undefined {
  const text = draft.trim()
  if (text.length < 12 || text.startsWith('/')) return undefined
  const n = words(text).length
  const hard = distinct(text, HARD)
  const doing = distinct(text, DOING)
  const score = Math.min(3, hard && hard + 1) + (isBigJob(text) ? 2 : 0) + (doing >= 4 ? 2 : doing >= 3 ? 1 : 0) + (n >= 40 ? 1 : 0)
  if (score >= 4 && hard) return { model: 'opus', effort: 'xhigh', why: 'long, hard job' }
  if (score >= 2) return hard ? { model: 'opus', effort: 'high', why: 'needs deep reasoning' } : { model: 'opus', effort: 'medium', why: 'several steps' }
  // Quick only when every sentence is a question or a small ask.
  const isQuick = text.split(/[.!?\n]+\s*/).filter(x => x.trim()).every(x => QUICK.test(x.trim()))
  if (isQuick && n < 20 && !doing && !CODE_WORDS.test(text)) return { model: 'haiku', effort: 'low', why: 'quick question' }
  if (SMALL.test(text) && n < 12) return { model: 'sonnet', effort: 'low', why: 'small change' }
  if (BUG.test(text)) return { model: 'sonnet', effort: 'high', why: 'bug fix' }
  return { model: 'sonnet', effort: 'medium', why: 'everyday task' }
}
