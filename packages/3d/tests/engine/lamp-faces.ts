import { Fn, int, ivec2, screenCoordinate, textureLoad, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { lantern } from '../../src/light/lamps.ts'
import { pointView3D } from '../../src/render-graph/shadows/matrices.ts'
import { localShadow, shadowData } from '../../src/shaders/shared/shadows/filter.ts'
import { lightRows } from '../../src/shaders/shared/shadows/layout.ts'

export const lampFaces = (api: Api) =>
  withOwner(api, async (owner) => {
    const origin = [1, 2, 3] as const
    const lamp = lantern({ x: origin[0], y: origin[1], z: origin[2] }, 'none', 400, 5, [1, 1, 1])
    const size = 512
    const tile = size / 8
    const depths = new Float32Array(size * size * 4).fill(1)
    const samples: number[] = []
    for (let face = 0; face < 6; face++) {
      const matrix = pointView3D(lamp, face)
      const axis = face >> 1
      const ray = [0, 0, 0]
      ray[axis] = face % 2 ? -1 : 1
      ray[(axis + 1) % 3] = (face - 2.5) / 4
      ray[(axis + 2) % 3] = 0.375
      const clip = (row: number) =>
        matrix[row + 12]! + ray.reduce((sum, value, i) => sum + (value + origin[i]!) * matrix[row + i * 4]!, 0)
      const x = (face + 0.5 + clip(0) / (2 * clip(3))) * tile
      const y = (0.5 - clip(1) / (2 * clip(3))) * tile
      for (let j = y - 4; j < y + 4; j++)
        for (let i = x - 4; i < x + 4; i++) depths[(j * size + i) * 4] = clip(2) / clip(3)
      samples.push(...ray.map((value) => value / 2), 0, ...ray.map((value) => value * 2), 0)
      ray[(axis + 2) % 3] = -0.375
      samples.push(...ray.map((value) => value * 2), 0)
    }
    const atlas = owner.texture('atlas', { width: size, height: size, format: 'rgba32float', use: ['read'] })
    atlas.write(depths)
    const width = samples.length / 4
    const rays = owner.texture('rays', { width, height: 1, format: 'rgba32float', use: ['read'] })
    rays.write(new Float32Array(samples))
    const pixels = await drawScreen(
      owner,
      {
        name: 'local shadow faces',
        parameters: [],
        features: [],
        inputs: [
          { name: 'shadows', type: 'texture' },
          { name: 'rays', type: 'texture' },
        ],
        build: ({ input }) => ({
          colour: Fn(() => {
            const data = shadowData(input, false, ['SUN_OFF'], (row) =>
              row === lightRows.shadow.index ? vec4(0, size, 3, 1) : vec4(0),
            )
            const delta = textureLoad(input('rays') as TextureNode, ivec2(screenCoordinate.xy)).xyz
            return vec4(vec3(localShadow(data, delta, vec3(0), int(0))), 1)
          })(),
        }),
      },
      { width, height: 1 },
      { inputs: { shadows: atlas, rays } },
    )
    rays.destroy()
    atlas.destroy()
    return Array.from(pixels.filter((_, index) => index % 4 === 0))
  })
