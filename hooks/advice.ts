// One tip per kind of task, and one sentence to add with a click. Both follow
// Anthropic's guides "Best practices for Claude Code" and "Common workflows"
// (code.claude.com/docs), read 2026-12-22. Local matching: no model call.

import { hits, isCommand, isQuestion, isReply, ownWords, readKind, sizeOf } from './fit'

/** English, then Hebrew for a draft in Hebrew. */
type Both = readonly [string, string]
/** What only the person can tell Claude, and a sentence that is safe to add as it is. */
export type Advice = { tip?: string; add?: string }

const TIPS = {
  vague: ['Say what is wrong and what it should do instead', 'כדאי לכתוב מה לא בסדר ומה צריך לקרות במקום'],
  again: ['Say what you tried, and paste the new error', 'כדאי לכתוב מה כבר ניסית, ולהדביק את השגיאה החדשה'],
  bug: ['Say when it happens and what should happen instead, or paste the exact error', 'כדאי לכתוב מתי זה קורה ומה היה צריך לקרות, או להדביק את השגיאה'],
  feature: ['Name a similar file or screen to follow, and anything to leave alone', 'כדאי לציין קובץ או מסך דומה לחקות, ומה לא לגעת בו'],
  look: ['Paste a screenshot of how it should look, or say what bothers you now', 'כדאי להדביק צילום מסך של איך זה צריך להיראות, או לכתוב מה מפריע'],
  speed: ['Say what is slow, and how fast it should be', 'כדאי לכתוב מה איטי, וכמה מהיר זה צריך להיות'],
  test: ['Say which behavior matters and which edge cases to cover', 'כדאי לכתוב איזו התנהגות חשובה ואילו מקרי קצה לבדוק'],
  effort: ['The thinking level sets how hard Claude thinks, not words like "be thorough"', 'רמת החשיבה קובעת כמה Claude חושב, לא מילים כמו "תחשוב טוב"'],
} satisfies Record<string, Both>

const ADDS = {
  bug: ['Write a failing test that reproduces it, then fix it.', 'תכתוב בדיקה שנכשלת ומשחזרת את הבעיה, ואז תתקן.'],
  check: ['Run the tests after, and keep going until they pass.', 'תריץ את הבדיקות בסוף, ותמשיך עד שהן עוברות.'],
  refactor: ['Keep the behavior the same, and run the tests after.', 'תשמור על אותה התנהגות, ותריץ את הבדיקות בסוף.'],
  test: ['Follow the existing tests, then run the new ones and fix any failures.', 'תיצמד לסגנון הבדיקות הקיים, ואז תריץ את החדשות ותתקן כשלים.'],
  measure: ['Measure it before and after the change.', 'תמדוד לפני השינוי ואחריו.'],
  steps: ['Go in small steps, and run the tests after each one.', 'תתקדם בצעדים קטנים, ותריץ את הבדיקות אחרי כל צעד.'],
  sources: ['Give a source for each fact.', 'תצרף מקור לכל עובדה.'],
  review: ['Report only what affects correctness, and skip style.', 'תדווח רק על מה שמשפיע על נכונות, ותדלג על סגנון.'],
  interview: ['Interview me until you could write the spec, then write it to SPEC.md.', 'תראיין אותי עד שתוכל לכתוב אפיון, ואז תכתוב אותו ל-SPEC.md.'],
} satisfies Record<string, Both>

/** A file, a link, quoted text or an error: the draft already points at something. */
const SPECIFIC = /[\w-]+\.[a-z]{1,5}\b|[\w.-]*\/[\w-]+|`[^`]+`|"[^"]{4,}"|@\w|line \d+|https?:\/\/|\[image|error:|exception|traceback|screenshot|צילום מסך/i
/** The draft already asks for proof. */
const CHECKED = /\b(tests?|verify|check|lint|type ?check|reproduc\w+|make sure|confirm)\b|בדיק|תבדו?ק|תריצ|תריץ|תווד|תוודא/i
const SYMPTOM = /\b(when|whenever|after|before|instead of|should|expected|every time|only (?:on|in|when|if)|since)\b|כש|אחרי|לפני|במקום|צריך|אמור/i
const AGAIN = /\b(still|again|same (?:error|issue|problem|thing)|keeps?)\b|עדיין|שוב|אותה (?:שגיאה|בעיה)/i
const TESTS = /\b(?:write|add|create|generate|need|increase|improve)\b[^.\n]{0,30}(?<![-\w])(?:tests?|coverage)(?![-\w])|\b(?:no|without) tests\b|(?:תכתו?ב|תוסי[ףפ]|לכתוב|להוסיף)[^.\n]{0,20}(?:בדיקות|טסטים)/i
const REFACTOR = /\b(refactor\w*|restructure|modernize|(?:clean ?up|simplify|rewrite)[^.\n]{0,15} (?:code|function|module|class|component|logic))\b|רפקטור|שכתב|תנקה את הקוד|תפשט את הקוד/i
const LOOK = /\b(?:make|improve|redesign|restyle|style)\b[^.\n]{0,40}\b(?:look|prettier|nicer|beautiful|modern|ui|design|layout)\b|\b(?:ugly|redesign)\b|(?:תשפר|תעשה|תעצב)[^.\n]{0,30}(?:עיצוב|יפה|נראה)|מכוער/i
/** Building is the ask itself, not something mentioned on the way. */
const FEATURE = /^(?:(?:ok|okay|yes|please|now|also|and|can you|could you|let'?s|i (?:want|need|would like)(?: you)? to|i'?d like(?: you)? to|we (?:need|should|want) to|בבקשה|אפשר|אני רוצה)[\s,]+)*(?:add|build|create|implement|תוסי[ףפ]|תבנ[היו]|להוסיף|לבנות|תיצו?ר|ליצור)(?![\w-])/i
/** Things people add or create that need no tests and no pattern to follow. */
const NOT_CODE = /\b(prs?|pull requests?|issues?|commits?|branch|readme|docs?|documentation|documents?|comments?|changelog|notes?|plan|spec|list|summary|report|emails?|posts?|event|reminder|tickets?|description|logo|image|file|folder|skill|sure|dependency|license)\b|\.md\b|gitignore|^(?:yes,? )?\w+ (?:it|this|that)\b|קומיט|מסמך|רשימה|סיכום|מייל|פוסט|תזכורת|קובץ|תיקייה/i
/** A new site or app has no files to copy yet, so the person's wishes come first. */
const NEW_SITE = /\b(?:build|create|make|design|want|need)(?: me| us)? (?:a|an|my|our) (?:[\w-]+ ){0,3}(?:site|website|app|application|landing page|portfolio|store|shop|game|dashboard)\b(?! (?:page|button|icon|name|widget|component))|(?:תבנ[היו]|לבנות|תיצו?ר|ליצור)(?: לי| לנו)? (?:אתר|אפליקציה|דף נחיתה|חנות|משחק)/i
const FASTER = /^(?:please )?(?:make|get) (?:it|this|that|the [\w ]{1,20}) (?:faster|quicker)[.!?]*$|^(?:תעש[היו]|שיהיה) .{0,20}(?:מהיר|יותר מהר)/i
/** Slow is measured, not reproduced with a failing test. */
const SLOW = /\b(?:slow(?!ly)(?! down)|sluggish|laggy|speed up|optimi[sz]e|(?:improve|better) (?:the )?performance)\b|איטי|ביצועים/i
/** Claude can run these itself, so the person has nothing to paste. */
const RUNNABLE = /\b(?:failing|broken) (?:unit |e2e )?tests\b|\btests? (?:are |is )?(?:fail\w*|broken|red)\b/i
/** A move of a whole project, where one big step breaks a lot at once. */
const MOVE = /\b(?:migrate|port|convert|upgrade)\b(?![^.\n]{0,30}\b(?:script|file|function|component)\b)[^.\n]{0,40}\b(?:to|from)\b(?=.*\b(?:project|app|repo|codebase|react|vue|angular|next|node|python|typescript|version|v?\d+)\b)/i
const RESEARCH = /^(?:please |can you )?(?:research|do (?:some |deep )?research)\b|^(?:תחקור|תעשה מחקר)/i
const LOOK_OVER = /\b(?:review|look over|go over|check)\b[^.\n]{0,20}\b(?:prs?|pull request|commits?|diff|changes)\b|(?:תעבור על|תבדוק את) (?:ה)?(?:שינויים|קוד)/i
const SPEC = /\b(spec|plan|requirements?|mockup|interview|prd)\b|אפיון|תוכנית|ראיין/i
/** A finished fix or a list of past ones is not a bug to fix. */
const DONE = /\b(works? now|has been fixed|(?:bugs|errors) (?:that )?(?:you|we) (?:found|fixed)|fixed now)\b/i
const CODE = /\b(changes?|code(?:base)?|prs?|diff|branch|commits?|function|module|class)\b|קוד|שינויים/i
const HYPE = /\b(think (?:step by step|hard(?:er)?|deeply|carefully)|be (?:very )?thorough|take your time)\b|תחשוב (?:טוב|לעומק|צעד)/i
const BARE = /^(?:please )?(?:(?:fix|make|do|change|update|improve)(?: it| this| that| the code| everything)?|(?:make|do) (?:it|this|that)(?: again)?(?: but)? better)[.!?]*$|^(?:תת?קן|תשפר|תעשה)(?: את זה)?[.!?]*$/i
/** Longer drafts already say a lot: only a missing check is worth a mention. */
const LONG = 40
/** Past this, the draft is a pasted document or a full brief. */
const MAX_CHARS = 1200

/**
 * The advice for a draft, or undefined when it needs none: questions, replies,
 * git steps and prompts that already name the target and the check.
 */
export function adviceFor(draft: string): Advice | undefined {
  const raw = draft.trim()
  if (raw.length < 4 || raw.length > MAX_CHARS || raw.startsWith('#') || raw.startsWith('/')) return undefined
  const he = /[\u0590-\u05ff]/.test(raw) ? 1 : 0
  const say = (tip?: keyof typeof TIPS, add?: keyof typeof ADDS): Advice | undefined =>
    tip || add ? { ...(tip && { tip: TIPS[tip][he] }), ...(add && { add: ADDS[add][he] }) } : undefined
  if (BARE.test(raw)) return say('vague')
  if (RESEARCH.test(raw)) return /source|cite|link|מקור/i.test(raw) ? undefined : say(undefined, 'sources')
  if (isReply(raw) || isQuestion(raw) || (isCommand(raw) && !LOOK_OVER.test(raw))) return undefined
  const text = ownWords(raw)
  // Only English and Hebrew: elsewhere the kind of task is too much of a guess.
  if (!text || (!he && !/^[\p{Script=Latin}\P{L}]*$/u.test(text))) return undefined

  const n = sizeOf(text)
  const isLong = n >= LONG
  const isSpecific = isLong || SPECIFIC.test(raw)
  const isChecked = CHECKED.test(text)
  const kind = readKind(raw)
  if (HYPE.test(text)) return say('effort')
  if (kind.isText || kind.isWriting) return undefined
  if (kind.isReview || LOOK_OVER.test(text)) return !CODE.test(text) || /\b(style|correctness|focus|only|security|performance)\b|סגנון|רק/i.test(text) ? undefined : say(undefined, 'review')
  if (kind.isBug && DONE.test(text)) return undefined
  if (SLOW.test(text) && !isLong) return say(isSpecific || /\d/.test(text) ? undefined : 'speed', /measure|profil|benchmark|מדוד/i.test(text) ? undefined : 'measure')
  if (RUNNABLE.test(text)) return /until|pass|עובר/i.test(text) ? undefined : say(undefined, 'check')
  if (kind.isBug) {
    if (AGAIN.test(text) && !isSpecific) return say('again')
    return say(isSpecific || SYMPTOM.test(text) ? undefined : 'bug', isChecked ? undefined : 'bug')
  }
  if (kind.isSmall) return undefined
  if (TESTS.test(text)) return say(isSpecific || SYMPTOM.test(text) || /edge case|מקרי קצה/i.test(text) ? undefined : 'test', /\brun\b|תריצ|תריץ/i.test(text) ? undefined : 'test')
  if (MOVE.test(text) && !isLong) return isChecked ? undefined : say(undefined, 'steps')
  if (REFACTOR.test(text)) return isChecked || /same|behaviou?r|התנהגות/i.test(text) ? undefined : say(undefined, 'refactor')
  if (FASTER.test(text)) return say('speed')
  if ((NEW_SITE.test(text) || (kind.isBig && FEATURE.test(text))) && !isLong && !SPEC.test(text)) return say(undefined, 'interview')
  if (LOOK.test(text) && !SPECIFIC.test(raw) && !isLong) return say('look')
  if (FEATURE.test(text) && !NOT_CODE.test(raw) && hits(text, kind.doing) > 0 && n >= 2) return say(isSpecific ? undefined : 'feature', isChecked ? undefined : 'check')
  return undefined
}
