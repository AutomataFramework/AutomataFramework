import { direction3D } from '../../audio-sources/panning.ts'
import { dot, length3D, normalize3D, subtract3D } from '../../numbers/vector-3d.ts'
import { clamp } from '../../numbers/numbers.ts'
import { type SoundOptions, type Heard, type Listener2D, placeSound2D } from '../../requests/position.ts'
import { type Listener3D, placeSound3D } from '../../requests/sound-position-3d.ts'

export function placeSource(options: SoundOptions, listener2D?: Listener2D, listener3D?: Listener3D) {
  const { position2D, position3D, mark } = options
  const spatial = position3D && listener3D && placeSound3D(position3D, listener3D, options.reach)
  const { pan, gain } =
    spatial ?? (position2D && listener2D ? placeSound2D(position2D, listener2D, options.reach) : { pan: 0, gain: 1 })
  const panning = position3D && listener3D?.head ? direction3D(position3D, listener3D) : pan
  const offset = position3D && listener3D && subtract3D(position3D, listener3D.position3D)
  const distance = offset && length3D(offset)
  const radialSpeed = offset && options.velocity3D && dot(normalize3D(offset), options.velocity3D)

  function cue(id: string, volume: number, duration: number): Heard | undefined {
    const position = position3D ? { position3D } : position2D && { position2D }
    if (!position || !mark || !(volume > 0)) return
    return {
      id,
      mark,
      ...position,
      pan,
      gain: volume,
      near: (!!spatial || (!!position2D && !!listener2D)) && gain === 1,
      ...(spatial && { bearing: spatial.bearing, facing: 0 }),
      ...(spatial?.lift && { lift: spatial.lift }),
      ...(options.markKind && { markKind: options.markKind }),
      ...(options.danger !== undefined && { danger: options.danger }),
      ...(options.lift && { lift: options.lift }),
      ...(position2D && listener2D?.facing !== undefined && { facing: listener2D.facing }),
      seconds: clamp(duration, 0.4, 3),
    }
  }
  return { gain, pan: position2D || spatial ? panning : undefined, distance, radialSpeed, cue }
}
