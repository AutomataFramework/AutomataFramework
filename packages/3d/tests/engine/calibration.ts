import { float, screenCoordinate, vec3, vec4, vertexStage } from 'three/tsl'
import type { ShaderSource } from '@automataframework/core/render'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { paintDefaults } from '../../src/appearance/later/vertex.ts'
import { lantern, packLamps } from '../../src/light/lamps.ts'
import { paintedLight } from '../../src/shaders/painted/light.ts'
import { lightingInputs, litInputs } from '../../src/shaders/retro/light/inputs.ts'
import { retroLightLength } from '../../src/shaders/retro/light/layout.ts'
import { pointLights } from '../../src/shaders/retro/light/light.ts'

const source: ShaderSource = {
  name: 'painted calibration strip',
  features: [],
  parameters: [],
  inputs: litInputs,
  build({ input }) {
    const data = lightingInputs(input)
    const controls = {
      base: vec3(...paintDefaults.base),
      lampGain: float(paintDefaults.lampGain),
      shadow: vec3(...paintDefaults.shadow),
      lampFalloff: float(paintDefaults.lampFalloff),
    }
    const normal = vec3(0, 0, 1)
    const lamps = (distance: number) =>
      pointLights(data, vec3(0, 0, -distance), normal, undefined, controls.lampFalloff)
    const sample = (distance: number) => paintedLight(vec3(1), lamps(distance), float(1), controls)
    const swatches = [
      sample(2),
      paintedLight(vec3(1), vec3(0), float(0), { ...controls, base: vec3(1) }),
      sample(0.001),
      sample(0.44),
      paintedLight(vec3(1), vertexStage(lamps(0.25)), float(1), controls),
      sample(0.25),
      paintedLight(vec3(0.5, 1, 1.5), vec3(0), float(1), controls),
    ]
    const rgb = swatches.reduceRight((next, colour, index) =>
      screenCoordinate.x.lessThan(index + 1).select(colour, next),
    )
    return { colour: vec4(rgb, 1) }
  },
}
export const calibration = (api: Api) =>
  withOwner(api, async (owner) => {
    const lights = new Float32Array(retroLightLength * 4)
    packLamps([lantern({ x: 0, y: 0, z: 0 }, 'none', 400, 1, [1, 1, 1])], lights, (lamp) => lamp.power.retro)
    const environment = owner.texture('empty scene', { width: 1, height: 1, use: ['read'], format: 'rgba32float' })
    environment.write(new Float32Array(4))
    const shadow = owner.texture('sun', { width: 1, height: 1, use: ['read', 'target'], format: 'depth24plus' })
    try {
      const pixels = await drawScreen(
        owner,
        source,
        { width: 7, height: 1 },
        { inputs: { draw: new Float32Array(96), lights, environment, shadow } },
      )
      return Array.from({ length: 7 }, (_, index) => Array.from(pixels.slice(index * 4, index * 4 + 3)))
    } finally {
      environment.destroy()
      shadow.destroy()
    }
  })
