import { presentationOf } from '../engine/plan.ts'
import type { Engine } from '../engine/types.ts'
import type { Place } from '../view/stage.ts'
import { clamp } from '../numbers/numbers.ts'

/** Returns the share of a sound that passes from one place to the other, from 0 to 1. */
export type SoundOcclusion = (ear: Place, sound: Place) => number

const key = Symbol('sound occlusion')
type Port = { read: SoundOcclusion | null; listeners: Set<() => void> }

export function soundPort(owner?: object) {
  const ports = owner && presentationOf(owner)
  if (!ports) return
  let port = ports.get(key) as Port | undefined
  if (!port) {
    port = { read: null, listeners: new Set() }
    ports.set(key, port)
  }
  return port
}

/**
 * Attenuates and filters positioned sounds for this engine without changing simulation hearing.
 * @param engine - Engine whose voices follow the listener.
 * @param occlusion - Transmission from the ear to the sound, or null to restore unfiltered playback.
 * @example `setSoundOcclusion(engine, (ear, sound) => crossesWall(ear, sound) ? 0.5 : 1)`
 */
export function setSoundOcclusion(engine: Engine, occlusion: SoundOcclusion | null): void {
  const port = soundPort(engine)!
  port.read = occlusion
  for (const refresh of port.listeners) refresh()
}

export function transmission(port: Port | undefined, ear?: Place, sound?: Place) {
  if (!port?.read || !ear || !sound) return 1
  const factor = port.read(ear, sound)
  return Number.isNaN(factor) ? 1 : clamp(factor)
}
