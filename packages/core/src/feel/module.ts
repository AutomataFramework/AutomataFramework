import { inspecting } from '../preview-ports/enabled.ts'
import { previewPage } from '../preview-ports/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { sceneEffects } from '../game-actions/scene.ts'
import { takeEffects } from '../simulation/run.ts'
import { sharedCache } from '../engine/keys.ts'
import { feelEvents, planOf } from '../engine/plan.ts'
import type { Module, Simulation, Impact } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { seededRandom } from '../numbers/random.ts'
import { hashText } from '../lib/hash-json.ts'
import { slowMotion } from '../runtime/game.ts'
import { pairedBuzz } from '../feedback-requests/buzz.ts'
import { feedback, hitFlash, shake } from '../requests/player-feedback.ts'
import { playSound } from '../requests/position.ts'
import { feel, type FeelTable, type FeelEntry } from './table.ts'
import { resolveFeel, type FeltEvent, type FeelMoment } from './moment.ts'
import { displayOf, feelFrame } from './display.ts'

function send(simulation: Simulation, moment: FeelMoment) {
  if (moment.trauma) shake(simulation, moment.trauma)
  if (moment.flash) hitFlash(simulation, moment.flash)
  if (moment.kickPercent)
    feedback(simulation, { type: 'kick', strength: moment.kickPercent / 100, direction: moment.kickDirection })
  if (moment.haptics) {
    const { strength, milliseconds, phone } = moment.haptics
    feedback(simulation, { type: 'rumble', strength, milliseconds, ...(!phone && { phone: false as const }) })
    if (phone && strength) pairedBuzz(simulation, milliseconds)
  }
  if (moment.hitstopTicks) {
    const state = simulation.state
    const pace = (state.pace ??= { frozenTicks: 0 })
    pace.frozenUntil = Math.max(pace.frozenUntil ?? 0, state.tick + 1 + moment.hitstopTicks)
  }
}

function receiver(simulation: Simulation, table?: FeelTable) {
  const display = displayOf(simulation)
  const events: FeltEvent[] = []
  const seed = simulation.state.seed
  let slow: FeelMoment['slowMotion']
  const defaults = new Map<string, FeelEntry>()
  let previous: FeelTable | undefined
  let merged: FeelTable
  function currentTable() {
    const source = table ?? simulation.content(feel, 'feel')
    if (!defaults.size) return source
    if (previous !== source) {
      const extra = [...defaults.values()].filter((row) => !source.entries.some((entry) => entry.event === row.event))
      merged = { ...source, entries: [...source.entries, ...extra] }
      previous = source
    }
    return merged
  }
  function hear(name: string, payload: unknown) {
    const source = currentTable()
    if (!source.entries.some((row) => row.event === name)) return
    const impact = (payload ?? {}) as Impact
    events.push({
      name,
      impact: {
        ...impact,
        ...(impact.position2D && { position2D: { x: impact.position2D.x, y: impact.position2D.y } }),
        ...(impact.position3D && {
          position3D: { x: impact.position3D.x, y: impact.position3D.y, z: impact.position3D.z },
        }),
        ...(impact.direction2D && { direction2D: { ...impact.direction2D } }),
        ...(impact.direction3D && { direction3D: { ...impact.direction3D } }),
      },
    })
  }
  function present(row: FeelEntry, impact: Impact, scale: number) {
    const stream = seed ^ gameTick(simulation) ^ Number(BigInt.asIntN(32, hashText(row.id)))
    if (row.sound) {
      const { id, pitch = 1, pitchSpread = 0, gain = 1 } = row.sound
      const playbackRate = pitch * (1 + (seededRandom(stream)() * 2 - 1) * pitchSpread)
      const { position2D, position3D } = impact
      playSound(simulation, id, {
        volume: gain,
        pitch: 0,
        playbackRate,
        ...(position3D ? { position3D } : position2D ? { position2D } : {}),
      })
    }
    if (row.particles) display.burst(row.particles, impact, scale, stream)
    display.stretch(row, impact, (row.flash?.strength ?? 0) * scale)
  }
  function finish() {
    const tick = gameTick(simulation)
    display.expire()
    if (slow && tick >= slow.untilTick) slow = undefined
    if (events.length) {
      const source = currentTable()
      const moment = resolveFeel(source, events, tick, present)
      if (moment.trauma) display.impulse(moment.trauma, seed)
      if (moment.kickPercent) {
        const [x, y, z] = moment.kickDirection
        display.kick(moment.kickPercent / 100, { x, y: y || -z })
      }
      send(simulation, moment)
      if (moment.slowMotion)
        slow = {
          scale: Math.min(slow?.scale ?? 1, moment.slowMotion.scale),
          untilTick: Math.max(slow?.untilTick ?? 0, moment.slowMotion.untilTick),
        }
      events.length = 0
    }
    if (slow) slowMotion(simulation, slow.scale)
  }
  function rewind() {
    slow = undefined
    events.length = 0
    display.rewind()
  }
  return {
    ...(inspecting && { table }),
    defaults(entries: readonly FeelEntry[]) {
      for (const row of entries) {
        if (defaults.get(row.id) === row) continue
        defaults.set(row.id, row)
        previous = undefined
      }
    },
    hear,
    finish,
    rewind,
    prepare(renderer: Parameters<typeof display.prepare>[0]) {
      for (const { emitter, impact } of takeEffects(simulation, sceneEffects))
        display.burst(emitter, impact, 1, seed ^ gameTick(simulation))
      display.prepare(renderer)
      if (inspecting) previewPage(rendererHost(renderer)).effects?.()
    },
  }
}

/**
 * Creates a feedback module from an optional event table.
 * @param table - Mapping from events to feedback.
 */
export function createFeel(table?: FeelTable): Module {
  const supplied = table && feel.schema.parse(table)
  const key = sharedCache('feel events', { create: (simulation) => receiver(simulation, supplied) })
  const module = {
    name: 'feel',
    [feelEvents]: key,
    build(engine) {
      engine.kinds(feel).shared(key, feelFrame)
    },
  } satisfies Module & { [feelEvents]: typeof key }
  return module
}

/**
 * Registers fallback rows for events absent from this simulation's feel table.
 * Reusing an id replaces that default. Games without a feel module ignore registration.
 * @param simulation - Simulation that receives the defaults.
 * @param entries - Rows in matching order.
 */
export function registerFeelDefaults(simulation: Simulation, entries: readonly FeelEntry[]): void {
  const { feeling } = planOf(simulation.plan)
  if (!feeling) return
  const listener = simulation.shared(feeling) as ReturnType<typeof receiver>
  listener.defaults(entries)
}
