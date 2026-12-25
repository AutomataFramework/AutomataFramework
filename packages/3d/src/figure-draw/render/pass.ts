import { attachment } from '../../geometry/attachment.ts'
import { plainCard } from '../../shaders/plain/card.ts'
import { plainScene } from '../../shaders/plain/scene.ts'
import { type Camera, Color, OrthographicCamera, Scene } from 'three/webgpu'
import { clamp } from '@automataframework/core'
import {
  setInputs,
  setOwner,
  type GpuTexture,
  type InputValue,
  type RenderOwner,
  type ShaderSource,
} from '@automataframework/core/render'
import type { Batch3D } from '../../geometry/batches.ts'
import { poseUniforms } from './poses.ts'
import { plainMesh } from '../../shaders/plain/mesh.ts'
import { plainSplat } from '../../shaders/plain/splat.ts'
import { nextMesh, batchStencil, stencilMesh, geometryFor, clipTransform } from './geometry.ts'
import type { ClothBinding3D } from './shared.ts'

const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
const liveMeshes = attachment<object, { vertices: Float32Array; geometry: ReturnType<typeof geometryFor> }>()
function liveMesh(batch: Batch3D, splat: boolean, skinned: boolean) {
  const { vertices, live } = batch.geometry
  const stored = liveMeshes.get(live!)
  if (stored?.vertices === vertices) return stored.geometry
  stored?.geometry.dispose()
  const geometry = geometryFor(batch.geometry, splat, skinned)
  liveMeshes.set(live!, { vertices, geometry })
  live!.release = () => {
    geometry.dispose()
    liveMeshes.delete(live!)
  }
  return geometry
}
type Draw = Batch3D & { cloth?: ClothBinding3D }

type FigureLook = {
  mesh: ShaderSource
  splat: ShaderSource
  inputs(batch: Batch3D, transform: Float32Array): Record<string, InputValue>
}

function bindings(owner: RenderOwner, colour: GpuTexture, look?: FigureLook, blend = false, sceneDepth?: GpuTexture) {
  const { width, height } = colour.description
  const textures: GpuTexture[] = []
  function picture(
    name: string,
    pixels: Uint8Array<ArrayBuffer> | Float32Array<ArrayBuffer>,
    across: number,
    sampler?: Batch3D['geometry']['texture'],
    nearest = false,
  ) {
    const bytes = pixels instanceof Uint8Array
    const result = owner.texture(name, {
      width: across,
      height: pixels.length / (4 * across),
      format: bytes ? 'rgba8unorm' : 'rgba32float',
      filter: bytes && !nearest ? 'linear' : 'nearest',
      ...(bytes && {
        wrapS: sampler?.wrapS === 33071 ? 'clamp' : 'repeat',
        wrapT: sampler?.wrapT === 33071 ? 'clamp' : 'repeat',
      }),
      use: ['read'],
    })
    textures.push(result)
    result.write(pixels)
    return result
  }
  function records(name: string, data: Float32Array) {
    const across = clamp(Math.ceil(data.length / 4), 1, owner.gpu.limits.maxTextureSize)
    const padded = new Float32Array(Math.max(1, Math.ceil(data.length / (4 * across))) * 4 * across)
    padded.set(data)
    return picture(name, padded, across)
  }
  function bind(batch: Draw, splat: boolean) {
    const { geometry, uniforms, joints, cloth } = batch
    const features: string[] = []
    const raw = batch.shading === 'raw'
    if (batch.instances) features.push('INSTANCES')
    if (batch.shading === 'unlit') features.push('UNLIT')
    if (raw) features.push('RAW')
    const transform = clipTransform(uniforms, owner.renderer.coordinateSystem)
    if (geometry.program?.pass === 'scene') {
      const open = !!uniforms[23]
      const program = owner.programs.program(plainScene, { features: open ? ['OPEN'] : [] })
      return {
        material: program.material,
        inputs: {
          transform,
          tint: uniforms.subarray(16, 19),
          opacity: uniforms[19]!,
          ...(open && { eye: uniforms.subarray(20, 23) }),
        },
      }
    }
    const inputs: Record<string, InputValue> = look
      ? look.inputs(batch, transform)
      : {
          transform,
          normals: uniforms.subarray(16, 32),
          surface: uniforms.subarray(28, 30),
          tint: uniforms.subarray(32, 35),
          light: uniforms.subarray(36, 40),
        }
    if (splat && !look) inputs.pixel = [1.5 / width, 1.5 / height]
    if (!splat) {
      const texture = batch.picture ?? geometry.texture
      inputs.picture = picture(
        'pigment',
        texture?.bytes ?? new Uint8Array(4).fill(255),
        texture?.width ?? 1,
        texture,
        raw,
      )
    }
    if (joints || look) {
      if (!look) features.push('SKINNED')
      inputs.boneRows = poseUniforms(joints ?? identity, batch)
    }
    if (cloth || look) {
      if (!look) features.push('CLOTH')
      const points = geometry.vertices.length / (splat ? 16 : 11)
      inputs.cloth = records('cloth', cloth?.attributes ?? new Float32Array(points * 8))
      inputs.offsets = records('offsets', cloth?.offsets ?? new Float32Array(4))
    }
    const source =
      geometry.cutout && !raw && batch.shading !== 'unlit'
        ? plainCard
        : splat
          ? (look?.splat ?? plainSplat)
          : (look?.mesh ?? plainMesh)
    if (raw && sceneDepth) {
      inputs.worldDepth = sceneDepth
      inputs.opacity = batch.opacity ?? 1
    } else if (sceneDepth && source.features.includes('FADED')) {
      features.push('FADED')
      inputs.sceneDepth = sceneDepth
    }
    const stencil = batchStencil.get(batch)
    const program = owner.programs.program(
      source,
      { features },
      raw
        ? { blend: 'premultiplied', depth: { test: false, write: false } }
        : { ...(blend && { blend: 'over' }), ...(stencil && { stencil }) },
    )
    return {
      material: program.material,
      inputs: Object.fromEntries(program.inputs.map(({ name }) => [name, inputs[name]!])),
    }
  }
  return {
    bind,
    destroy() {
      for (const texture of textures) texture.destroy()
    },
  }
}

/** One view of solid figures. The caller owns the attachments and may draw more passes into them. */
export function drawFigures3D(
  owner: RenderOwner,
  targets: { colour: GpuTexture; labels: GpuTexture; depth: GpuTexture },
  frame: { draws: readonly Draw[]; background: readonly number[]; look?: FigureLook },
) {
  const { renderer } = owner
  const { colour, labels, depth } = targets
  const before = renderer.getRenderTarget()
  const clear = renderer.getClearColor(new Color())
  const alpha = renderer.getClearAlpha()
  try {
    renderer.setClearColor(new Color().fromArray(frame.background), frame.background[3])
    renderer.setRenderTarget(owner.target([colour, labels], depth))
    renderBatches(owner, colour, frame, new OrthographicCamera())
  } finally {
    renderer.setRenderTarget(before)
    renderer.setClearColor(clear, alpha)
  }
}

export function renderBatches(
  owner: RenderOwner,
  colour: GpuTexture,
  frame: { draws: readonly Draw[]; look?: FigureLook; blend?: boolean; sceneDepth?: GpuTexture },
  camera: Camera,
  scene = new Scene(),
  prepare?: (scene: Scene) => void,
) {
  scene.clear()
  const prepared = [false, true].map(() => new Map<object, ReturnType<typeof geometryFor>>())
  const { bind, destroy } = bindings(owner, colour, frame.look, frame.blend, frame.sceneDepth)
  try {
    for (const batch of frame.draws) {
      const splat = batch.geometry.program?.pass === 'splat'
      const skinned = !!(frame.look || batch.joints)
      const cache = prepared[Number(skinned)]!
      const key = batch.instances ?? batch.geometry
      let geometry = batch.geometry.live ? liveMesh(batch, splat, skinned) : cache.get(key)
      if (!geometry) {
        geometry = geometryFor(batch.geometry, splat, skinned, batch.instances)
        cache.set(key, geometry)
      }
      const { material, inputs } = bind(batch, splat)
      const mesh = nextMesh(scene, geometry, material)
      stencilMesh(mesh, batchStencil.get(batch))
      if (batch.shading !== 'raw') setOwner(mesh, batch.uniforms[35]!)
      setInputs(mesh, inputs)
    }
    prepare?.(scene)
    owner.renderer.render(scene, camera)
  } finally {
    for (const mesh of scene.children) mesh.dispatchEvent({ type: 'dispose' })
    scene.dispatchEvent({ type: 'dispose' })
    for (const cache of prepared) for (const geometry of cache.values()) geometry.dispose()
    destroy()
  }
}
