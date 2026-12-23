// What the updates chip checks, and how a version is compared.
// No model is called: two small web requests, at most once every few hours.

import type { UpdateItem } from '../types'

/** This version. Keep it the same as `version` in plugin.json; the checks on GitHub compare the two. */
export const COCKPIT_VERSION = '0.34.0'
/** The oldest Claude Code the band runs on. Keep `engines` in plugin.json the same. */
export const MIN_CLAUDE = '2.1.352'
/** The name of the Claude Code row. */
export const CLAUDE = 'Claude Code'
/** How long a check stays fresh before the band asks again. */
export const CHECK_EVERY_MS = 4 * 60 * 60 * 1000
/** The newest Claude Code release, as npm publishes it. */
export const CLAUDE_LATEST_URL = 'https://registry.npmjs.org/@anthropic-ai/claude-code/latest'
/** Cockpit's newest version, from its public repository. */
export const COCKPIT_LATEST_URL = 'https://raw.githubusercontent.com/Kfir56/cockpit/main/.claude-plugin/plugin.json'

/** What the last web check found, kept in $.store across sessions. */
export type UpdatesSeen = {
  checkedAt?: number
  claude?: string
  cockpit?: string
  /** The Claude Code version on this computer, which a running session may not use yet. */
  installed?: string
  /** A version `claude update` did not offer here, so it is not shown as due again. */
  notOffered?: string
}

/** The newest Claude Code on the release channel this computer follows. */
export const claudeUrl = (channel: unknown) => (channel === 'stable' ? CLAUDE_LATEST_URL.replace(/latest$/, 'stable') : CLAUDE_LATEST_URL)

/**
 * Whether an item has something for the person to do. The desktop app runs its own copy of
 * Claude Code and updates it with the app, so there it is never due.
 */
export const isDue = (x: UpdateItem, surface: string) =>
  isNewer(x.latest, x.current) && !(x.name === CLAUDE && surface === 'desktop') && !(x.installed && !isNewer(x.latest, x.installed))

/** Compares two versions by their numbers (`2.1.352`), ignoring any `-dev...` tail. */
export function cmpVersion(a: string, b: string): number {
  const parts = (v: string) => v.trim().replace(/^v/, '').split(/[-+]/)[0]!.split('.').map(n => parseInt(n, 10) || 0)
  const x = parts(a)
  const y = parts(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d) return d > 0 ? 1 : -1
  }
  return 0
}

export const isNewer = (latest?: string, current?: string) => !!latest && !!current && cmpVersion(latest, current) > 0

/** A plugin installed from a marketplace lives in the plugin cache; anything else was loaded from a folder. */
export const isFromMarketplace = (root: string) => /[\\/]plugins[\\/]cache[\\/]/.test(root)

/** The commands behind the Update button, run one after the other. */
export const updateSteps = (name: string, root: string): string[][] =>
  name === CLAUDE
    ? [['claude', 'update']]
    : isFromMarketplace(root)
      ? [['claude', 'plugin', 'marketplace', 'update', 'cockpit'], ['claude', 'plugin', 'update', 'cockpit@cockpit']]
      : [['git', '-C', root, 'pull', '--ff-only']]

/** The command that updates cockpit where it was loaded from. */
export const cockpitCommand = (root: string) =>
  isFromMarketplace(root) ? 'claude plugin update cockpit@cockpit' : `git -C "${root}" pull`

/** One line per thing that can be updated, in the order the view shows them. */
export function buildItems(running: { claude: string; cockpit?: string; root: string }, seen: UpdatesSeen): UpdateItem[] {
  const items: UpdateItem[] = [
    { name: CLAUDE, current: running.claude, latest: seen.claude === seen.notOffered ? undefined : seen.claude, command: 'claude update', installed: seen.installed },
  ]
  if (running.cockpit) {
    items.push({
      name: 'cockpit (this band)',
      current: running.cockpit,
      latest: seen.cockpit,
      command: cockpitCommand(running.root),
    })
  }
  return items
}

/** Pulls a `version` out of a JSON body, or undefined when there is none. */
export function versionOf(body: string): string | undefined {
  try {
    const v = (JSON.parse(body) as { version?: unknown }).version
    return typeof v === 'string' && /^\d+\.\d+/.test(v) ? v : undefined
  } catch {
    return undefined
  }
}
