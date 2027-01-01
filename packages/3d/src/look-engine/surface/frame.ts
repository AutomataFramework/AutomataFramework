import { filmOffset, filmLayout } from '../../shaders/shared/layout.ts'
import type { PassSettings } from '../../appearance/types.ts'
import type { Sun } from '../../sky/gradient/sky.ts'
import type { Vector3D } from '@automataframework/core'
import { type Film, filmData3D } from './grade.ts'
import { areaExposure3D, referenceEV, type ExposureArea } from '../quality/meter.ts'
import type { Water } from '../../water/pond.ts'
import { jitter3D } from './resolve.ts'
export type FrameEffects3D = { film?: Film; water?: Water | undefined; lightAreas?: ExposureArea[]; sun?: Sun }
export function cameraFrame3D(
  settings: FrameEffects3D,
  { hdr, antiAliasing }: Pick<PassSettings, 'hdr' | 'antiAliasing'>,
  width: number,
  height: number,
  metered = false,
) {
  let index = 0
  return (matrix: Float32Array, eye: Vector3D) => {
    const { film = {}, water, lightAreas, sun } = settings
    const exposure =
      film.manualEV100 !== undefined
        ? 2 ** (referenceEV - film.manualEV100)
        : film.lighting
          ? areaExposure3D(eye, film.lighting.lux, lightAreas)
          : hdr
            ? 1
            : areaExposure3D(eye, sun?.lux ?? 100000, lightAreas)
    const data = filmData3D(film, metered ? 1 : exposure)
    const projection =
      antiAliasing === 'temporal' && !film.lessMotion && film.jitter !== false
        ? jitter3D(matrix, width, height, index, data)
        : matrix.slice()
    if (film.lighting) data[filmOffset.hasFixedExposure] = Number(!metered)
    data[filmOffset.hasPreviousFrame] = Number(index++ > 0)
    data.set([width, height], filmOffset.size)
    data.set([eye.x, eye.y, eye.z, water?.height ?? 0], filmOffset.eye)
    data.set(projection, filmOffset.projection)
    if (water)
      data.set([...water.bounds, ...(water.flow ?? [0.1, 0.04]), water.depth ?? 0.6, 1], filmLayout.waterBounds.x)
    return { projection, data }
  }
}
