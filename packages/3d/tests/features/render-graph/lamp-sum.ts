import { screenCoordinate, vec3, vec4 } from 'three/tsl'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { drawScreen } from '../../../../core/tests/lib/shader-fixture.ts'
import { lantern, packLamps } from '../../../src/light/lamps.ts'
import { lightingInputs, litInputs } from '../../../src/shaders/vintage/light/inputs.ts'
import { atmosphereRows, vintageLightLength } from '../../../src/shaders/vintage/light/layout.ts'
import { pointLights } from '../../../src/shaders/vintage/light/light.ts'
import { vertexLamps } from '../../../src/shaders/vintage/painted/light.ts'

const sums: ShaderSource = {
  name: 'lamp sums at a shared vertex',
  features: [],
  parameters: [],
  inputs: litInputs,
  build({ input }) {
    const rows = lightingInputs(input)
    const point = vec3(0.25, 0.5, 0)
    const normal = vec3(0, 0, 1)
    const vertex = vertexLamps(rows, point, normal)
    const fragment = pointLights(rows, point, normal)
    return { colour: vec4(screenCoordinate.x.lessThan(1).select(vertex, fragment), 1) }
  },
}

export async function lampSum(owner: RenderOwner) {
  const lights = new Float32Array(vintageLightLength * 4)
  const draw = new Float32Array(96)
  draw[atmosphereRows.eye.w] = 0.35
  packLamps(
    [lantern({ x: 0, y: 1, z: 1 }, 'none', 450, 3), lantern({ x: 1, y: 0, z: 1 }, 'none', 350, 4, [0.1, 0.4, 1])],
    lights,
    (lamp) => lamp.power.retro,
  )
  const environment = owner.texture('empty scene', { width: 1, height: 1, use: ['read'], format: 'rgba32float' })
  environment.write(new Float32Array(4))
  const shadow = owner.texture('shadow', { width: 1, height: 1, use: ['read', 'target'], format: 'depth24plus' })
  try {
    const samples = await drawScreen(
      owner,
      sums,
      { width: 2, height: 1 },
      { inputs: { lights, draw, environment, shadow } },
    )
    return [...samples]
  } finally {
    environment.destroy()
    shadow.destroy()
  }
}
