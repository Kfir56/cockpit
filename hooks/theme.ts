// Colour themes: each role the band draws maps to one of the engine's named
// colours (never hex, so a theme follows the person's light and dark mode).
// `undefined` means plain text. Red (`bad` = error) means danger in every theme.

import type { ThemeKey } from 'claude-code'

export type ThemeName = 'default' | 'calm' | 'teal' | 'grape' | 'mono'
/**
 * good: the fill of meters under 60%, the dot of switches that are on. Numbers stay plain until they need attention. warn: 60-84%, cooling cache, pace warning.
 * bad: 85%+, risk. accent: section titles in every pane, the model chip, running timer, active todo.
 * link: buttons you can click (the updates chip). track: the empty part of a meter.
 */
export type Role = 'good' | 'warn' | 'bad' | 'accent' | 'link' | 'track'

export const THEME_NAMES: ThemeName[] = ['default', 'calm', 'teal', 'grape', 'mono']

export const THEMES: Record<ThemeName, Record<Role, ThemeKey | undefined>> = {
  // Exactly the colours 0.8.0 drew.
  default: { good: 'success', warn: 'warning', bad: 'error', accent: 'claude', link: 'suggestion', track: 'promptBorder' },
  // Blue: the id stays 'calm' so saved settings carry over; it shows as Ocean.
  calm: { good: 'suggestion', warn: 'warning', bad: 'error', accent: 'suggestion', link: 'suggestion', track: 'promptBorder' },
  // Quiet blue-green.
  teal: { good: 'planMode', warn: 'warning', bad: 'error', accent: 'planMode', link: 'planMode', track: 'promptBorder' },
  // Purple.
  grape: { good: 'autoAccept', warn: 'warning', bad: 'error', accent: 'merged', link: 'merged', track: 'promptBorder' },
  // No colour except red.
  mono: { good: undefined, warn: undefined, bad: 'error', accent: undefined, link: undefined, track: 'promptBorder' },
}

export const THEME_LABELS: Record<ThemeName, string> = { default: 'Claude', calm: 'Ocean', teal: 'Teal', grape: 'Grape', mono: 'Mono' }

/** The empty part of a meter sits on a different layer in the terminal. */
const TERMINAL_TRACK = 'subtle'

export function color(theme: ThemeName, role: Role, surface: string): string | undefined {
  if (role === 'track' && surface === 'terminal') return TERMINAL_TRACK
  return THEMES[theme][role]
}

/** Where a meter turns orange and red; the person can move both. */
export type Levels = { warnAt: number; badAt: number }
export const LEVELS: Levels = { warnAt: 60, badAt: 85 }

export const roleFor = (pct: number, at: Levels = LEVELS): Role => (pct >= at.badAt ? 'bad' : pct >= at.warnAt ? 'warn' : 'good')

/** The colour of a figure: none while all is well, so a coloured number always means something. */
export const figureColor = (theme: ThemeName, pct: number, surface: string, at: Levels = LEVELS) => (roleFor(pct, at) === 'good' ? undefined : color(theme, roleFor(pct, at), surface))

// The dials are pictures, and a picture can't use the engine's named colours. Mid tones that read on light and dark.
const DIAL: Record<ThemeName, string> = { default: '#4a9f5c', calm: '#6b8fe8', teal: '#3f9c97', grape: '#a874dd', mono: '#8c8c8c' }
export const dialColor = (theme: ThemeName, role: Role) => (role === 'bad' ? '#e0556a' : role === 'warn' && theme !== 'mono' ? '#d39a1c' : DIAL[theme])
