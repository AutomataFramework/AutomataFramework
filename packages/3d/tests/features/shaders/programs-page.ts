import { Mesh, OrthographicCamera, Scene } from 'three/webgpu'
import {
  programGeometry,
  setInputs,
  type GeometryKind,
  type InputValue,
  type RenderOwner,
  type ShaderChoice,
  type ShaderSource,
} from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { plainCard } from '../../../src/shaders/plain/card.ts'
import { plainMesh } from '../../../src/shaders/plain/mesh.ts'
import { plainScene } from '../../../src/shaders/plain/scene.ts'
import { plainSplat } from '../../../src/shaders/plain/splat.ts'

const [width, height] = [32, 16]
type Thing = {
  source: ShaderSource
  geometry: GeometryKind
  numbers: Record<string, readonly number[]>
  inputs: Record<string, InputValue>
  choice?: ShaderChoice
}
async function draw(owner: RenderOwner, { source, geometry, numbers, inputs, choice }: Thing) {
  const target = owner.renderTexture('picture', { width, height, colour: 'rgba8unorm', depth: true })
  const mesh = new Mesh(programGeometry(geometry, numbers), owner.programs.program(source, choice).material)
  mesh.frustumCulled = false
  setInputs(mesh, inputs)
  owner.renderer.setRenderTarget(target.target)
  owner.renderer.render(new Scene().add(mesh), new OrthographicCamera())
  owner.renderer.setRenderTarget(null)
  const bytes = await target.read()
  mesh.geometry.dispose()
  target.destroy()
  return [...bytes]
}

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
const half = [0.5, 0.5, 0.5, 1]
/** Joint 2 does nothing, and joint 3 moves a point half a picture to the right. */
const boneRows = new Float32Array(128 * 12)
boneRows.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 24)
boneRows.set([1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0], 36)
const repeat = (values: readonly number[], count: number) => Array.from({ length: count }, () => values).flat()

function pictureOf(owner: RenderOwner, name: string, value: readonly number[], format: 'rgba8unorm' = 'rgba8unorm') {
  const made = owner.texture(name, { width: 1, height: 1, format, use: ['read'] })
  made.write(Uint8Array.from(value))
  return made
}
/** A scene that is near on the left half of the picture and far on the right. */
function sceneDepth(owner: RenderOwner) {
  const depth = owner.texture('scene depth', { width, height, format: 'depth24plus', use: ['read', 'target'] })
  const colour = owner.texture('scene', { width, height, format: 'rgba8unorm', use: ['read', 'target'] })
  const near = [-1, -1, -0.9, 0, -1, -0.9, -1, 1, -0.9, -1, 1, -0.9, 0, -1, -0.9, 0, 1, -0.9]
  const mesh = new Mesh(
    programGeometry('mesh', { position: near.map((value, index) => (index % 3 === 2 ? 0.1 : value)) }),
    owner.programs.program(plainScene).material,
  )
  mesh.frustumCulled = false
  setInputs(mesh, { transform: identity, tint: [1, 1, 1], opacity: 1 })
  owner.renderer.setRenderTarget(owner.target([colour], depth))
  owner.renderer.render(new Scene().add(mesh), new OrthographicCamera())
  owner.renderer.setRenderTarget(null)
  mesh.geometry.dispose()
  return depth
}

/** The left half of the picture, as two triangles at one depth. */
const sheet = [-1, -1, 0.5, 0, -1, 0.5, -1, 1, 0.5, -1, 1, 0.5, 0, -1, 0.5, 0, 1, 0.5]
const wide = sheet.map((value, index) => (index % 3 === 0 && value === 0 ? 1 : value))

export const meshes = (api: Api) =>
  withOwner(api, async (owner) => {
    const inputs = {
      transform: identity,
      normals: identity,
      tint: [1, 0.5, 1],
      light: [0, 0, 1, 0.25],
      surface: [1, 0],
      picture: pictureOf(owner, 'white', [255, 255, 128, 255]),
    }
    const numbers = { position: sheet, normal: repeat([0, 0.6, 0.8], 6), tint: repeat([1, 1, 1], 6) }
    const mesh = { source: plainMesh, geometry: 'mesh', numbers, inputs } as const
    const skinned = (joint: number) => ({
      source: plainMesh,
      geometry: 'skinned' as const,
      numbers: { ...numbers, joints: repeat([joint, joint, 0, 0], 6), weights: repeat([0.5, 0.5, 0, 0], 6) },
      inputs: { ...inputs, boneRows },
      choice: { features: ['SKINNED'] },
    })
    return {
      plain: await draw(owner, mesh),
      still: await draw(owner, skinned(2)),
      moved: await draw(owner, skinned(3)),
      faded: await draw(owner, {
        ...mesh,
        numbers: { ...numbers, position: wide },
        inputs: { ...inputs, sceneDepth: sceneDepth(owner) },
        choice: { features: ['FADED'] },
      }),
    }
  })

export const splats = (api: Api) =>
  withOwner(api, async (owner) => {
    const inputs = {
      transform: identity,
      normals: identity,
      tint: [1, 1, 0.5],
      light: [0, 0, -1, 0.25],
      surface: [1, 0],
      splatTransition: [1, 0, 1, 0],
      splatSettings: [1, 1.5 / width, 1.5 / height, 0.1],
    }
    // A flat disc, a quarter of the picture wide in the middle of the left half.
    const numbers = {
      centre: [-0.5, 0, 0.5],
      axisA: [0, 0, 0.01],
      axisB: [0.2, 0, 0],
      axisC: [0, 0.2, 0],
      tint: [1, 0.5, 1, 1],
    }
    const cloud = { source: plainSplat, geometry: 'splat', numbers, inputs } as const
    const skinned = (joint: number) => ({
      source: plainSplat,
      geometry: 'skinnedSplat' as const,
      numbers: { ...numbers, joints: [joint, joint, 0, 0], weights: [0.5, 0.5, 0, 0] },
      inputs: { ...inputs, boneRows },
      choice: { features: ['SKINNED'] },
    })
    return {
      plain: await draw(owner, cloud),
      still: await draw(owner, skinned(2)),
      moved: await draw(owner, skinned(3)),
      faded: await draw(owner, {
        ...cloud,
        numbers: { ...numbers, centre: [0, 0, 0.5] },
        inputs: { ...inputs, sceneDepth: sceneDepth(owner) },
        choice: { features: ['FADED'] },
      }),
    }
  })

export const built = (api: Api) =>
  withOwner(api, async (owner) => {
    const numbers = { position: sheet, coordinates: repeat([0.5, 0.5], 6) }
    const card = (picture: readonly number[]) =>
      draw(owner, {
        source: plainCard,
        geometry: 'card',
        numbers,
        inputs: { transform: identity, picture: pictureOf(owner, 'card', picture) },
      })
    const scene = (opacity: number, eye?: readonly number[]) =>
      draw(owner, {
        source: plainScene,
        geometry: 'mesh',
        numbers: { position: sheet, normal: repeat([0, 1, 0], 6) },
        inputs: { transform: identity, tint: half.slice(0, 3), opacity, ...(eye && { eye }) },
        choice: { features: eye ? ['OPEN'] : [] },
      })
    return {
      solid: await card([10, 20, 30, 200]),
      clear: await card([10, 20, 30, 100]),
      whole: await scene(1),
      sparse: await scene(0.25),
      facing: await scene(1, [0, 5, 0]),
      away: await scene(1, [0, -5, 0]),
    }
  })
