import { Fn, float, screenCoordinate, vec3, vec4 } from 'three/tsl'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { localReflection } from '../../src/shaders/shared/probes/sample.ts'

export const probeRays = (api: Api) =>
  withOwner(api, async (owner) => {
    const size = 32
    const stride = 1365
    const width = 256
    const height = 65
    const data = new Float32Array(width * height * 4)
    const second = 5 + stride * 6
    data.set([2, 0, 0, 0, 0, 0, 0, 5, 1, 1, 1, size, 4, 0, 0, second, 1, 1, 1, -size])
    // The +Z face is a horizontal ramp, sampled from half a metre right of each centre.
    for (const start of [5, second])
      for (let index = 0; index < size * size; index++)
        data[(start + stride * 4 + index) * 4] = ((index % size) + 0.5) / size
    const texture = owner.texture('probe rays', {
      width,
      height,
      format: 'rgba32float',
      filter: 'nearest',
      use: ['read'],
    })
    try {
      texture.write(data)
      const pixels = await drawScreen(
        owner,
        {
          name: 'probe rays',
          features: ['LOCAL_PROBES'],
          parameters: [],
          inputs: [{ name: 'reflectionCubes', type: 'texture' }],
          build: (context) => ({
            colour: Fn(() => {
              const point = vec3(screenCoordinate.x.floor().mul(2).add(0.5), 0, 0)
              return vec4(localReflection(context)!(point, vec3(0, 0, 1), float(0), vec3(0, 1, 0)), 1)
            })(),
          }),
        },
        { width: 3, height: 1 },
        { choice: { features: ['LOCAL_PROBES'] }, inputs: { reflectionCubes: texture } },
      )
      return Array.from(pixels)
    } finally {
      texture.destroy()
    }
  })
