import { surfaceWeather } from '../../../src/look/weather/uniforms.ts'
import { lightLength, contactStart } from '../../../src/shaders/physical/frame/layout.ts'
import { figureRows } from '../../../src/shaders/shared/layout.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { frame } from '../render-graph/frame.ts'
import { Mesh, Scene } from 'three/webgpu'
import {
  programGeometry,
  setInputs,
  setOwner,
  unpackDepth,
  type RenderOwner,
  type InputValue,
  type ShaderSource,
} from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { physicalScene, physicalPond } from '../../../src/shaders/physical/forward/scene.ts'
import { physicalMesh } from '../../../src/shaders/physical/figures/figure.ts'
import { retroLightLength } from '../../../src/shaders/retro/light/layout.ts'
import { retroSplat } from '../../../src/shaders/retro/figures/splat.ts'
import { physicalSplat } from '../../../src/shaders/physical/figures/splat.ts'
import { picture, depthPicture } from './modern-fixture.ts'
import { filmData, identity } from './modern-screen.ts'

const repeat = (values: number[], count = 3) => Array.from({ length: count }, () => values).flat()
export function geometryFor(source: ShaderSource) {
  const weights = [1, 0, 0, 0]
  if (source === physicalSplat || source === retroSplat)
    return programGeometry('skinnedSplat', {
      centre: [0, 0, 0],
      axisA: [0, -0.1, 0],
      axisB: [0.24, 0, 0],
      axisC: [0, 0.23, 0],
      tint: [0.75, 0.5, 0.25, 1],
      weights,
    })
  if (source === physicalPond) return programGeometry('mesh', { coordinates: [0, 0, 2, 0, 0, 2] })
  return programGeometry(source === physicalScene ? 'mesh' : 'skinned', {
    normal: repeat([0, 0, 1]),
    tint: repeat([0.75, 0.5, 0.25]),
    coordinates: repeat([0.25, 0.25]),
    weights: repeat(weights),
  })
}
export function drawData(source: ShaderSource, power: number) {
  const draw = new Float32Array(128)
  draw.set(identity)
  draw[14] = 0.4
  draw.set([0, 0, 2, 1], 36)
  draw.set(identity, 96)
  draw.set([-0.21, 0.32], 108)
  if (source === physicalScene) {
    draw.set([0.8, 0.6, 0.4, 0.35, 0.6, 0, power === 3 ? 0.7 : 0, power, 0, 1, 1, 0], 16)
    draw.set([0.2, 0.2, 0, 0, 0.8, 0.8, 0, 1], 28)
    draw.set(repeat([0.75, 0.06, 0.8, 0.05], 10), 40)
  } else if (source === physicalPond) {
    draw.set([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0.4, 1])
    draw.set([1, 0.32, 0.15, 0.08, 0.3, 2, 2, 0, -1, 0, -1], 24)
    draw.set([0, 2, 0, 1], 36)
  } else {
    draw.set(identity.slice(0, 12), 16)
    draw.set([0.8, 0.7, 0.6, 513], 32)
    draw.set([0.02, 0.03, 0.04, 0.8, 0.3, 0.2, 0.1, 0.4, 0, 0, 0, 0.32], 40)
    draw[figureRows.surface.w] = 1
    draw.set([-1, 0.05, 0.05, 0.1], figureRows.splat.x)
    draw.set(identity, 80)
    draw.set(identity, 112)
  }
  return draw
}
export function bindings(owner: RenderOwner) {
  surfaceWeather(owner)()
  const solid = (values: number[]) => picture(owner, 'texture', repeat(values, 16))
  const records = (values: number[]) => picture(owner, 'records', repeat(values, 64 / values.length), true)
  const boneRows = new Float32Array(128 * 12)
  boneRows.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.1])
  const priorRows = boneRows.slice()
  priorRows[3] = -0.15
  const lightView = identity.slice()
  lightView[14] = 0.25
  const sky = owner.texture('sky', { shape: 'cube', width: 1, height: 1, format: 'rgba8unorm', use: ['read'] })
  for (let layer = 0; layer < 6; layer++) sky.write(new Uint8Array([64, 80, 96, 255]), { layer })
  const grid = owner.texture('grid', { width: 128, height: 64, format: 'rgba8unorm', use: ['read'] })
  grid.write(Uint8Array.from(repeat([1, 0, 0, 0, 0, 0, 0, 0], 4096)))
  return {
    film: filmData(),
    shadows: depthPicture(owner, repeat([0.2, 0.8, 0.2, 0.8], 4)),
    sky,
    grid,
    previousAO: solid([112, 255, 255, 255]),
    details: records([1, 0, 0, 0.25, 0.65, 0, 0.1, 0.25]),
    atlas: solid([20, 32, 40, 128]),
    roughnessMap: solid([255, 255, 255, 255]),
    bumps: solid([128, 128, 255, 153]),
    picture: solid([180, 160, 140, 255]),
    boneRows,
    priorRows,
    lightView,
    cloth: records([0, 0, 0, 0, 1, 0, 0, 0]),
    offsets: records([0, 0, 0.1, 0]),
  }
}
export function lamps(limit: number) {
  const lights = new Float32Array(lightLength(limit) * 4)
  lights.set([-0.6, 0, 0.8, 1, 0.55, 0.4, 0.3, 0, 2, 4, 0, 0, 1, 4, 2, 0])
  lights.set(identity, 16)
  lights[26] = 0.1
  lights[30] = 0.5
  lights.set([0, 0, 1, 0.8, 0, 0, 1.2, 2, 0.18, 0.13, 0.09, 1], 80)
  lights.set([0, 0, 0, 1, 0.2, 1.2], contactStart(limit) * 4)
  return lights
}
type Fixture = ReturnType<typeof bindings>
async function render(
  owner: RenderOwner,
  resources: Fixture,
  source: ShaderSource,
  features: string[],
  draw = drawData(source, 1),
) {
  const hdr = features.includes('HDR')
  const limit = hdr ? 64 : 4
  const vintage = source === retroSplat
  const program = owner.programs.program(source, vintage ? { features } : { features, parameters: { lights: limit } })
  const geometry = geometryFor(source)
  const mesh = new Mesh(geometry, program.material)
  mesh.frustumCulled = false
  setOwner(mesh, 513)
  const inputs: Record<string, InputValue> = { ...resources, lights: lamps(limit), draw, splatTransition: [1, 0, 1, 0] }
  if (vintage) {
    inputs.draw = draw.subarray(0, 96)
    inputs.lights = new Float32Array(retroLightLength * 4)
    inputs.shadow = resources.shadows
    inputs.environment = resources.picture
  }
  if (source === physicalPond) inputs.lightView = [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0.25, 1]
  setInputs(mesh, Object.fromEntries(program.inputs.map(({ name }) => [name, inputs[name]!])))
  const { targets } = owner
  targets.destroy()
  targets.resize(1, 1)
  const extra = hdr ? ['velocity', 'normal'] : []
  const outputs = [...extra, 'owner']
  for (const name of ['colour', ...outputs]) targets.add(name, { format: 'rgba8unorm' })
  targets.add('depth', { format: 'depth24plus' })
  const name = features.includes('DEPTH_ONLY') ? 'shadow-cascade-1' : 'forward'
  const graph = createRenderGraph3D(owner, [
    {
      name,
      reads: [],
      writes: ['colour', 'depth', ...outputs],
      build: (context) =>
        context.scene({ name, scene: new Scene().add(mesh), draws: 'solid', outputs, clear: [0, 0, 0, 0] }),
    },
  ])
  graph.run(frame(1, 1))
  const values = await Promise.all(
    ['colour', ...outputs].map(async (attachment) => Array.from(await owner.read(targets.get(attachment)))),
  )
  const z = unpackDepth(await owner.read(targets.get('depth')))[0]!
  graph.destroy()
  geometry.dispose()
  return [...values.flat(), Math.round(z * 255)]
}
// The skinned centre is at z = 0.2. Translate it to the requested light-space distance.
const localView = (distance: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 1, 0, 0, 0, distance - 0.2]
export const forward = (api: Api) =>
  withOwner(api, async (owner) => {
    const resources = bindings(owner)
    const results: Record<string, number[]> = {}
    for (const source of [physicalScene, physicalMesh, physicalSplat, physicalPond]) {
      // oxlint-disable-next-line no-await-in-loop -- the draws share one renderer
      results[source.name] = await render(owner, resources, source, [])
      // oxlint-disable-next-line no-await-in-loop
      results[source.name + ' depth'] = await render(owner, resources, source, ['DEPTH_ONLY'])
      if (source !== physicalPond)
        // oxlint-disable-next-line no-await-in-loop
        results[source.name + ' hdr'] = await render(
          owner,
          resources,
          source,
          source === physicalScene ? ['HDR', 'OCCLUSION'] : ['HDR'],
        )
    }
    for (const power of [0, 2, 3, 4])
      // oxlint-disable-next-line no-await-in-loop
      results['power ' + power] = await render(owner, resources, physicalScene, [], drawData(physicalScene, power))
    const draw = drawData(physicalSplat, 1)
    draw[figureRows.splat.w] = 2
    const casts = async (source: ShaderSource, lightView = identity) => {
      const pixel = await render(owner, { ...resources, lightView }, source, ['DEPTH_ONLY'], draw)
      return pixel.at(-1)! < 255
    }
    const shadows = {
      retroSun: await casts(retroSplat),
      modernSun: await casts(physicalSplat),
      localInside: await casts(physicalSplat, localView(0.13)),
      localOutside: await casts(physicalSplat, localView(0.11)),
    }
    return { results, shadows }
  })
