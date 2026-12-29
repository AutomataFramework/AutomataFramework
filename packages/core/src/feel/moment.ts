import type { Impact } from '../engine/types.ts'
import type { FeelEntry, FeelTable } from './table.ts'
import { clamp, inverseLerp } from '../numbers/numbers.ts'

/** Records an event that contributes to game feedback. */
export type FeltEvent = { name: string; impact: Impact }
type Request = { entry: string; impact: Impact }
/** Combines feedback active at one instant. */
export type FeelMoment = {
  trauma: number
  kickPercent: number
  kickDirection: readonly [number, number, number]
  hitstopTicks: number
  slowMotion?: { scale: number; untilTick: number }
  flash: number
  haptics?: { strength: number; milliseconds: number; phone: boolean }
  sounds: readonly Request[]
  particles: readonly Request[]
}

/**
 * Resolves event feedback for a simulation tick.
 * @param table - Feedback definitions.
 * @param events - Events to combine.
 * @param tick - Current simulation tick.
 */
export function combineFeel(table: FeelTable, events: readonly FeltEvent[], tick: number): FeelMoment {
  return resolveFeel(table, events, tick)
}

export function resolveFeel(
  table: FeelTable,
  events: readonly FeltEvent[],
  tick: number,
  present?: (row: FeelEntry, impact: Impact, scale: number) => void,
): FeelMoment {
  const sounds: Request[] = []
  const particles: Request[] = []
  const moment: FeelMoment = {
    trauma: 0,
    kickPercent: 0,
    kickDirection: [0, 0, 0],
    hitstopTicks: 0,
    flash: 0,
    sounds,
    particles,
  }
  for (const { name, impact } of events) {
    const strength = clamp(impact.strength ?? 1)
    const row = table.entries.find((entry) => entry.event === name && strength >= (entry.fromStrength ?? 0))
    if (!row) continue
    const scale = row.scaleByStrength ? strength : 1
    present?.(row, impact, scale)
    const kick = (row.camera?.kickPercent ?? 0) * scale
    if (kick > moment.kickPercent) {
      const direction = impact.direction3D ?? impact.direction2D
      moment.kickPercent = kick
      moment.kickDirection = [direction?.x ?? 0, direction?.y ?? 0, impact.direction3D?.z ?? 0]
    }
    moment.trauma = Math.max(moment.trauma, (row.camera?.trauma ?? 0) * scale)
    moment.flash = Math.max(moment.flash, (row.flash?.strength ?? 0) * scale)
    moment.hitstopTicks = Math.max(moment.hitstopTicks, row.hitstopTicks ?? 0)
    if (row.haptics) {
      const { strength: maximum, minimumStrength, milliseconds, phone = false } = row.haptics
      const threshold = row.fromStrength ?? 0
      const vibration =
        minimumStrength === undefined || threshold === 1
          ? maximum
          : maximum * clamp(inverseLerp(threshold, 1, strength), minimumStrength)
      if (vibration > (moment.haptics?.strength ?? 0)) moment.haptics = { strength: vibration, milliseconds, phone }
    }
    if (row.slowMotion)
      moment.slowMotion = {
        scale: Math.min(moment.slowMotion?.scale ?? 1, row.slowMotion.scale),
        untilTick: Math.max(moment.slowMotion?.untilTick ?? 0, tick + row.slowMotion.ticks),
      }
    if (row.sound) sounds.push({ entry: row.id, impact })
    if (row.particles) particles.push({ entry: row.id, impact })
  }
  return moment
}
