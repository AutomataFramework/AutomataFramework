import type { CardFrame2D } from '@automataframework/core'
import { channels } from '../../materials/colour.ts'
import { lantern, type LookLamp } from '../../light/lamps.ts'
import { radialLimit } from '../../shaders/shared/lamps.ts'

export function cardLighting(frame?: CardFrame2D['radial']) {
  const lamps: LookLamp[] = []
  if (!frame?.lamps.length) return { lamps, radial: undefined }
  const { strip, softSamples, maximumPenumbra, pixelsPerUnit, pixelArt } = frame
  const settings = new Float32Array(radialLimit * 4)
  const samples = maximumPenumbra >= 1 ? Math.floor(softSamples / 2) : 0
  for (const [index, lamp] of frame.lamps.entries()) {
    const { id, position3D, colour, intensity, range, direction3D, cone, plane, radius, row, softness, scene } = lamp
    settings.set([radius, row, samples ? softness : 0, Number(scene)], index * 4)
    lamps.push({
      ...lantern(position3D, 'none', 0, range, channels(colour)),
      id,
      power: { retro: intensity, physical: intensity * 400 * Math.PI },
      ...(direction3D && cone && { axis3D: direction3D, cone }),
      reserved: [-(index + 1), plane],
    })
  }
  const filter = [pixelsPerUnit, pixelArt ? 1 : 0, samples, maximumPenumbra]
  return { lamps, radial: { strip, settings, filter } }
}
