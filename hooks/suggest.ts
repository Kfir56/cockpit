// Local, free matching of a prompt draft against skills and connectors.
// No model call: it runs on every keystroke and must cost no tokens.

import type { SkillEntry } from '../types'
import { readKind } from './fit'
import { installsOf } from './popular'

export type Suggestion = { kind: 'skill' | 'connector'; name: string; score: number }

/** What each connector is for, and what in a prompt asks for it. Everyday words such as "page" or "table" are not enough alone. */
export const CONNECTOR_INFO: Record<string, { desc: string; ask: RegExp }> = {
  Supabase: { desc: 'database, SQL, auth', ask: /\b(?:supabase|databases?|sql|postgres\w*|(?:db )?schema|migrations?|rls|row level security|(?:create|drop|alter) (?:a |the )?(?:\w+ )?table)\b|מסד|(?:תיצו?ר|תמחק) טבל/i },
  Vercel: { desc: 'deploys, domains, logs', ask: /\b(?:vercel|deploy\w*|push (?:it |this )?to prod(?:uction)?|(?:connect|buy|add|my|custom) (?:a |my |the )?(?:custom )?domain|preview (?:url|link))\b|פריסה|דיפלוי|ללייב/i },
  Firecrawl: { desc: 'web search, scraping', ask: /\b(?:firecrawl|scrap(?:e|ing)|crawl\w*|(?:search|look up|find)\b[^.\n]{0,20}\b(?:web|internet|online)|research (?:the|what|which|how|best)|latest version)\b|(?:תחפש|חיפוש)[^.\n]{0,10}(?:באינטרנט|ברשת)/i },
  'Google Calendar': { desc: 'events, meetings', ask: /\b(?:calendar(?! (?:widget|component|icon|view|page))|(?:book|schedule|have|move|cancel|what|my)\b[^.\n]{0,15}\bmeetings?|invite \w+ to)\b|יומן|פגיש/i },
  Graphify: { desc: 'code graph, callers', ask: /\b(?:graphify|who calls|callers|call graph|what (?:would|will|could) break|impact of|depends on)\b|מי קורא ל/i },
  'Claude Docs': { desc: 'shared living docs', ask: /\b(?:claude docs?|(?:write|create|draft|share|shared)\b[^.\n]{0,12}\b(?:documents?|docs?|memo|writeup))\b|(?:תכתו?ב|תכין|תיצו?ר)[^.\n]{0,8}מסמך/i },
  Artifacts: { desc: 'publish pages', ask: /\b(?:artifacts?|publish (?:this|it|the)|(?:page|link) (?:i|we) can share|share (?:this|it) (?:as|with))\b|תפרסם|פרסם/i },
  Browser: { desc: 'in-app browser', ask: /\b(?:localhost|screenshots?|(?:in|open) (?:the |a |my )?browser|navigate to|click through)\b|דפדפן|צילום מסך/i },
  Chrome: { desc: 'your own Chrome', ask: /\b(?:chrome|(?:my|logged[- ]in) (?:tab|browser|session))\b|כרום/i },
  'Computer use': { desc: 'desktop apps', ask: /\b(?:notepad|on my (?:computer|desktop|pc|mac|screen)|desktop app|open (?:excel|word|outlook|finder|explorer))\b|במחשב שלי/i },
  'Scheduled tasks': { desc: 'run on a timer', ask: /\b(?:cron|remind me (?:to|every|at|on|in|tomorrow)|recurring|every (?:day|morning|evening|night|week|month|hour|monday|sunday|\d+ (?:minutes|hours))|(?:run|do|send|check)\b[^.\n]{0,25}\b(?:daily|weekly|hourly))\b|תזכיר|תזכורת|כל (?:בוקר|יום|שבוע|שעה)/i },
  Terminal: { desc: 'your terminal tabs', ask: /\b(?:my|the|in a) terminal\b|טרמינל/i },
  'Claude API docs': { desc: 'Claude API reference', ask: /\b(?:anthropic|claude (?:api|sdk|models?)|agent sdk)\b/i },
  'Connector registry': { desc: 'find more connectors', ask: /\b(?:(?:find|add|install|need|is there) (?:a |an |the )?(?:[\w-]+ )?(?:connector|mcp server|integration)|connect (?:claude|you) to)\b/i },
  Visualize: { desc: 'charts, diagrams', ask: /\b(?:diagrams?|flow ?charts?|visuali[sz]e|(?:draw|make|plot|show|create|need)\b[^.\n]{0,20}\b(?:chart|graph|plot)s?)\b(?! (?:icon|button|page))|תרשים|(?:תעשה|תכין|תצייר)[^.\n]{0,10}גרף/i },
  Atlassian: { desc: 'Jira, Confluence', ask: /\b(?:jira|confluence|atlassian)\b|גירה/i },
}

const STOP = new Set(
  'the a an and or for with from into onto this that these those you your yours our use using used when what which who how why can could would should will want need make made please just also more some any all not but have has had are was were been being its it them they then than there here about over under out only very like such each other into via per new add get set run see show let'.split(
    ' ',
  ),
)

/** Everyday verbs that sit in many skill names. Alone they say too little: "write a test" is not about a writing skill. */
const GENERIC = new Set('review write writing plan planning create creating build building test testing update design code data start analyze management using file files docs report close copy skill skills plugin memory task tasks agent agents claude'.split(' '))

/**
 * What people ask for, in English and Hebrew, and the skill names made for it. A draft rarely
 * uses the words of a skill: nobody types "systematic debugging", they type "login is broken".
 */
const DEBUG = /debug|troubleshoot|diagnos(?!ing-superpowers)/
const INTENTS: [ask: RegExp, skill: RegExp][] = [
  [/\b(?:debug|\w+error|stack ?trace|throws?|undefined is not|stuck)\b/i, DEBUG],
  [/\b(?:write|add|create|need|missing|improve|increase|has|have|cover)\b[^.\n]{0,35}\b(?:(?<!ab )(?<!usability )tests(?! (?:folder|button|page))|test cases?|coverage|a test(?= (?:for|that)))\b|\btdd\b|(?:תכתו?ב|תוסי[ףפ]|לכתוב|להוסיף)[^.\n]{0,15}(?:בדיקות|טסטים)/i, /test-driven|tdd|testing-strategy|write-tests?|unit-tests?/],
  [/\bcode review\b|\b(?:review|look (?:over|at)|check|go over)\b[^.\n]{0,25}\b(?:(?:my|the|this|our) code|changes|prs?|pull requests?|diff|commits?)\b|\breview (?:the |my |this )?branch\b|\b(?:safe|ready) to merge\b|(?:תבדו?ק|תעבור|תסקור|תסתכל)[^.\n]{0,15}(?:קוד|שינויים)|קוד ריוויו|סקירת קוד/i, /^(?!receiving).*code-review|review-pr|pr-review/],
  [/\b(?:write|create|add|update|improve|adjust|fix|polish|rewrite)\b[^.\n]{0,40}\breadme\b|\breadme\b[^.\n]{0,10}\b(?:for|with)\b|\brunbook\b|\b(?:write|update|improve|explain|describe)\b[^.\n]{0,20}\b(?:docs|documentation)\b|\bdocument (?:the|this|our|my|how)\b|תיעוד|תתעד/i, /documentation|readme|write-docs/],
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
  [/\b(?:design|redesign|restyle|build|create|make)\b[^.\n]{0,25}\b(?:landing page|home ?page|website|web page|portfolio)\b|\b(?:redesign|restyle)\b[^.\n]{0,25}\b(?:page|screen|ui|site|app)\b|\bmake\b[^.\n]{0,30}\b(?:look (?:better|nicer|good|modern|professional|more)|prettier|beautiful)\b|(?:תעצב|עיצוב)[^.\n]{0,15}(?:דף|אתר|מסך)|(?:תבנה|תעשה)[^.\n]{0,8}(?:דף נחיתה|אתר)/i, /frontend-design|web-design|ui-design/],
  [/\bclaude\.md\b/i, /claude-md/],
  [/\b(?:e2e|end[- ]to[- ]end|browser|playwright) tests?\b|\bplaywright\b/i, /playwright|e2e|webapp-testing/],
  [/\bstripe\b/i, /stripe/],
  [/\bsentry\b/i, /sentry/],
  [/\bfigma\b/i, /figma/],
  [/\b(?:mock-?ups?|wireframes?|(?:screen|page|this) design)\b/i, /design-critique/],
  [/\b(?:newsletter|(?:email|welcome) (?:series|sequence|campaign)|drip campaign)\b|ניוזלטר/i, /email-sequence|newsletter/],
  [/\b(?:deep research|(?:do|run) (?:some |a )?research|research (?:the|what|which|how|best)\b)|מחקר על/i, /deep-research/],
  [/\b(?:create|make|write|build)\b[^.\n]{0,15}\bskill\b(?! (?:page|list|level|section|tree))/i, /skill-creator|writing-skills/],
  [/\bstatistical\w*|\bsignifican(?:t|ce)\b.*\b(?:groups?|results?|tests?|difference)\b|\b(?:difference|groups?|results?)\b.*\bsignifican(?:t|ce)\b/i, /statistic/],
  [/\b(?:write|draft|send|prepare)\b[^.\n]{0,20}\b(?:update|status|report)\b[^.\n]{0,12}\bfor (?:the |my |our )?(?:managers?|leadership|stakeholders?|boss|team)\b/i, /stakeholder|status-update/],
]

/** The draft without links and paths, which are full of words nobody asked about. */
const ownText = (text: string) => text.replace(/https?:\/\/\S+|\S*[\\/]\S*[\\/]\S*/g, ' ')

/** The skill names a draft calls for, one pattern per kind of task in it. */
export function askedSkills(draft: string): RegExp[] {
  const own = ownText(draft.trim())
  const asked = INTENTS.filter(([ask]) => ask.test(own)).map(([, skill]) => skill)
  // "Retry if it fails" and "watch for errors" are not bug reports.
  if (readKind(own.replace(/\b(?:if|until|unless|in case)\b[^.,\n]{0,25}\b(?:fail\w*|errors?)|\bfor (?:any )?(?:errors?|bugs?|failures?)\b|\bbug ?fix(?:es)?\b/gi, ' ')).isBug) asked.push(DEBUG)
  return asked
}

/** What a skill that fits the kind of task scores: more than a few shared words. */
const INTENT_SCORE = 5
/** From this many installs, a skill ranks like one the person already uses. */
const WIDELY_USED = 100_000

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
  const own = ownText(text)
  const ws = new Set(words(own.replace(/[\w-]+\.(?=[a-z]{2,4}\b)/gi, '')))
  // A long prompt shares words with any description by chance.
  const extra = Math.floor(ws.size / 10)
  if (!ws.size) return []

  const idx = indexOf(skills)
  const common = Math.max(3, skills.length * 0.12)
  const asked = askedSkills(text)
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
    const name = d.skill.name.split(':').pop()!
    const isMadeFor = asked.some(re => re.test(name))
    if (isMadeFor) score += INTENT_SCORE
    if (isMadeFor || nameHits >= 2 || nameHits + descHits >= (nameHits ? 2 : 3) + extra + Math.floor(d.desc.size / 25)) skillHits.push({ kind: 'skill', name: d.skill.name, score: score + (used.includes(d.skill.name) || installsOf(d.skill.plugin) >= WIDELY_USED ? 1 : 0) })
  }
  const installs = new Map(skills.map(s => [s.name, installsOf(s.plugin)]))
  skillHits.sort((a, b) => b.score - a.score || installs.get(b.name)! - installs.get(a.name)! || a.name.localeCompare(b.name))

  const connHits: Suggestion[] = []
  for (const name of connectors) {
    if (CONNECTOR_INFO[name]?.ask.test(own)) connHits.push({ kind: 'connector', name, score: 1 })
  }

  // A weak match beside a strong one is noise.
  const good = skillHits.filter(h => h.score * 2 > skillHits[0]!.score)
  return [...good.slice(0, max.skills), ...connHits.slice(0, max.connectors)]
}
