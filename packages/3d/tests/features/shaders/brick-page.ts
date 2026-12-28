import { Mesh, Scene } from 'three/webgpu'
import { setInputs, type InputValue, type RenderOwner } from '@automataframework/core/render'
import { tintedColour, wornColour } from '../../../src/shaders/surface/tint.ts'
import { vec2, vec3, vec4 } from 'three/tsl'
import { evaluate, withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import type { BuiltMesh, Material, TextureSource } from '../../../src/index.ts'
import { loadStockTextures } from '../../../src/look/textures.ts'
import { surfaceCache } from '../../../src/render-graph/geometry/surfaces.ts'
import { renderView3D } from '../../../src/render-graph/execution/graph.ts'
import { sceneCommands3D } from '../../../src/modern/surface/scene.ts'
import { neutral3D } from '../../../src/modern/baked-light/atlas.ts'
import { vintageLightLength, vintageLightRows } from '../../../src/shaders/vintage/light/layout.ts'
import { passes3D, prepareMaterial3D } from '../../../src/vintage/figures/order.ts'
import { vintageDefaults } from '../../../src/vintage/settings/settings.ts'
import type { Command3D } from '../../../src/vintage/scene/scene.ts'
import { frame } from '../render-graph/frame.ts'
import { bindings, lamps } from './modern-draw.ts'
import { identity } from './modern-screen.ts'

const maps = { colour: 'brick-colour', normal: 'brick-normal', roughness: 'brick-roughness' }
const wall: BuiltMesh = {
  material: 'brick',
  condition: 'pristine',
  owner: 1,
  positions: new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
  normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
  tangents: new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0]),
  uv: new Float32Array([0, 1.4, 3.52, 1.4, 0, -1.4]),
  lightmapUV: new Float32Array(6),
  sky: new Uint8Array(3).fill(255),
  bentNormals: new Int8Array(6),
}
const file: Material = {
  id: 'brick',
  colour: '#8c4a36',
  linearColour: [0.55, 0.29, 0.21],
  metallic: 0,
  roughness: 1,
  opacity: 1,
  normalStrength: 0.85,
  emissive: '#000000',
  repeat: [1 / 1.76, 1 / 1.4],
  maps,
  tintMask: true,
}
const view = frame(256, 256)
view.draws.projection.set(identity)
type Pictures = Record<string, TextureSource>
function vintageCommand(material: Material, pictures: Pictures) {
  const surface = prepareMaterial3D(wall, material, pictures)
  const prepare = passes3D([surface], vintageDefaults)
  const commands: Command3D[] = []
  prepare(view.draws, view.camera, 256, 256, (command) => commands.push(command))
  return commands[0]!
}
function wallDraw(owner: RenderOwner, physical: boolean) {
  const resources = bindings(owner)
  const lights = physical ? lamps(4) : new Float32Array(vintageLightLength * 4)
  if (!physical) lights[vintageLightRows.sunTintAmbient.w] = 1
  const cache = surfaceCache(owner, physical)
  const target = owner.renderTexture('wall', { width: 256, height: 256, colour: 'rgba8unorm', depth: true })
  async function draw(material: Material, pictures: Pictures) {
    const files = { materials: { brick: material }, pictures }
    const command = physical
      ? sceneCommands3D([wall], { splatLod: vintageDefaults.splatLod }, neutral3D, false, files)[0]!
      : vintageCommand(material, pictures)
    const { geometry, inputs, source } = cache.bind(command)
    if (physical) {
      command.data.set(identity)
      command.data.set([0, 0, 2, 1], 36)
    }
    const program = owner.programs.program(source, physical ? { parameters: { lights: 4 } } : {})
    const mesh = new Mesh(geometry, program.material)
    mesh.frustumCulled = false
    const values: Record<string, InputValue> = {
      ...resources,
      ...inputs,
      lights,
      environment: resources.picture,
      shadow: resources.shadows,
    }
    setInputs(mesh, Object.fromEntries(program.inputs.map(({ name }) => [name, values[name]!])))
    renderView3D(owner, target, {
      frame: view,
      pass: { name: 'scene', scene: new Scene().add(mesh), clear: [0, 0, 0, 0] },
    })
    return target.read()
  }
  return {
    draw,
    close() {
      target.destroy()
      cache.destroy()
    },
  }
}

function differences(mask: Uint8Array, red: Uint8Array, yellow: Uint8Array, reference: Uint8Array) {
  let mortar = 0,
    body = 0,
    bound = 0,
    joints = 0,
    error = 0
  for (let i = 0; i < red.length; i += 4) {
    if (mask[i + 3] === 1) joints++
    for (let channel = i; channel < i + 3; channel++) {
      const delta = Math.abs(red[channel]! - yellow[channel]!)
      const difference = Math.abs(red[channel]! - reference[channel]!)
      if (mask[i + 3] === 1) mortar = Math.max(mortar, delta)
      if (mask[i + 3] === 255 && delta > 5) body++
      bound = Math.max(bound, difference)
      error += difference
    }
  }
  return { mortar, body, bound, joints, mean: error / (256 * 256 * 3) }
}
export const brickWall = (api: Api) =>
  withOwner(api, async (owner) => {
    const pictures = await loadStockTextures(async (path) => (await fetch(path)).blob(), Object.values(maps))
    async function compare(physical: boolean) {
      const wallView = wallDraw(owner, physical)
      try {
        const red = await wallView.draw(file, pictures)
        const yellow = await wallView.draw({ ...file, linearColour: [0.92, 0.78, 0.18] }, pictures)
        // Bake the tint on the CPU as an independent reference for the shader.
        const image = pictures[maps.colour]!
        const bytes = image.bytes.map((value, i) => {
          if (i % 4 === 3) return 255
          const alpha = image.bytes[i - (i % 4) + 3]! / 255
          // At unit ambient the Vintage diffuse tint is the square root of the pigment.
          const base = file.linearColour![i % 4]!
          if (!physical) return Math.round(value * (1 - alpha + alpha * Math.sqrt(base)))
          const rgb = value / 255
          const joint = rgb <= 0.04045 ? rgb / 12.92 : ((rgb + 0.055) / 1.055) ** 2.4
          return Math.round(255 * (joint * (1 - alpha) + rgb * base * alpha))
        })
        const reference = await wallView.draw(
          { ...file, linearColour: [1, 1, 1], tintMask: false },
          { ...pictures, [maps.colour]: { ...image, bytes } },
        )
        return differences(image.bytes, red, yellow, reference)
      } finally {
        wallView.close()
      }
    }
    return { vintage: await compare(false), modern: await compare(true) }
  })

export const maskSamples = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(
      owner,
      'surface tint and wear',
      [
        [0, 1, 0, 0],
        [1, 1, 0, 0],
        [0, 0, 0, 0],
        [0, 1, 1, 0],
        [0, 1, 2, 0],
        [0, 1, 2, 1],
      ],
      1,
      (given) => {
        const values = given(0)
        const tint = tintedColour(vec3(0.25), vec4(vec3(0.8), values.x), values.y)
        return [wornColour(tint, vec2(0), values.w, values.z).x]
      },
    ),
  )
