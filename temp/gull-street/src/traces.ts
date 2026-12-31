import { gameTick, random, ticksFromSeconds } from '@automataframework/core'
import type { Play, Trace } from './things.ts'

export const lasts: Record<Trace['kind'], number> = {
  smoke: ticksFromSeconds(1.1),
  dust: ticksFromSeconds(0.8),
  spark: ticksFromSeconds(0.5),
  water: ticksFromSeconds(0.9),
}
const speeds: Record<Trace['kind'], readonly [number, number]> = {
  smoke: [0.7, 0.9],
  dust: [0.6, 0.5],
  spark: [4.5, 3.6],
  water: [0.9, 7.5],
}
export function leave(simulation: Play, kind: Trace['kind'], x: number, y: number, z: number, size: number) {
  const [wide, high] = speeds[kind]
  const { traces } = simulation.game
  const loose = () => (random(simulation) - 0.5) * 2 * wide
  traces.push({
    kind,
    x,
    y,
    z,
    vx: loose(),
    vy: high * (0.6 + random(simulation) * 0.5),
    vz: loose(),
    tick: gameTick(simulation),
    size: size * (0.8 + random(simulation) * 0.5),
  })
  if (traces.length > 130) traces.shift()
}
export function fadeTraces(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  game.traces = game.traces.filter((trace) => now - trace.tick < lasts[trace.kind])
  for (const trace of game.traces) {
    trace.x += trace.vx / 60
    trace.y += trace.vy / 60
    trace.z += trace.vz / 60
    if (trace.kind === 'spark' || trace.kind === 'water') trace.vy -= 9.8 / 60
    else {
      trace.vx *= 0.96
      trace.vy *= 0.97
      trace.vz *= 0.96
    }
    if (trace.y < 0.04 && trace.vy < 0) trace.vy *= -0.3
  }
}
