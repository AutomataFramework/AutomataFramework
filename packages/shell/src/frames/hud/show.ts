import { clamp, ticksFromSeconds, type Feedback } from '@automataframework/core'

type Show = { when?: string[] | undefined; on?: string[] | undefined; for?: number | undefined }
export type ShowClock = { until: number; fixed?: boolean; shown?: boolean; since?: number; from?: number }
export type ShowNow = {
  tick: number
  held: ReadonlySet<string>
  events: ReadonlySet<string>
  mode: 'dynamic' | 'always'
  standing: boolean
}

const fadeTicks = 9
const counter = { when: ['always'] }
export const defaults = {
  bar: { when: ['combat', 'low'], on: ['change', 'hit', 'heal'], for: 3 },
  goal: { on: ['goal.changed', 'resume', 'hud.peek'], for: 4 },
  minimap: { on: ['move', 'discover', 'goal.changed', 'hud.peek'], for: 3 },
  count: counter,
  icon: counter,
  text: counter,
  badge: { on: ['change', 'use', 'wheel', 'hud.peek'], for: 3 },
  action: { when: ['reach'] },
} satisfies Record<string, Show>

export function shownShare(clock: ShowClock, shown: boolean, tick: number, motion: 0 | 1 | 2): number {
  if (motion || clock.since === undefined) return Number(shown)
  const change = (tick - clock.since + 1) / fadeTicks
  return clamp((clock.from ?? 0) + (shown ? change : -change))
}

export function showNext(show: Show, clock: ShowClock, now: ShowNow) {
  const { tick, held, events, standing, mode } = now
  const fixed = !!show.when?.includes('always') || (standing && mode === 'always')
  const holds = show.when?.some((name) => held.has(name))
  const fired = show.on?.some((name) => events.has(name)) || (standing && events.has('hud.peek'))
  const seconds = show.for ?? (standing || show.on ? 3 : 0)
  const until = !fixed && (holds || fired) ? tick + ticksFromSeconds(seconds) : clock.until
  const shown = !!(fixed || holds || tick < until)
  const previous = clock.shown ?? false
  if (previous === shown) return { shown, clock: { ...clock, until, shown, fixed } }
  const from = fixed && clock.shown === undefined ? 1 : shownShare(clock, previous, tick - 1, 0)
  return { shown, clock: { until, shown, fixed, since: tick, from } }
}

type Item = { type: string; player?: number | undefined; show?: Show | undefined }
type Line = Extract<Feedback, { type: 'hud' }>
export type HudWindow = { index: number; tick: number; length: number; clock: ShowClock }
export function showClocks(pieces?: ReadonlyMap<string, { show: Show }>) {
  let previous: string[] = []
  const clocks: ShowClock[] = []
  function advance(items: Item[], values: string[], lines: Line[], tick: number, mode: 0 | 1, motion: 0 | 1 | 2) {
    const shares = items.map((item, index) => {
      const held = new Set<string>()
      const events = new Set<string>()
      for (const line of lines)
        if (line.player === undefined || line.player === item.player) (line.held ? held : events).add(line.name)
      const value = values[index] ?? ''
      if (previous[index] !== undefined && previous[index] !== value) events.add('change')
      const [amount, total] = value.split('/').map(Number)
      if (
        value &&
        (item.type === 'bar' || (item.type === 'count' && total && total > 0)) &&
        Number(amount) <= (total ?? 1) / 4
      )
        held.add('low')
      const piece = pieces?.get(item.type)
      const base: Show = piece?.show ?? defaults[item.type as keyof typeof defaults]
      const show = item.show ? { for: base.for ?? 3, ...item.show } : base
      const next = showNext(show, clocks[index] ?? { until: 0 }, {
        tick,
        held,
        events,
        mode: mode ? 'always' : 'dynamic',
        standing: item.type !== 'action',
      })
      clocks[index] = next.clock
      return shownShare(next.clock, next.shown, tick, motion)
    })
    previous = values
    return shares
  }
  function windows(tick: number): HudWindow[] {
    return clocks.flatMap((clock, index) => {
      const end = clock.shown ? Math.max(tick + 1, clock.until) : (clock.since ?? -fadeTicks) + fadeTicks
      const length = clock.fixed ? Infinity : end - tick
      return length > 0 ? [{ index, tick, length, clock }] : []
    })
  }
  function restore(kept: HudWindow[], tick: number, values: string[], motion: 0 | 1 | 2) {
    previous = values
    clocks.length = 0
    const shares = values.map(() => 0)
    for (const line of kept) {
      if (tick < line.tick || tick >= line.tick + line.length) continue
      clocks[line.index] = line.clock
      shares[line.index] = shownShare(line.clock, !!line.clock.shown, tick, motion)
    }
    return shares
  }
  return Object.assign(advance, { windows, restore })
}

export function badgeClock(events: import('../../events/bus.ts').Events) {
  const pending = new Map<string, Line>()
  events.on('feedback', (lines) => {
    for (const line of lines)
      if (line.type === 'hud' && defaults.badge.on.includes(line.name)) pending.set(line.name, line)
  })
  let clock = showClocks(),
    last = -1
  return (value: string, tick: number, motion: 0 | 1 | 2, mode: 0 | 1, show: Show) => {
    if (tick < last) clock = showClocks()
    last = tick
    const share = clock([{ type: 'badge', show }], [value], [...pending.values()], tick, mode, motion)
    pending.clear()
    return share[0] ?? 0
  }
}
