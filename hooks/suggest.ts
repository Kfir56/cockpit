// Local, free matching of a prompt draft against skills and connectors.
// No model call: it runs on every keystroke and must cost no tokens.

import type { SkillEntry } from '../types'
import { readKind } from './fit'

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
const GENERIC = new Set('review write writing plan planning create creating build building test testing update design code data start analyze management using file files docs report close copy'.split(' '))

/**
 * What people ask for, in English and Hebrew, and the skill names made for it. A draft rarely
 * uses the words of a skill: nobody types "systematic debugging", they type "login is broken".
 */
const DEBUG = /debug|troubleshoot|diagnos(?!ing-superpowers)/
const INTENTS: [ask: RegExp, skill: RegExp][] = [
  [/\b(?:debug|\w+error|stack ?trace|throws?|undefined is not|stuck|nothing happens|off by (?:one|a|\d)|goes? blank|(?:returns?|gives?|get(?:ting)?) (?:an? )?[45]\d\d|keeps (?!the|a)\w+ing|(?:works?|pass(?:es)?) (?:locally|on my)|wrong (?:results?|values?|data|order|total)|(?:doesn.?t|does not|won.?t|not) (?:\w+ )?(?:save|work|load|open|close|respond|update|show up)(?! .*google))\b|לא (?:עובד|מגיב|נשמר|נטען|נפתח)/i, DEBUG],
  [/\b(?:write|add|create|need|missing|improve|increase|has|have|cover)\b[^.\n]{0,35}\b(?:(?<!ab )(?<!usability )tests(?! (?:folder|button|page))|test cases?|coverage|a test(?= (?:for|that)))\b|\btdd\b|(?:תכתו?ב|תוסי[ףפ]|לכתוב|להוסיף)[^.\n]{0,15}(?:בדיקות|טסטים)/i, /test-driven|tdd|testing-strategy|write-tests?|unit-tests?/],
  [/\bcode review\b|\b(?:review|look (?:over|at)|check|go over)\b[^.\n]{0,25}\b(?:(?:my|the|this|our) code|changes|prs?|pull requests?|diff|commits?)\b|\breview (?:the |my |this )?branch\b|\b(?:safe|ready) to merge\b|(?:תבדו?ק|תעבור|תסקור|תסתכל)[^.\n]{0,15}(?:קוד|שינויים)|קוד ריוויו|סקירת קוד/i, /^(?!receiving).*code-review|review-pr|pr-review/],
  [/\breadme\b|\brunbook\b|\b(?:write|update|improve|explain|describe)\b[^.\n]{0,20}\b(?:docs|documentation)\b|\bdocument (?:the|this|our|my|how)\b|תיעוד|תתעד/i, /documentation|readme|write-docs/],
  [/\b(?:make|write|prepare) (?:me )?(?:a|the) plan (?:for|to)\b|\bplan (?:the|a|an(?! usability)|out|how|this|our|my)\b(?!.*\b(?:sprint|campaign|trip|usability|interviews?)\b)|(?:step by step|implementation) plan|\b(?:break|split)\b[^.\n]{0,30}\binto\b[^.\n]{0,12}\b(?:tasks|steps)\b|תכנ[ןנ] (?:את|לי|איך)|לתכנן|תוכנית עבודה/i, /writing-plans|implementation-plan|make-plan/],
  [/\b(?:brainstorm\w*|(?:have|got) an idea|think (?:it|this) through|ideas (?:for|on|about)|(?:some|other|different) ways (?:we|to|i) c?)\b|\bways we could\b|סיעור מוחות|יש לי רעיון|רעיונות ל/i, /brainstorm/],
  [/\b(?:write|write up|draft|create)\b[^.\n]{0,15}\b(?:spec|prd|requirements)\b|(?:תכתו?ב|תכין)[^.\n]{0,12}אפיון/i, /write-spec|\bprd\b|requirements/],
  [/\bsql\b|שאילת/i, /sql|write-query/],
  [/\b(?:bar|line|pie|area|scatter) (?:chart|graph|plot)\b|\b(?:make|draw|plot|create|show|need|want)\b[^.\n]{0,20}\b(?:chart|graph|plot)s?\b(?! (?:icon|button|page))|\bvisuali[sz]e\b|תרשים|(?:תעשה|תכין|תצייר|תיצור)[^.\n]{0,10}גרף/i, /create-viz|dataviz|data-visuali[sz]ation|charts?\b/],
  [/\b(?:build|make|create|design|need|want|new)\b[^.\n]{0,25}\bdashboards?\b(?! (?:link|button|icon|page|title))|דשבורד/i, /dashboard/],
  [/\b(?:spreadsheets?|excel|pivot|xlsx|csv|(?:add|fix|write) (?:a |the )?formulas?|(?:budget|google) sheet)\b|אקסל|גיליון/i, /xlsx|excel|spreadsheet/],
  [/\b(?:powerpoint|presentation|slides|slide deck|pptx)\b|\b(?:make|create|build|prepare) (?:a|the|my) (?:pitch |slide )?deck\b|מצגת|שקפים/i, /pptx|powerpoint|slides/],
  [/(?<!\.)\bpdfs?\b/i, /pdf/],
  [/\b(?:word (?:doc|document|file)|docx)\b|מסמך וורד|קובץ וורד/i, /docx/],
  [/\b(?:accessib\w+|a11y|wcag|screen readers?|blind (?:people|users?)|keyboard[- ]only|(?:with|by) (?:a |the )?keyboard only)\b|נגישות/i, /accessib|a11y/],
  [/\bseo\b|\b(?:on|in) google\b(?! (?:docs?|sheets?|drive|slides|calendar|cloud))|קידום אתרים|בגוגל/i, /seo/],
  [/\b(?:write|draft|create|prepare)\b[^.\n]{0,20}\b(?:blog|social media|linkedin|tweets?|press release|case study)\b|פוסט|כתבה לבלוג/i, /content-creation|draft-content|blog|copywriting/],
  [/\b(?:outage|incident|postmortem|post-mortem)\b|\b(?:prod\w*|api|app|site|website|server|service|database) (?:is|went|are) down\b|(?:האתר|השרת|השירות|המערכת) נפל/i, /incident/],
  [/\b(?:duplicated (?:code|logic)|spaghetti|tech(?:nical)? debt|what (?:should|to) (?:we |i )?refactor)\b|חוב טכני/i, /tech-debt|refactor/],
  [/\bdesign (?:a|the|an) (?:[\w-]+ )?(?:system|architecture|service|api|backend) (?:for|that|to)\b|\b(?:choose|decide|choosing) between\b|\bshould (?:we|i) use [\w.]+ or [\w.]+|ארכיטקטורה/i, /system-design|architecture/],
  [/\bcompetitors?\b|\bcompetition\b|מתחרים/i, /competit/],
  [/\b(?:(?:user|customer) (?:interviews?|research|feedback)|usability (?:tests?|study))\b|ראיונות (?:עם )?משתמשים/i, /synthes|user-research/],
  [/\b(?:worktrees?|(?:two|several|separate|multiple) branches|at the same time)\b/i, /worktree/],
  [/\b(?:microcopy|better (?:copy|wording)|(?:what|how) should (?:the|this) [\w ]{1,25} say|re?phrase)\b|\berror message\b.*\b(?:confusing|unclear|copy|wording)\b|ניסוח/i, /ux-copy|microcopy/],
  [/\b(?:mock-?ups?|wireframes?|figma|(?:screen|page|this) design)\b/i, /design-critique|figma/],
  [/\b(?:newsletter|(?:email|welcome) (?:series|sequence|campaign)|drip campaign)\b|ניוזלטר/i, /email-sequence|newsletter/],
  [/\b(?:deep research|(?:do|run) (?:some |a )?research|research (?:the|what|which|how|best)\b)|מחקר על/i, /deep-research/],
  [/\b(?:create|make|write|build)\b[^.\n]{0,15}\bskill\b(?! (?:page|list|level|section|tree))/i, /skill-creator|writing-skills/],
  [/\bstatistical\w*|\bsignifican(?:t|ce)\b.*\b(?:groups?|results?|tests?|difference)\b|\b(?:difference|groups?|results?)\b.*\bsignifican(?:t|ce)\b/i, /statistic/],
  [/\b(?:write|draft|send|prepare)\b[^.\n]{0,20}\b(?:update|status|report)\b[^.\n]{0,12}\bfor (?:the |my |our )?(?:managers?|leadership|stakeholders?|boss|team)\b/i, /stakeholder|status-update/],
]

/** What a skill that fits the kind of task scores: more than a few shared words. */
const INTENT_SCORE = 5

/** Lowercase words of 3+ letters in any alphabet (2+ in Hebrew), stop words out. */
export const words = (text: string) =>
  (text.toLowerCase().match(/[\u0590-\u05ff]{2,}|\p{L}[\p{L}\p{N}]{2,}/gu) ?? []).filter(w => !STOP.has(w))

type Index = { key: string; docs: { skill: SkillEntry; name: Set<string>; telling: number; desc: Set<string> }[]; df: Map<string, number> }
let cached: Index | undefined

function indexOf(skills: SkillEntry[]): Index {
  const key = skills.map(s => s.name).join(',')
  if (cached?.key === key) return cached
  const docs = skills.map(skill => ({
    skill,
    name: new Set(words(skill.name.split(':').pop()!.replace(/[-_]/g, ' '))),
    telling: words(skill.name.split(':').pop()!.replace(/[-_]/g, ' ')).filter(w => !GENERIC.has(w)).length,
    // The plugin's name says less than the skill's own.
    desc: new Set(words(`${skill.name.replace(/[-_:]/g, ' ')} ${skill.description}`)),
  }))
  const df = new Map<string, number>()
  for (const d of docs) for (const w of new Set([...d.name, ...d.desc])) df.set(w, (df.get(w) ?? 0) + 1)
  cached = { key, docs, df }
  return cached
}

/**
 * The best few skills and connectors for a draft. A skill made for this kind of task
 * (INTENTS) comes first. Any other needs its name in the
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
  // "notes.pdf" says pdf, not notes.
  const ws = new Set(words(text.replace(/[\w-]+\.(?=[a-z]{2,4}\b)/gi, '')))
  if (!ws.size) return []

  const idx = indexOf(skills)
  const common = Math.max(3, skills.length * 0.12)
  const asked = INTENTS.filter(([ask]) => ask.test(text)).map(([, skill]) => skill)
  if (readKind(text).isBug) asked.push(DEBUG)
  const skillHits: Suggestion[] = []
  for (const d of idx.docs) {
    let score = 0
    let descHits = 0
    let nameHits = 0
    for (const w of ws) {
      // A generic word counts like a word from the description.
      if (d.name.has(w) && GENERIC.has(w)) {
        nameHits += 1
        score += 1
      } else if (d.name.has(w)) {
        // "email" alone does not mean email-sequence: a name of several telling words needs two.
        nameHits += d.telling > 1 ? 1 : 2
        score += 3
      }
      else if (d.desc.has(w) && (idx.df.get(w) ?? 0) <= common) {
        descHits += 1
        score += 1
      }
    }
    const own = d.skill.name.split(':').pop()!
    const isMadeFor = asked.some(re => re.test(own))
    if (isMadeFor) score += INTENT_SCORE
    if (isMadeFor || nameHits >= 2 || nameHits + descHits >= (nameHits ? 2 : 3) + Math.floor(d.desc.size / 25)) skillHits.push({ kind: 'skill', name: d.skill.name, score: score + (used.includes(d.skill.name) ? 1 : 0) })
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

  // A weak match beside a strong one is noise.
  const good = skillHits.filter(h => h.score * 2 > skillHits[0]!.score)
  return [...good.slice(0, max.skills), ...connHits.slice(0, max.connectors)]
}
