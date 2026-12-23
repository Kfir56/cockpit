// Finds the "don't touch X" rules in a prompt, so they can be repeated after a compact.
// A summary tends to keep what to build and lose what not to do.

/** Starts the message that repeats the rules, and finds an earlier one again. */
export const RULES_HEAD = 'Rules I gave earlier in this chat, repeated by cockpit after compacting.'
/** Most rules kept per chat; the newest stay. */
export const MAX_RULES = 12
/** A longer "sentence" is pasted text, not a rule. */
const MAX_LENGTH = 240

// Words that make "don't …" something else than a rule: don't worry, don't forget, don't know, you don't need to.
const NOT_A_RULE = "(?!worry|forget|hesitate|bother|mind|know|think|understand|see|get\\b(?! rid)|care|need|have to|remember|work|seem|like|feel|it\\b|you\\b|we\\b|they\\b|i\\b)"
/** Where an order can start: the sentence, or after a comma or a small joining word. */
const START = "(?:^|[,;:()\\u2013\\u2014-]\\s*|\\b(?:and|but|please|pls|also|so|just|ok|then)\\s+)"
const RULES = [
  new RegExp(`${START}(?:do\\s?n[o'’]?t|do not|dont)\\s+(?:ever\\s+|you dare\\s+)?${NOT_A_RULE}\\w`, 'i'),
  new RegExp(`${START}never\\s+(?!mind\\b|happened|worked|had|been|seen|got)\\w`, 'i'),
  /\byou\s+(?:must\s?n[o'’]?t|must not|must never|should\s?n[o'’]?t|should not|should never|can\s?not|can[’']?t|may not)\s+(?:touch|change|edit|modify|delete|remove|rename|move|use|add|install|commit|push|deploy|run|create|write|overwrite|refactor)\b/i,
  /\bi\s+(?:do\s?n[o'’]?t|do not|dont)\s+want\s+(?:you|any|the|it|to)\b/i,
  /\bwithout\s+(?:touching|changing|editing|modifying|deleting|removing|breaking|renaming|adding|installing|committing|pushing|deploying|using)\b/i,
  /\bleave\s+.{1,80}?\s+(?:alone|as\s+(?:it\s+is|is|they\s+are)|untouched|unchanged)\b/i,
  /\bkeep\s+.{1,80}?\s+(?:as\s+(?:it\s+is|is|they\s+are)|untouched|unchanged)\b/i,
  new RegExp(`${START}(?:only|just)\\s+(?:touch|change|edit|modify)\\b`, 'i'),
  /\b(?:hands\s+off|off[- ]limits)\b/i,
  // Hebrew has no \b for its letters: "al + verb", "forbidden to", "without touching", "leave … as is".
  /(?:^|[\s,;:(-])אל\s+(?!תדאג|תשכח)ת[א-ת]{2,}/,
  /(?:^|[\s,;:(-])(?:אסור|בלי)\s+(?:לך\s+)?ל[א-ת]{2,}/,
  /(?:^|[\s,;:(-])ת?שאיר[א-ת]*\s+.{1,80}?\s+(?:כמו\s+שה[א-ת]+|כפי\s+שה[א-ת]+)/,
]

/** The rules in one prompt, word for word. Questions, code blocks and pasted text are left out. */
export function rulesOf(prompt: string): string[] {
  const own = prompt
    .replace(/```[\s\S]*?(?:```|$)/g, '\n')
    .replace(/<(pasted_content|system-reminder)\b[\s\S]*?(?:<\/\1[^>]*>|$)/g, '\n')
    .replace(/^\s*>.*$/gm, '')
  return own
    .split(/\n+|(?<=[.!?])\s+/)
    .map(s => s.trim().replace(/^[-*•]\s+|^\d+[.)]\s+/, ''))
    .filter(s => s.length <= MAX_LENGTH && !s.endsWith('?') && RULES.some(r => r.test(s)))
}

/** Adds a prompt's rules to the ones kept: said again counts as newest. */
export function addRules(kept: string[], found: string[]): string[] {
  const same = (s: string) => s.toLowerCase().replace(/[\s.!]+$/, '')
  const said = new Set(found.map(same))
  return [...kept.filter(s => !said.has(same(s))), ...new Map(found.map(s => [same(s), s])).values()].slice(-MAX_RULES)
}

export const rulesNote = (rules: string[]) =>
  `${RULES_HEAD} Word for word, oldest first:\n${rules.map(r => `- ${r}`).join('\n')}\nThey are limits, not new tasks. They still apply, unless I said something newer that changes them.`
