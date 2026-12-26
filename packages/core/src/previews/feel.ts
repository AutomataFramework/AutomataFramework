import type { Simulation, Renderer, Impact } from '../engine/types.ts'
import { planOf } from '../engine/plan.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { findSubject } from '../subjects/find.ts'
import { ticksPerSecond } from '../numbers/timers.ts'
import { resolveFeel } from '../feel/moment.ts'
import { displayOf, feelFrame, type Frame } from '../feel/display.ts'
import { feel, type FeelTable } from '../feel/table.ts'
import { previewPage } from '../preview-ports/types.ts'
import { seededRandom } from '../numbers/random.ts'

export function feelRow(
  renderer: Renderer,
  simulation: Simulation,
  { event, strength = 1 }: { event: string; strength?: number },
) {
  const { feeling } = planOf(renderer.plan)
  if (!feeling) throw Error('Add createFeel() to preview a row.')
  const table = (simulation.shared(feeling) as { table?: FeelTable }).table ?? simulation.content(feel, 'feel')
  const page = previewPage(rendererHost(renderer))
  const now = renderer.now ?? (() => renderer.milliseconds)
  const start = now()
  const display = displayOf(simulation, () => Math.floor(((now() - start) * ticksPerSecond) / 1000))
  const player = findSubject(simulation, 'player')
  const place = player?.place ?? { x: 0, y: 0 }
  const impact: Impact = {
    strength,
    ...(player && { target: 'player' }),
    direction2D: { x: 1, y: 0 },
    ...('z' in place ? { position3D: place } : { position2D: place }),
  }
  let matched = false
  let sound: ReturnType<NonNullable<typeof page.audio>['open']> | undefined
  const moment = resolveFeel(table, [{ name: event, impact }], 0, (row, hit, scale) => {
    matched = true
    if (row.particles) display.burst(row.particles, hit, scale, 0)
    display.stretch(row, hit, (row.flash?.strength ?? 0) * scale)
    if (row.sound) {
      const { id, gain, pitch = 1, pitchSpread = 0 } = row.sound
      sound = page.audio?.open(simulation)
      sound?.play({ kind: 'sound', id }, gain, pitch * (1 + (seededRandom(0)() * 2 - 1) * pitchSpread))
    }
  })
  if (!matched) throw Error('No feel row for "' + event + '" at this strength.')
  const off = page.feel?.(moment)
  const frame: Frame = { bursts: [], targets: new Map() }
  const draw = () => {
    display.expire()
    display.prepare(renderer, frame)
    const live = renderer.shared(feelFrame)
    live.bursts.push(...frame.bursts)
    for (const [key, value] of frame.targets) live.targets.set(key, value)
  }
  page.effects = draw
  return () => {
    if (page.effects === draw) delete page.effects
    sound?.close()
    off?.()
  }
}
