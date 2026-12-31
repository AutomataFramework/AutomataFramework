import { setSoundOcclusion, type Engine, type Place, type SoundOcclusion, type Vector3D } from '@automataframework/core'
import type { SectorOcclusionIndex } from './index.ts'

function point3D(place: Place): Vector3D {
  return 'z' in place ? place : { x: place.x, y: place.y, z: 0 }
}

/**
 * Halves sound transmission for each wall down to a minimum of 6%. A 2D place lies at z = 0.
 * @param index - Sector boundaries and current door and partition states.
 */
export function sectorSoundOcclusion(index: SectorOcclusionIndex): SoundOcclusion {
  return (ear, sound) => Math.max(0.06, 0.5 ** index.wallsBetween(point3D(ear), point3D(sound)))
}

export function connectSoundOcclusion(engine: Engine, index: SectorOcclusionIndex) {
  setSoundOcclusion(engine, sectorSoundOcclusion(index))
}
