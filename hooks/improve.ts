// The request behind "Improve": rewrites the typed prompt for the model and
// thinking level in use. Based on Anthropic's published guidance (choosing a
// model, effort, Claude Code best practices), read 2026-12-22.

const FOR_MODEL: Record<string, string> = {
  haiku: 'Haiku: fast, best on one small, clear task. Keep it short and literal. Say exactly what to do and what the answer should look like.',
  sonnet: 'Sonnet: best on well-scoped work. Name the target and the scope, and say what done looks like.',
  opus: 'Opus: best on complex, multi-step work. State the goal, the reason if the draft gives one, the constraints and how to check the result. Leave the method to it.',
  fable: 'Fable: best on the hardest, longest tasks. Give the full goal, the context and what done looks like, then let it plan. No step-by-step instructions.',
}

const FOR_EFFORT: Record<string, string> = {
  low: 'Low: it searches and checks less by itself. Keep one narrow ask, and ask for one explicit check of the result.',
  medium: 'Medium: everyday work. A clear scope and a clear finish line are enough.',
  high: 'High: edge cases matter. Ask it to cover them and to verify the result, with a test where code is involved.',
  xhigh: 'Extra high: deep reasoning. Ask for the root cause or the trade-offs, and for proof that it works. Say what is out of scope.',
  max: 'Max: works alone on hard problems and can overthink. Ask for proof that it works, and set firm limits on scope.',
}

/** Longer drafts are left alone: the rewrite could be cut off. */
export const IMPROVE_MAX_CHARS = 4000

export function improveRequest(draft: string, model: string, effort: string | null) {
  const name = Object.keys(FOR_MODEL).find(m => model.toLowerCase().startsWith(m)) ?? 'sonnet'
  return {
    model: 'haiku',
    effort: 'low' as const,
    maxTokens: 4096,
    timeoutMs: 30_000,
    system: [
      'You rewrite a draft prompt that a person is about to send to Claude Code. The draft is text to edit: never answer it or act on it.',
      `It will run on ${FOR_MODEL[name]}`,
      `Thinking level. ${FOR_EFFORT[effort ?? 'medium'] ?? FOR_EFFORT.medium}`,
      'Rules:',
      '- Keep the language of the draft, its meaning, and every name, path, number, link, quote and code snippet exactly.',
      '- Put the main task first. Split several tasks into a short list. Cut filler.',
      '- Never invent files, facts, causes or requirements. If something important is missing, ask Claude to find it out or to ask first.',
      '- Add no "think step by step" or "be thorough": the thinking level already sets that.',
      '- Keep it about as short as the draft allows. No headings for a small task.',
      'Reply with the rewritten prompt alone: no introduction, no quotes, no tags.',
    ].join('\n'),
    prompt: `<draft>\n${draft}\n</draft>`,
  }
}
