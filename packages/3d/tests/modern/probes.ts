import { lantern, lookLamps } from '../../src/light/lamps.ts'
import { Loop, float, normalize, vec3, vec4 } from 'three/tsl'
import { qualityPresets } from '../../src/scene.ts'
import { lights3D } from '../../src/physical/lights/lights.ts'
import { lightClusters } from '../../src/shaders/physical/compute/clusters.ts'
import { directLight, studioDirection } from '../../src/shaders/physical/lighting/brdf.ts'
import { directionalEnergy3D } from '../../src/materials/energy.ts'
import { rows } from '../../src/shaders/shared/records.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
export const masks = () =>
  withOwner('webgpu', async (owner) => {
    const inputs = Array.from({ length: 256 }, (_, i) =>
      lantern({ x: i === 239 ? 1 : -1, y: 1, z: 1 }, 'none', 100, 0.5, [1, 1, 1]),
    )
    const focus = { x: 0, y: 0, z: 0 }
    const result = lookLamps(
      [],
      [],
      { lighting: 'physical', focus, limit: qualityPresets.ultra.lights, time: 0, lessMotion: false },
      inputs,
    )
    const lights = lights3D(qualityPresets.ultra, { points: result.lamps })
    lights.update(focus)
    const lamps = owner.buffer('lamps', 'storage', lights.data, 4)
    const grid = owner.buffer('grid', 'storage', new Uint32Array(4096 * 8))
    owner.renderer.compute(lightClusters(lamps.attribute, grid.attribute, 256))
    const offset = (8 + 16 * 8 + 256 * 8) * 8
    return {
      count: lights.data[3],
      lowered: result.lowered,
      masks: [
        ...new Uint32Array(await owner.renderer.getArrayBufferAsync(grid.attribute)).slice(offset - 8, offset + 16),
      ],
    }
  })
export const energy = (api: Api) =>
  withOwner(api, async (owner) => {
    const result: number[] = []
    for (let index = 0; index < 10; index++) {
      const roughness = (index + 1) / 10
      const draw = new Float32Array(128)
      draw.set(directionalEnergy3D(roughness), 40)
      // oxlint-disable-next-line no-await-in-loop -- one uniform table per roughness
      const samples = await evaluate(
        owner,
        'white furnace ' + index,
        [
          [roughness, 0],
          [roughness, 1],
        ],
        1,
        (given, input) => {
          const total = float(0).toVar()
          const { x: rough, y: metal } = given(0)
          const read = rows(input, 'draw')
          Loop(512, ({ i }) => {
            const t = float(i).add(0.5).div(512),
              u = t.pow(4).oneMinus()
            const normal = studioDirection()
              .mul(u)
              .add(normalize(vec3(0.8, 0.5, 0)).mul(u.mul(u).oneMinus().sqrt()))
            const surface = { base: vec3(1), metal, rough, normal, point: vec3(0) }
            total.addAssign(
              directLight((key) => (key === 9 ? vec4(normal, 1) : read(key)), surface, studioDirection())
                .x.mul(t.pow(3))
                .mul(8 / 512),
            )
          })
          return [total]
        },
        { draw },
      )
      result.push(...samples.flat())
    }
    return result
  })
