import { rendererShared } from '../engine/keys.ts'
import type { Renderer, Simulation, Impact } from '../engine/types.ts'
import { thingOf } from '../subjects/find.ts'
import { emitter, type Emitter } from '../emitters/schema.ts'
import type { EmitterTime } from '../emitters/particles.ts'
import { checking } from '../lib/development.ts'
import { gameTick, ticksPerSecond } from '../numbers/timers.ts'
import { rendererHost } from '../simulation/renderer.ts'
import type { FeelEntry } from './table.ts'

type Burst = { file: Emitter; startTick: number; impact: Impact }
type Stretch = { startTick: number; amount: number; ticks: number; impact: Impact; flash: number }
type Shake = { tick: number; strength: number; seed: number }
export type Frame = {
  shake?: Shake | undefined
  bursts: (Burst & { time: EmitterTime })[]
  targets: Map<unknown, { squash: number; flash: number }>
}
export const feelFrame = rendererShared<Frame>('feel frame', {
  create: () => ({ bursts: [], targets: new Map() }),
  shutdown(frame) {
    frame.shake = undefined
    frame.targets.clear()
    frame.bursts.length = 0
  },
})

/**
 * Latest camera impulse from the feel table, without consuming the shell's feedback queue.
 * @param renderer - Renderer for the current view.
 */
export function feelShake(renderer: Renderer): Readonly<Shake> | undefined {
  if (renderer.plan?.moduleNames?.includes('feel')) return renderer.shared(feelFrame).shake
}

/**
 * Returns particle bursts prepared by the feel module.
 * @param renderer - Renderer for the current view.
 */
export function feelParticles(renderer: Renderer) {
  return renderer.plan?.moduleNames?.includes('feel') ? renderer.shared(feelFrame).bursts : []
}

/**
 * Finds feedback associated with a source in the current frame.
 * @param renderer - Renderer for the current view.
 * @param source - Source key to look up.
 */
export function feelTarget(renderer: Renderer, source: unknown) {
  if (renderer.plan?.moduleNames?.includes('feel')) return renderer.shared(feelFrame).targets.get(source)
}

export function displayOf(simulation: Simulation, clock = () => gameTick(simulation)) {
  let shake: Shake | undefined
  function impulse(strength: number, seed: number) {
    shake = { tick: clock(), strength, seed }
  }
  let bursts: Burst[] = []
  let stretches: Stretch[] = []
  let flashed = -Infinity
  function burst(id: string, impact: Impact, scale: number, seed: number) {
    const source = simulation.content<Emitter>(emitter.name, id)
    const count = Math.round(source.count * scale)
    if (!count) return
    const file = { ...source, count, seed: source.seed ^ seed }
    bursts.push({ file, startTick: clock(), impact })
  }
  function stretch(row: FeelEntry, impact: Impact, flash: number) {
    if (impact.target === undefined || (!row.squash && !flash)) return
    const subject = thingOf(simulation, impact.target, impact.player)
    if (!subject && checking) throw Error('No feel target named "' + impact.target + '".')
    if (!subject) return
    const now = clock()
    if (flash && now !== flashed) {
      if (now - flashed < ticksPerSecond / 3) flash = 0
      else flashed = now
    }
    const { amount = 0, ticks = 0 } = row.squash ?? {}
    stretches.push({ startTick: clock(), impact, amount, ticks, flash })
  }
  // Keep earlier bursts visible. The corrected ticks rebuild their own bursts, including identical copies.
  function rewind() {
    const now = clock()
    if (shake && shake.tick >= now) shake = undefined
    bursts = bursts.filter(({ startTick }) => startTick < now)
    stretches = stretches.filter(({ startTick }) => startTick < now)
    flashed = stretches.reduce((last, item) => (item.flash ? Math.max(last, item.startTick) : last), -Infinity)
  }
  function expire() {
    const now = clock()
    if (bursts.length) bursts = bursts.filter(({ file, startTick }) => now - startTick < file.life * ticksPerSecond)
    if (stretches.length)
      stretches = stretches.filter(({ startTick, ticks }) => now - startTick < Math.max(ticks, ticksPerSecond / 3))
  }
  function prepare(renderer: Renderer, frame = renderer.shared(feelFrame)) {
    frame.shake = shake
    frame.targets.clear()
    frame.bursts.length = 0
    const motion = rendererHost(renderer).motion
    const tick = clock()
    for (const request of bursts) {
      if (motion && request.file.lessMotion === 'none') continue
      const { startTick } = request
      frame.bursts.push({
        ...request,
        time: { startTick, tick: motion ? startTick : tick, tickProgress: motion ? 0 : renderer.tickProgress },
      })
    }
    for (const { impact, startTick, amount, ticks, flash } of stretches) {
      const subject = thingOf(simulation, impact.target!, impact.player)
      if (!subject) continue
      const age = Math.max(0, tick - startTick - 1 + renderer.tickProgress)
      const share = ticks ? Math.min(1, age / ticks) : 1
      const squash = amount * Math.cos(share * 3 * Math.PI) * (1 - share) ** 2 * (1 - motion / 2)
      const brightness = Number(rendererHost(renderer).hitFlash) * flash * Math.max(0, 1 - age / 18) * (1 - motion / 2)
      const target = subject.source as { position2D?: object; position3D?: object } | undefined
      for (const source of [subject.source, target?.position2D, target?.position3D, subject.entity, subject.key]) {
        if (source === undefined) continue
        const prior = frame.targets.get(source)
        frame.targets.set(source, {
          squash: prior && Math.abs(prior.squash) > Math.abs(squash) ? prior.squash : squash,
          flash: Math.max(prior?.flash ?? 0, brightness),
        })
      }
    }
  }
  return { impulse, burst, stretch, rewind, expire, prepare }
}
