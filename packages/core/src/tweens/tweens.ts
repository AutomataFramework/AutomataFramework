import { gameTick, frozen } from '../numbers/timers.ts'
import { Events } from '../engine/keys.ts'
import type { Simulation, SimulationState } from '../engine/types.ts'
import { eases } from '../numbers/eases.ts'
import { type TimelineItem, type TweenItem, type TweenState, tweenEnd, tweenValue } from '../numbers/tween-items.ts'
import { slotOf, targetKey, targetName } from './targets.ts'

type Moving = Omit<TweenItem, 'id'>

/** Hitstop holds the game tick still, so everything that moves by it stands still too. */

/** Each track with the tick it starts on. */
const tracksOf = ({ start, tracks }: Omit<TimelineItem, 'id'>): Moving[] =>
  tracks.map(({ at, tween }) => ({ ...tween, start: start + at }))

const timelineEnd = (timeline: Omit<TimelineItem, 'id'>) =>
  Math.max(...tracksOf(timeline).map(tweenEnd), ...timeline.markers.map(({ at }) => timeline.start + at))

// A copy through JSON also parts two tracks that were given one target object.
const copyOf = <Value>(value: Value): Value => JSON.parse(JSON.stringify(value))

function whole(value: unknown, least: number, name: string) {
  if (!Number.isInteger(value) || (value as number) < least)
    throw Error(`${name} must be a whole number, ${least} or more.`)
}

function checkTween(simulation: Simulation, { target, from, to, ticks, ease, repeat }: Omit<Moving, 'start'>) {
  if (!slotOf(simulation, target))
    throw Error(`There is no number at "${targetName(target)}". Give a tween the path or the field of one.`)
  if (!Number.isFinite(from) || !Number.isFinite(to))
    throw Error(`The tween of "${targetName(target)}" needs a number in \`from\` and in \`to\`.`)
  if (!Object.hasOwn(eases, ease)) throw Error(`Unknown ease "${ease}". Use one of: ${Object.keys(eases).join(', ')}.`)
  whole(ticks, 1, '`ticks` of a tween')
  if (repeat) whole(repeat.times, 0, '`times` of a repeat')
}

/** Two may follow each other on one target, but never overlap. */
function checkFree(state: TweenState | undefined, adding: Moving[]) {
  const running = [
    ...(state?.tweens ?? []),
    ...(state?.timelines ?? []).flatMap((timeline) =>
      tracksOf(timeline).map((track) => Object.assign(track, { id: timeline.id })),
    ),
  ].map((item) => ({ id: item.id, key: targetKey(item.target), start: item.start, end: tweenEnd(item) }))
  for (const item of adding) {
    const key = targetKey(item.target)
    const end = tweenEnd(item)
    const first = running.find((other) => other.key === key && other.start < end && item.start < other.end)
    if (first)
      throw Error(
        `"${first.id}" already moves "${targetName(item.target)}". Stop it first, or start this one when it has finished.`,
      )
    running.push({ id: 'an earlier track of this timeline', key, start: item.start, end })
  }
}

// The state is new each time the first one starts, so the tick keeps an old id from naming a later tween.
const newId = (kind: string, { tick, tweens }: SimulationState) => `${kind}-${tick}-${tweens?.next ?? 0}`

function change(state: SimulationState, edit: (tweens: TweenState) => void) {
  const tweens = (state.tweens ??= { next: 0, tweens: [], timelines: [] })
  edit(tweens)
  if (!tweens.tweens.length && !tweens.timelines.length) delete state.tweens
}

/** Animate one number over a given number of ticks and signal completion with Events.tweenFinished.
 * @param simulation - Running game.
 * @param tween - Target, endpoints, duration and easing.
 * @example `startTween(simulation, { target: { game: ['yard', 'x'] }, from: 0, to: 10, ticks: 30, ease: 'linear' })`
 */
export function startTween(simulation: Simulation, tween: Omit<TweenItem, 'id' | 'start'>): string {
  const { state } = simulation
  const item = { ...copyOf(tween), id: newId('tween', state), start: gameTick(state) }
  checkTween(simulation, item)
  checkFree(state.tweens, [item])
  change(state, (tweens) => {
    tweens.next++
    tweens.tweens.push(item)
  })
  return item.id
}

/** Run tweens on a shared clock and fire Events.timelineMarker at each marker.
 * @param simulation - Running game.
 * @param timeline - Tracks and timed markers.
 * @example `startTimeline(simulation, { tracks: [], markers: [] })`
 */
export function startTimeline(simulation: Simulation, timeline: Omit<TimelineItem, 'id' | 'start'>): string {
  const { state } = simulation
  const item = { ...copyOf(timeline), id: newId('timeline', state), start: gameTick(state) }
  for (const { at } of [...item.tracks, ...item.markers]) whole(at, 0, '`at` in a timeline')
  for (const { tween } of item.tracks) checkTween(simulation, tween)
  if (timelineEnd(item) <= item.start) throw Error('A timeline needs a track, or a marker after its start.')
  checkFree(state.tweens, tracksOf(item))
  change(state, (tweens) => {
    tweens.next++
    tweens.timelines.push(item)
  })
  return item.id
}

/**
 * Stops a tween or a timeline where it is, without an event. Does nothing when it has already ended.
 * @param simulation - Simulation that owns the state.
 * @param id - Tween identifier.
 */
export function stopTween(simulation: Simulation, id: string): void {
  if (!simulation.state.tweens) return
  change(simulation.state, (tweens) => {
    tweens.tweens = tweens.tweens.filter((item) => item.id !== id)
    tweens.timelines = tweens.timelines.filter((item) => item.id !== id)
  })
}

/** False when the number is no longer there. */
function move(simulation: Simulation, item: Moving, now: number) {
  const slot = slotOf(simulation, item.target)
  if (!slot) return false
  slot.written(tweenValue(item, now))
  return true
}

/**
 * Moves every item that is not in `advanced` yet, and adds it. An observer can start another one, which then still
 * gets this tick. All numbers are written before the first event, so an observer sees the whole tick.
 */
export function advanceTweens(simulation: Simulation, advanced: Set<object>): void {
  const { state } = simulation
  if (frozen(state)) return // A held game tick must not fire its markers again.
  const now = gameTick(state)
  for (;;) {
    const tweens = state.tweens?.tweens.filter((item) => !advanced.has(item)) ?? []
    const timelines = state.tweens?.timelines.filter((item) => !advanced.has(item)) ?? []
    if (!tweens.length && !timelines.length) return
    const ended = new Set<string>()
    const events: (() => void)[] = []
    for (const item of tweens) {
      advanced.add(item)
      const there = move(simulation, item, now)
      if (there && now < tweenEnd(item)) continue
      ended.add(item.id)
      if (there) events.push(() => simulation.trigger(Events.tweenFinished, { id: item.id }))
    }
    for (const item of timelines) {
      advanced.add(item)
      for (const track of tracksOf(item)) if (now >= track.start && now <= tweenEnd(track)) move(simulation, track, now)
      for (const { at, name } of item.markers)
        if (now === item.start + at)
          events.push(() => simulation.trigger(Events.timelineMarker, { id: item.id, marker: name }))
      if (now >= timelineEnd(item)) ended.add(item.id)
    }
    if (ended.size)
      change(state, (all) => {
        all.tweens = all.tweens.filter(({ id }) => !ended.has(id))
        all.timelines = all.timelines.filter(({ id }) => !ended.has(id))
      })
    for (const fire of events) fire()
  }
}
