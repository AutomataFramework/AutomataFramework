import { rendererShared } from '../engine/keys.ts'
import type { Renderer, Simulation, Impact } from '../engine/types.ts'
import { thingOf } from '../subjects/find.ts'
import { emitter, type Emitter } from '../emitters/schema.ts'
import type { EmitterTime } from '../emitters/particles.ts'
import { checking } from '../lib/development.ts'
import { gameTick, ticksPerSecond } from '../numbers/timers.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { motionLevel, shakeStrength } from '../feedback-requests/motion.ts'
import { scale2D, type Vector2D } from '../numbers/vector-2d.ts'
import {
  addCameraKick,
  addCameraTrauma,
  cameraShakeState,
  cameraTrauma,
  sampleCameraShake,
  type CameraShakeSample,
  type CameraShakeState,
} from '../camera-shake/shake.ts'
import { squashResponses } from './squash.ts'
import type { FeelEntry } from './table.ts'

type Burst = { file: Emitter; startTick: number; impact: Impact }
type Flash = { startTick: number; ticks: number; impact: Impact; flash: number }
type Shake = { tick: number; strength: number; seed: number }
export type Frame = {
  shake?: { state: CameraShakeState; time: number; legacy?: Shake | undefined } | undefined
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
 * Samples camera motion at the current rendering time with the player's preferences applied.
 * @param renderer - Renderer for the current view.
 */
export function cameraShake(renderer: Renderer): CameraShakeSample | undefined {
  if (!renderer.plan?.moduleNames?.includes('feel')) return
  const motion = motionLevel(renderer)
  const shake = renderer.shared(feelFrame).shake
  if (!shake || motion >= 2) return
  const gain = shakeStrength(renderer) * (motion === 1 ? 0.5 : 1)
  const sample = sampleCameraShake(shake.state, shake.time)
  if (!gain || !(sample.amount || sample.kick2D.x || sample.kick2D.y)) return
  return {
    across: sample.across * gain,
    up: sample.up * gain,
    roll: motion === 1 ? 0 : sample.roll * gain,
    kick2D: scale2D(sample.kick2D, gain),
    amount: sample.amount * gain,
  }
}

/**
 * Returns the remaining trauma and its seed. Legacy: prefer cameraShake.
 * @param renderer - Renderer for the current view.
 */
export function feelShake(renderer: Renderer): Readonly<Shake> | undefined {
  if (!renderer.plan?.moduleNames?.includes('feel')) return
  return renderer.shared(feelFrame).shake?.legacy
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
  let shake = cameraShakeState()
  const responses = squashResponses()
  function kick(strength: number, direction2D: Vector2D) {
    shake = addCameraKick(shake, strength, direction2D, clock())
  }
  function impulse(strength: number, seed: number) {
    shake = addCameraTrauma(shake, strength, clock(), seed)
  }
  let bursts: Burst[] = []
  let flashes: Flash[] = []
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
    if (row.squash) responses.hit(subject.key, impact, now, row.squash.amount, row.squash.ticks)
    if (row.flash) flashes.push({ startTick: now, ticks: row.squash?.ticks ?? 0, impact, flash })
  }
  // Keep earlier bursts visible. The corrected ticks rebuild their own bursts, including identical copies.
  function rewind() {
    const now = clock()
    shake = cameraShakeState()
    responses.clear()
    bursts = bursts.filter(({ startTick }) => startTick < now)
    flashes = flashes.filter(({ startTick }) => startTick < now)
    flashed = flashes.reduce((last, item) => (item.flash ? Math.max(last, item.startTick) : last), -Infinity)
  }
  function expire() {
    const now = clock()
    if (bursts.length) bursts = bursts.filter(({ file, startTick }) => now - startTick < file.life * ticksPerSecond)
    if (flashes.length)
      flashes = flashes.filter(({ startTick, ticks }) => now - startTick < Math.max(ticks, ticksPerSecond / 3))
    responses.expire(now)
  }
  function prepare(renderer: Renderer, frame = renderer.shared(feelFrame)) {
    frame.targets.clear()
    frame.bursts.length = 0
    const motion = rendererHost(renderer).motion
    const tick = clock()
    const time = tick + renderer.tickProgress
    const strength = cameraTrauma(shake, time)
    const camera = (frame.shake ??= { state: shake, time })
    // Legacy camera rigs start a new impulse when the reference changes.
    if (!strength) camera.legacy = undefined
    else if (!camera.legacy || camera.legacy.tick !== shake.tick || camera.legacy.seed !== shake.seed)
      camera.legacy = { tick: shake.tick, strength, seed: shake.seed }
    else camera.legacy.strength = strength
    camera.state = shake
    camera.time = time
    for (const request of bursts) {
      if (motion && request.file.lessMotion === 'none') continue
      const { startTick } = request
      frame.bursts.push({
        ...request,
        time: { startTick, tick: motion ? startTick : tick, tickProgress: motion ? 0 : renderer.tickProgress },
      })
    }
    function show(impact: Impact, squash: number, flash: number) {
      const subject = thingOf(simulation, impact.target!, impact.player)
      if (!subject) return
      const target = subject.source as { position2D?: object; position3D?: object } | undefined
      for (const source of [subject.source, target?.position2D, target?.position3D, subject.entity, subject.key]) {
        if (source === undefined) continue
        const prior = frame.targets.get(source)
        frame.targets.set(source, {
          squash: squash || prior?.squash || 0,
          flash: Math.max(prior?.flash ?? 0, flash),
        })
      }
    }
    const gain = 1 - motion / 2
    for (const { impact, state } of responses.draw(tick)) show(impact, state.value * gain, 0)
    for (const { impact, startTick, flash } of flashes) {
      const age = Math.max(0, tick - startTick - 1 + renderer.tickProgress)
      show(impact, 0, Number(rendererHost(renderer).hitFlash) * flash * Math.max(0, 1 - age / 18) * gain)
    }
  }
  return { impulse, kick, burst, stretch, rewind, expire, prepare }
}
