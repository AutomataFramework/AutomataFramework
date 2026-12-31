import { setSoundOcclusion, type Engine, type Place, type SoundOcclusion, type Vector3D } from '@automataframework/core'

type WallQuery = { wallsBetween(from3D: Vector3D, to3D: Vector3D): number }

function point3D(place: Place): Vector3D {
  return 'z' in place ? place : { x: place.x, y: place.y, z: 0 }
}

export function soundThroughWalls(index: WallQuery): SoundOcclusion {
  return (ear, sound) => Math.max(0.06, 0.5 ** index.wallsBetween(point3D(ear), point3D(sound)))
}

export function connectSoundOcclusion(engine: Engine, index: WallQuery) {
  setSoundOcclusion(engine, soundThroughWalls(index))
}
