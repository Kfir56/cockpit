// The band's styles: how each one draws a meter. The theme picks the colours, the style picks the shape.
// A terminal has characters only; the app also draws thin boxes and, for the dials, a small picture.

import type { Prefs } from '../types'
import { LEVELS, color, dialColor, roleFor } from './theme'
import type { Levels, ThemeName } from './theme'

export type StyleName = Prefs['style']

export const STYLE_NAMES: StyleName[] = ['classic', 'flight', 'quiet', 'rows', 'panel', 'fuel', 'dots', 'blocks']

export const STYLE_LABELS: Record<StyleName, string> = {
  classic: 'Classic',
  flight: 'Flight path',
  quiet: 'Quiet',
  rows: 'Dashboard',
  panel: 'Instruments',
  fuel: 'Fuel gauge',
  dots: 'Dots',
  blocks: 'Blocks',
}

/** One plain sentence per style, shown in Settings under the one that is on. */
export const STYLE_HELP: Record<StyleName, string> = {
  classic: 'Thin meters on one line.',
  flight: 'A plane flies along a line as the context fills; the end of the line is full. On the limits, the upright mark is the clock: a bar past it uses the limit faster than time passes.',
  quiet: 'Says "All clear" and shows a figure only when it needs you. It always watches context, limits and risky commands, also when their chips are off.',
  rows: 'Context and each limit on a line of its own, with long bars lined up and the clock marked on the limits. The other chips sit below.',
  panel: 'A frame around every chip in a terminal, round dials in the app. The tallest style.',
  fuel: 'Shows what is left instead of what is used, from F (full) down to E (empty).',
  dots: 'Eight dots that fill up.',
  blocks: 'Thick, solid meters.',
}

/** Cells a meter takes in each style, next to its label and number. */
export const METER_W: Record<StyleName, number> = { classic: 5, flight: 10, quiet: 5, rows: 12, panel: 5, fuel: 7, dots: 8, blocks: 8 }

// One meter bar, shared by the band, the details card and the previews in Settings.
// A bar needs a fill even when the theme draws the role plain. A terminal draws a thin line in half cells, so
// bars on neighbouring rows do not melt into one block and 70% is shorter than 90%. Only 100% has no empty part.
export const BAR_W = 5
export function themedBar({ Box, Text }: any, th: ThemeName, surface: string, pct: number, w = BAR_W, at: Levels = LEVELS, role = roleFor(pct, at)) {
  if (surface === 'terminal') {
    const halves = pct ? Math.min(pct < 100 ? 2 * w - 2 : 2 * w, Math.max(1, Math.round((pct / 100) * 2 * w))) : 0
    const n = Math.ceil(halves / 2)
    return (
      <Box flexDirection="row" flexShrink={0}>
        {n ? <Text color={color(th, role, surface)}>{'━'.repeat(Math.floor(halves / 2)) + (halves % 2 ? '╸' : '')}</Text> : null}
        {n < w ? <Text color={color(th, 'track', surface)}>{'━'.repeat(w - n)}</Text> : null}
      </Box>
    )
  }
  return (
    <Box width={w} height={0.3} backgroundColor={color(th, 'track', surface)}>
      {pct ? <Box width={`${pct}%`} height={0.3} backgroundColor={color(th, role, surface) ?? 'text'} /> : null}
    </Box>
  )
}

/** Whole cells filled out of `w`: never empty above 0%, never full below 100%. */
const filled = (pct: number, w: number) => (pct <= 0 ? 0 : pct >= 100 ? w : Math.min(w - 1, Math.max(1, Math.round((pct / 100) * w))))

/** A bar with an upright mark where the clock is. */
export function clockBar({ Box, Text }: any, th: ThemeName, surface: string, pct: number, w: number, at: Levels, clock: number) {
  const fill = color(th, roleFor(pct, at), surface)
  const track = color(th, 'track', surface)
  if (surface === 'terminal') {
    const n = filled(pct, w)
    const mark = Math.min(w - 1, Math.floor((clock / 100) * w))
    const run = (from: number, to: number) => [
      <Text key={`on-${from}`} color={fill}>{'━'.repeat(Math.max(0, Math.min(n, to) - from))}</Text>,
      <Text key={`off-${from}`} color={track}>{'━'.repeat(Math.max(0, to - Math.max(n, from)))}</Text>,
    ]
    return <Box flexDirection="row" flexShrink={0}>{run(0, mark)}<Text>┃</Text>{run(mark + 1, w)}</Box>
  }
  return (
    <Box width={w} height={0.9} flexDirection="column" justifyContent="center">
      {themedBar({ Box, Text }, th, surface, pct, w, at)}
      <Box position="absolute" top={0} left={(Math.min(clock, 98) / 100) * w} width={0.25} height={0.9} backgroundColor="text" />
    </Box>
  )
}

/** The context as a flight: flown so far, the plane, and what is left. `w` is the whole line in cells, for a terminal. */
export function flightLine({ Box, Text }: any, th: ThemeName, surface: string, pct: number, w: number, at: Levels = LEVELS) {
  const tint = color(th, roleFor(pct, at), surface)
  if (surface === 'terminal') {
    const n = Math.min(w - 1, Math.round((pct / 100) * (w - 1)))
    return (
      <Box flexDirection="row" flexShrink={0}>
        <Text color={tint}>{`${'━'.repeat(n)}►`}</Text>
        <Text color={color(th, 'track', surface)}>{'─'.repeat(w - 1 - n)}</Text>
      </Box>
    )
  }
  // U+FE0E keeps the plane a plain glyph that takes the theme's colour, not an emoji.
  return (
    <Box flexDirection="row" alignItems="center" flexGrow={1} minWidth={w}>
      <Box flexGrow={pct} height={0.3} backgroundColor={tint ?? 'text'} />
      <Box width={2} flexShrink={0} justifyContent="center"><Text color={tint}>{'✈\uFE0E'}</Text></Box>
      <Box flexGrow={100 - pct} height={0.1} backgroundColor={color(th, 'track', surface)} />
    </Box>
  )
}

/** A round dial, three quarters of a circle. */
function dial(Svg: any, th: ThemeName, pct: number, at: Levels, alt: string) {
  const size = 2 * Math.PI * 13 * 0.75
  const ring = (stroke: string, length: number) => `<circle cx="17" cy="17" r="13" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${length.toFixed(1)} 200" transform="rotate(135 17 17)"/>`
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="32" viewBox="0 0 34 32">${ring('#80808059', size)}${pct ? ring(dialColor(th, roleFor(pct, at)), (size * pct) / 100) : ''}</svg>`
  return <Svg source={source} alt={alt} width={34} height={32} />
}

/** One meter in the given style. `clock` is how far its window has run, in percent. */
export function styledMeter(el: any, style: StyleName, th: ThemeName, surface: string, pct: number, at: Levels = LEVELS, clock?: number, alt = `${pct}%`) {
  const { Box, Text, Svg } = el
  const w = METER_W[style]
  const tint = color(th, roleFor(pct, at), surface)
  const track = color(th, 'track', surface)
  if (style === 'flight' || style === 'rows') return clock == null ? themedBar(el, th, surface, pct, w, at) : clockBar(el, th, surface, pct, w, at, clock)
  if (style === 'panel' && Svg && surface !== 'terminal') return dial(Svg, th, pct, at, alt)
  if (style === 'fuel') {
    return (
      <Box flexDirection="row" alignItems="center" flexShrink={0}>
        <Text size="caption" dimColor>E</Text>
        {themedBar(el, th, surface, 100 - pct, w - 2, at, roleFor(pct, at))}
        <Text size="caption" dimColor>F</Text>
      </Box>
    )
  }
  if (style === 'dots' || (style === 'blocks' && surface === 'terminal')) {
    const [full, empty] = style === 'dots' ? ['●', '○'] : ['█', '░']
    const n = filled(pct, w)
    return (
      <Box flexDirection="row" flexShrink={0}>
        <Text size="caption" color={tint}>{full!.repeat(n)}</Text>
        <Text size="caption" color={track}>{empty!.repeat(w - n)}</Text>
      </Box>
    )
  }
  if (style === 'blocks') {
    return (
      <Box width={w} height={0.8} backgroundColor={track}>
        {pct ? <Box width={`${pct}%`} height={0.8} backgroundColor={tint ?? 'text'} /> : null}
      </Box>
    )
  }
  return themedBar(el, th, surface, pct, w, at)
}
