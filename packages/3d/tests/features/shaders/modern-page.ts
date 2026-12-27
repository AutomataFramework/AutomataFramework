import { lightLength } from '../../../src/shaders/modern/frame/layout.ts'
export { shadows } from './modern-shadows.ts'
import { picture, depthPicture } from './modern-fixture.ts'
export { forward } from './modern-draw.ts'
import { type InputValue, type ShaderSource } from '@automataframework/core/render'
import { drawGraphScreen as drawScreen } from '../render-graph/reference.ts'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import {
  modernBloomDown,
  modernBloomUp,
  modernComposite,
  modernExposure,
} from '../../../src/shaders/modern/meter/bloom.ts'
import { modernCopy, modernPresent, modernTemporal } from '../../../src/shaders/modern/screen/resolve.ts'
import { modernBlur, modernOcclusion } from '../../../src/shaders/modern/occlusion/horizons.ts'
import { modernWater } from '../../../src/shaders/modern/water/surface.ts'
import { width, height, filmData, shades, depths, distances, roughness, grey } from './modern-screen.ts'
export { numbers } from './modern-samples.ts'
export { compute } from './modern-compute.ts'

const normals = roughness.flatMap((value) => [0.5, 1, 0.5, value])

export const screens = (api: Api) =>
  withOwner(api, async (owner) => {
    const film = filmData()
    const image = picture(owner, 'scene', shades.flatMap(grey))
    const bright = picture(
      owner,
      'bright',
      shades.flatMap((v) => [(v * 2) / 255, (v * 2) / 255, (v * 2) / 255, 1]),
      true,
    )
    const velocity = picture(
      owner,
      'motion',
      shades.flatMap(() => [0.25, 0, 0, 1]),
      true,
    )
    const history = picture(
      owner,
      'last',
      shades.flatMap(() => grey(180)),
    )
    const detail = picture(
      owner,
      'detail',
      shades.flatMap(() => grey(60)),
    )
    const meter = picture(
      owner,
      'light',
      shades.flatMap(() => grey(128)),
    )
    const normal = picture(owner, 'normal', normals, true)
    const occlusion = picture(
      owner,
      'ao',
      shades.flatMap((v, i) => [v / 255, 1, distances[i]!, 1]),
      true,
    )
    const draw = async (source: ShaderSource, inputs: Record<string, InputValue>, features: string[] = []) => {
      const size = source === modernExposure ? { width: 1, height: 1 } : { width, height }
      return [...(await drawScreen(owner, source, size, { inputs, choice: { features } }))]
    }
    const composite = { image, glow: detail, meter, film }
    const bins = owner.texture('bins', { width: 65, height: 1, format: 'rgba32float', use: ['read'] })
    const values = new Float32Array(65 * 4)
    values[64 * 4] = 0.75
    bins.write(values)
    const manual = film.slice()
    manual[19] = 1
    return {
      gpu: owner.gpu.name,
      results: {
        copy: await draw(modernCopy, { image }),
        occluded: await draw(modernCopy, { image, normal, occlusion }, ['OCCLUSION']),
        temporal: await draw(modernTemporal, { image, film, velocity, history }),
        present: await draw(modernPresent, { image }),
        horizontal: await draw(modernBlur, { image: occlusion }),
        vertical: await draw(modernBlur, { image: occlusion }, ['VERTICAL']),
        down: await draw(modernBloomDown, { image }),
        prefilter: await draw(modernBloomDown, { image: bright }, ['PREFILTER']),
        up: await draw(modernBloomUp, { image, detail }),
        composite: await draw(modernComposite, composite),
        manual: await draw(modernComposite, { ...composite, film: manual }),
        histogram: await draw(modernComposite, { ...composite, meter: bins }, ['HISTOGRAM']),
        exposure: await draw(modernExposure, { image }),
      },
    }
  })
export const surfaces = (api: Api) =>
  withOwner(api, async (owner) => {
    const film = filmData()
    const image = picture(owner, 'scene', shades.flatMap(grey))
    const depth = depthPicture(owner, depths)
    const normal = picture(owner, 'normals', normals, true)
    const lights = new Float32Array(lightLength(4) * 4)
    lights.set([0, 1, 0, 0, 0.7, 0.5, 0.3, 0])
    const inputs = { image, film, lights, shadows: depth, depth }
    const size = { width, height }
    return {
      ao: [
        ...(await drawScreen(owner, modernOcclusion, size, {
          inputs: { depth, film, normals: normal },
          choice: { features: ['NORMALS'] },
        })),
      ],
      water: [...(await drawScreen(owner, modernWater, size, { inputs }))],
      caustics: [
        ...(await drawScreen(owner, modernWater, size, {
          inputs,
          choice: { features: ['CAUSTICS'], parameters: { waves: 6 } },
        })),
      ],
    }
  })
