import { Color, Mesh, OrthographicCamera, Scene } from 'three/webgpu'
import {
  setInputs,
  setOwner,
  type GpuTexture,
  type InputValue,
  type RenderOwner,
  type ShaderSource,
} from '@automataframework/core/render'
import type { Batch3D } from '../../gpu/batch.ts'
import { jointLimit3D } from '../../geometry/rows.ts'
import { plainMesh } from '../../shaders/plain/mesh.ts'
import { plainSplat } from '../../shaders/plain/splat.ts'
import { geometryFor, clipTransform } from './geometry.ts'
import type { ClothBinding3D } from './shared.ts'

type Draw = Batch3D & { cloth?: ClothBinding3D }

type FigureLook = {
  mesh: ShaderSource
  splat: ShaderSource
  inputs(batch: Batch3D, transform: Float32Array): Record<string, InputValue>
}

function bindings(owner: RenderOwner, colour: GpuTexture, look?: FigureLook) {
  const { width, height } = colour.description
  const textures: GpuTexture[] = []
  function picture(name: string, pixels: Uint8Array<ArrayBuffer> | Float32Array<ArrayBuffer>, across: number) {
    const bytes = pixels instanceof Uint8Array
    const result = owner.texture(name, {
      width: across,
      height: pixels.length / (4 * across),
      format: bytes ? 'rgba8unorm' : 'rgba32float',
      filter: bytes ? 'linear' : 'nearest',
      use: ['read'],
    })
    textures.push(result)
    result.write(pixels)
    return result
  }
  function records(name: string, data: Float32Array) {
    const across = Math.min(owner.gpu.limits.maxTextureSize, data.length / 4)
    const padded = new Float32Array(Math.ceil(data.length / (4 * across)) * 4 * across)
    padded.set(data)
    return picture(name, padded, across)
  }
  function bind(batch: Draw, splat: boolean) {
    const { geometry, uniforms, joints, cloth } = batch
    const features: string[] = []
    const transform = clipTransform(uniforms, owner.renderer.coordinateSystem)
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
      const { texture } = geometry
      inputs.picture = picture('pigment', texture?.bytes ?? new Uint8Array(4).fill(255), texture?.width ?? 1)
    }
    if (joints || look) {
      if (!look) features.push('SKINNED')
      const rows = new Float32Array(jointLimit3D * 12)
      // Vintage and Modern also pass rigid parts through joint zero.
      rows.set(joints ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
      inputs.boneRows = rows
    }
    if (cloth || look) {
      if (!look) features.push('CLOTH')
      const points = geometry.vertices.length / (splat ? 16 : 11)
      inputs.cloth = records('cloth', cloth?.attributes ?? new Float32Array(points * 8))
      inputs.offsets = records('offsets', cloth?.offsets ?? new Float32Array(4))
    }
    const source = splat ? (look?.splat ?? plainSplat) : (look?.mesh ?? plainMesh)
    const program = owner.programs.program(source, { features })
    return { material: program.material, inputs }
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
  const scene = new Scene()
  const prepared = new Map<Batch3D['geometry'], ReturnType<typeof geometryFor>>()
  const { bind, destroy } = bindings(owner, colour, frame.look)
  const before = renderer.getRenderTarget()
  const clear = renderer.getClearColor(new Color())
  const alpha = renderer.getClearAlpha()
  try {
    for (const batch of frame.draws) {
      const splat = batch.geometry.program?.pass === 'splat'
      let geometry = prepared.get(batch.geometry)
      if (!geometry) {
        geometry = geometryFor(batch.geometry, splat, !!frame.look)
        prepared.set(batch.geometry, geometry)
      }
      const { material, inputs } = bind(batch, splat)
      const mesh = new Mesh(geometry, material)
      mesh.frustumCulled = false
      mesh.renderOrder = scene.children.length
      setOwner(mesh, batch.uniforms[35]!)
      setInputs(mesh, inputs)
      scene.add(mesh)
    }
    renderer.setClearColor(new Color().fromArray(frame.background), frame.background[3])
    renderer.setRenderTarget(owner.target([colour, labels], depth))
    renderer.render(scene, new OrthographicCamera())
  } finally {
    renderer.setRenderTarget(before)
    renderer.setClearColor(clear, alpha)
    for (const geometry of prepared.values()) geometry.dispose()
    destroy()
  }
}
