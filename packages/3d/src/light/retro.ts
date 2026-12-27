import type { Vector3D } from '@automataframework/core'
import type { EffectSettings } from '../effects/settings.ts'
import { areaAt, regionDepth } from './areas.ts'

/** Describes lighting for a retro draw. */
export type RetroLight = Extract<EffectSettings['lightings'][string], { mode: 'retro' }>
/**
 * Selects a local retro light or falls back to frame lighting.
 * @param lighting - Scene lighting regions.
 * @param position3D - World position to sample.
 * @param frame - Default frame lighting.
 * @param figure - Whether the surface belongs to a figure.
 */
export function retroLight(
  lighting: Parameters<typeof areaAt>[0],
  position3D: Vector3D,
  frame: RetroLight,
  figure = false,
): RetroLight {
  const area = areaAt(lighting, position3D)
  if (!area || area.lighting.mode !== 'retro') return frame
  const light = area.lighting
  if (!figure) return light
  const share = Math.max(0, regionDepth(area, position3D) / 0.5)
  if (share >= 1) return light
  const next =
    areaAt({ ...lighting, areas: lighting.areas.filter((other) => other !== area) }, position3D)?.lighting ?? frame
  if (next.mode !== 'retro') return light
  if (share === 0) return next
  const mix = (a: number, b: number) => a * share + b * (1 - share)
  const { direction3D, tint } = light
  return {
    mode: 'retro',
    level: mix(light.level, next.level),
    sun: mix(light.sun, next.sun),
    direction3D: {
      x: mix(direction3D.x, next.direction3D.x),
      y: mix(direction3D.y, next.direction3D.y),
      z: mix(direction3D.z, next.direction3D.z),
    },
    tint: {
      red: mix(tint.red, next.tint.red),
      green: mix(tint.green, next.tint.green),
      blue: mix(tint.blue, next.tint.blue),
    },
  }
}
