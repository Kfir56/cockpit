// How many people use a plugin, and the popular ones worth offering to someone who lacks them.
//
// Counts: all-time unique installs of plugins in Anthropic's official list, from the public file
// raw.githubusercontent.com/anthropics/claude-plugins-official/stats/stats/plugin-installs.json,
// generated 2026-12-18. There is no public count per skill, so a skill counts as its plugin does.
// shortcut: a copy, so the band asks the web nothing for it. Refresh it when the order changes.

import type { PopularPlugin } from '../types'

const INSTALLS: Record<string, number> = {
  'frontend-design': 1_319_975,
  superpowers: 1_169_209,
  'code-review': 483_207,
  'skill-creator': 433_795,
  'code-simplifier': 374_180,
  playwright: 368_906,
  vercel: 339_330,
  'claude-md-management': 316_926,
  'feature-dev': 271_526,
  figma: 195_794,
  'commit-commands': 180_016,
  supabase: 127_409,
  'pr-review-toolkit': 125_594,
  atlassian: 107_073,
  stripe: 101_001,
  'mattpocock-skills': 87_365,
  'plugin-dev': 71_800,
  firecrawl: 43_404,
  sentry: 42_306,
}

/** Installs of the plugin a skill belongs to; 0 when the official list does not have it. */
export const installsOf = (plugin?: string) => (plugin && INSTALLS[plugin]) || 0

/**
 * Popular plugins and the skills that make each worth having. Left out on purpose: what Claude Code
 * already does by itself (code review, simplify, commits) and plain bug fixing. All are widely used,
 * so the order is from the narrowest job to the widest: browser tests get playwright, not superpowers.
 */
const OFFERS: { name: string; skills: string[] }[] = [
  { name: 'playwright', skills: ['playwright'] },
  { name: 'figma', skills: ['figma'] },
  { name: 'stripe', skills: ['stripe'] },
  { name: 'sentry', skills: ['sentry'] },
  { name: 'claude-md-management', skills: ['claude-md-improver'] },
  { name: 'skill-creator', skills: ['skill-creator'] },
  { name: 'frontend-design', skills: ['frontend-design'] },
  { name: 'superpowers', skills: ['test-driven-development', 'writing-plans', 'brainstorming'] },
]

/** The command that installs a plugin from Anthropic's official list, for every folder. */
export const installArgv = (name: string) => ['claude', 'plugin', 'install', `${name}@claude-plugins-official`, '--scope', 'user']

/**
 * The popular plugin the person lacks that has a skill for this task, or undefined. `asked` are the
 * skill names the draft calls for. One they already have for the same task makes an offer needless.
 */
export function popularFor(asked: RegExp[], skillNames: string[], have: string[]): PopularPlugin | undefined {
  const had = new Set(have.map(x => x.toLowerCase()))
  const missing = asked.filter(re => !skillNames.some(n => re.test(n.split(':').pop()!)))
  const best = OFFERS.find(o => !had.has(o.name) && missing.some(re => o.skills.some(s => re.test(s))))
  return best && { name: best.name, installs: installsOf(best.name) }
}
