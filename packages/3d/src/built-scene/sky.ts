import { attachment } from '../geometry/attachment.ts'
import type { BuiltMesh } from './types.ts'

// A shell read without light has a synthetic open sky. Keep it distinct from a real open courtyard.
export const measuredSky = attachment<Uint8Array, boolean>()
export type BakedSky = 'field' | 'atlas' | false

export function bakedSkySource(mesh: BuiltMesh, mapped: boolean): BakedSky {
  if (mesh.probePivot3D) return false
  const measured = measuredSky.get(mesh.sky)
  if (measured !== undefined) return measured && 'field'
  return mapped && 'atlas'
}

// Probes replace a manually assigned atlas. An independent light field still describes the sky.
export function usesBakedSky(source: BakedSky | undefined, probes: boolean) {
  return source === 'field' || (source === 'atlas' && !probes)
}
