import { physicalEV100 } from '../../camera-physical/exposure.ts'
import type { PhysicalCamera } from '../../camera-physical/schema.ts'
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
  { hdr, antiAliasing, upscale }: Pick<PassSettings, 'hdr' | 'antiAliasing'> & Partial<Pick<PassSettings, 'upscale'>>,
  width: number,
  height: number,
  metered = false,
) {
  let index = 0
  return (matrix: Float32Array, eye: Vector3D, physical?: PhysicalCamera) => {
    const { film = {}, water, lightAreas, sun } = settings
    const manual = physical ? physicalEV100(physical) : film.manualEV100
    const measured = metered && !physical
    const exposure =
      manual !== undefined
        ? 2 ** (referenceEV - manual)
        : film.lighting
          ? areaExposure3D(eye, film.lighting.lux, lightAreas)
          : hdr
            ? 1
            : areaExposure3D(eye, sun?.lux ?? 100000, lightAreas)
    const data = filmData3D(film, measured ? 1 : exposure)
    const projection =
      (antiAliasing === 'temporal' || upscale === 'temporal') && !film.lessMotion && film.jitter !== false
        ? jitter3D(matrix, width, height, index, data)
        : matrix.slice()
    if (film.lighting || physical) data[filmOffset.hasFixedExposure] = Number(!measured)
    data[filmOffset.hasPreviousFrame] = Number(index++ > 0)
    data.set([width, height], filmOffset.size)
    data.set([eye.x, eye.y, eye.z, water?.height ?? 0], filmOffset.eye)
    data.set(projection, filmOffset.projection)
    if (water)
      data.set([...water.bounds, ...(water.flow ?? [0.1, 0.04]), water.depth ?? 0.6, 1], filmLayout.waterBounds.x)
    return { projection, data }
  }
}
