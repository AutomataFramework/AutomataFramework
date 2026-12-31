import { flagOf, qualityOf, setFlag, setQuality, type RuleMemory, type Vector2D } from '@automataframework/core'
import type { MapFile } from './schema.ts'

const key = (file: MapFile) => `map.${file.id}.waypoint`

export function readPoint(memory: RuleMemory, name: string): Vector2D | null {
  if (!flagOf(memory, name)) return null
  return { x: Number(qualityOf(memory, name + '.x')), y: Number(qualityOf(memory, name + '.y')) }
}

export function writePoint(memory: RuleMemory, name: string, point: Vector2D): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false
  const x = Math.round(point.x) || 0
  const y = Math.round(point.y) || 0
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return false
  setQuality(memory, name + '.x', x)
  setQuality(memory, name + '.y', y)
  setFlag(memory, name, true)
  return true
}

/**
 * Returns the active waypoint, or null if none is set.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 */
export function mapWaypoint(file: MapFile, memory: RuleMemory): Vector2D | null {
  return readPoint(memory, key(file))
}

/**
 * Replaces the waypoint with a rounded position. Invalid coordinates leave it unchanged.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 * @param position2D - Destination in map units.
 */
export function setWaypoint(file: MapFile, memory: RuleMemory, position2D: Vector2D): boolean {
  return writePoint(memory, key(file), position2D)
}

/**
 * Clears the waypoint and returns whether it was active.
 * @param file - Map definition.
 * @param memory - Rule memory for the current run.
 */
export function clearWaypoint(file: MapFile, memory: RuleMemory): boolean {
  if (!flagOf(memory, key(file))) return false
  setFlag(memory, key(file), false)
  return true
}
