// Colour themes: each role the band draws maps to one of the engine's named
// colours (never hex, so a theme follows the person's light and dark mode).
// `undefined` means plain text. Red (`bad` = error) means danger in every theme.

import type { ThemeKey } from 'claude-code'

export type ThemeName = 'default' | 'calm' | 'grape' | 'mono' | 'contrast'
/**
 * good: meters under 60%, warm cache, switches that are on. warn: 60-84%, cooling cache, pace warning.
 * bad: 85%+, risk. accent: section titles in every pane, the model chip, running timer, active todo.
 * link: buttons you can click (the updates chip). track: the empty part of a meter.
 */
export type Role = 'good' | 'warn' | 'bad' | 'accent' | 'link' | 'track'

export const THEME_NAMES: ThemeName[] = ['default', 'calm', 'grape', 'mono', 'contrast']

export const THEMES: Record<ThemeName, Record<Role, ThemeKey | undefined>> = {
  // Exactly the colours 0.8.0 drew.
  default: { good: 'success', warn: 'warning', bad: 'error', accent: 'claude', link: 'suggestion', track: 'promptBorder' },
  // Blue: the id stays 'calm' so saved settings carry over; it shows as Ocean.
  calm: { good: 'suggestion', warn: 'warning', bad: 'error', accent: 'ide', link: 'suggestion', track: 'promptBorder' },
  // Purple.
  grape: { good: 'autoAccept', warn: 'warning', bad: 'error', accent: 'merged', link: 'merged', track: 'promptBorder' },
  // No colour except red.
  mono: { good: undefined, warn: undefined, bad: 'error', accent: undefined, link: undefined, track: 'promptBorder' },
  // The usual strong colours, in bold (see isBold).
  contrast: { good: 'success', warn: 'warning', bad: 'error', accent: 'claude', link: 'suggestion', track: 'promptBorder' },
}

export const THEME_LABELS: Record<ThemeName, string> = { default: 'Claude', calm: 'Ocean', grape: 'Grape', mono: 'Mono', contrast: 'Contrast' }

/** The empty part of a meter sits on a different layer in the terminal. */
const TERMINAL_TRACK = 'userMessageBackground'

export function color(theme: ThemeName, role: Role, surface: string): string | undefined {
  if (role === 'track' && surface === 'terminal') return TERMINAL_TRACK
  return THEMES[theme][role]
}

/** Contrast draws values in bold. */
export const isBold = (theme: ThemeName) => theme === 'contrast'

export const roleFor = (pct: number): Role => (pct >= 85 ? 'bad' : pct >= 60 ? 'warn' : 'good')
