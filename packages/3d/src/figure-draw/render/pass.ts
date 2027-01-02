import { viewGeometry } from '../view-mask/index.ts'
import { bindSheet, drawnCloth, figureShaders } from '../deform/bind.ts'
import { splatRadius, splatTransition } from '../splats/split.ts'
import { splatBuffers, splatBlend } from '../splats/buffers.ts'
import { spriteShader } from '../../sprites/shader.ts'
import { spriteBatch, spriteInputs } from '../../sprites/batch.ts'
import { plainSprite } from '../../shaders/plain/sprite.ts'
import { splatExtent, splatPixel } from '../../shaders/splat/constants.ts'
import { figureRows, figureOffset, plainOffset, batchFloats } from '../../shaders/shared/layout.ts'
import { batchCache } from './cache.ts'
import { plainCard } from '../../shaders/plain/card.ts'
import { plainScene } from '../../shaders/plain/scene.ts'
import { type Camera, Color, OrthographicCamera, Scene } from 'three/webgpu'
import { setInputs, setOwner } from '@automataframework/core/render'
import type { GpuTexture, InputValue, RenderOwner, ShaderSource } from '@automataframework/core/render'
import type { Batch } from '../../geometry/batches.ts'
import { poseUniforms } from './poses.ts'
import { plainMesh } from '../../shaders/plain/mesh.ts'
import { plainSplat } from '../../shaders/plain/splat.ts'
import { meshPool, batchStencil, stencilMesh, clipTransform } from './geometry.ts'

const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])

type FigureLook = {
  mode: 'RETRO' | 'PHYSICAL'
  mesh: ShaderSource
  splat: ShaderSource
  inputs(batch: Batch, transform: Float32Array): Record<string, InputValue>
}

type Frame = {
  shadow?: boolean
  draws: readonly Batch[]
  look?: FigureLook
  blend?: boolean
  late?: boolean
  sceneDepth?: GpuTexture
}

export const plainFigures = { mesh: plainMesh, splat: plainSplat }

export function batchPass(
  owner: RenderOwner,
  scene = new Scene(),
  figures: Pick<FigureLook, 'mesh' | 'splat'> = plainFigures,
) {
  const pool = meshPool(scene)
  const cache = batchCache(owner)
  const shader = figureShaders(owner.programs, owner, cache.lifetime)
  const buffers = splatBuffers((values, refresh) => cache.record('splats', values, refresh))
  function bind(batch: Batch, splat: boolean, colour: GpuTexture, { look, blend, late, sceneDepth }: Frame) {
    const { width, height } = colour.description
    const { geometry, uniforms, joints } = batch
    const cloth = drawnCloth(batch)
    const features: string[] = look ? [look.mode] : []
    const indexed = buffers.bind(batch, features)
    // Preparing sprite geometry also supplies the facing texture used by spriteInputs.
    const meshGeometry = indexed?.geometry ?? cache.geometry(batch, splat, !!(look || joints))
    const raw = late || batch.shading === 'raw'
    const cards = spriteBatch.get(batch)
    if (cards?.orthographic) features.push('ORTHOGRAPHIC')
    if (cards && !cards.nearest) features.push('LINEAR')
    if (batch.instances) features.push('INSTANCES')
    if (!late && batch.shading === 'unlit') features.push('UNLIT')
    if (raw) features.push('RAW')
    const transform = clipTransform(cards?.projection ?? uniforms, owner.renderer.coordinateSystem)
    if (geometry.program?.pass === 'scene') {
      const program = owner.programs.program(plainScene, { features: uniforms[plainOffset.open] ? ['OPEN'] : [] })
      return {
        material: program.material,
        geometry: meshGeometry,
        inputs: {
          transform,
          tint: uniforms.subarray(plainOffset.tint, plainOffset.opacity),
          opacity: uniforms[plainOffset.opacity]!,
          ...(uniforms[plainOffset.open] && { eye: uniforms.subarray(plainOffset.eye, plainOffset.open) }),
        },
      }
    }
    const inputs: Record<string, InputValue> = look
      ? look.inputs(batch, transform)
      : {
          transform,
          normals: uniforms.subarray(figureOffset.normals, figureOffset.tint),
          surface: uniforms.subarray(figureOffset.sunWeight, figureOffset.cutout),
          tint: uniforms.subarray(figureOffset.tint, figureOffset.owner),
          light: uniforms.subarray(figureOffset.sunDirection, batchFloats),
        }
    if (splat) inputs.splatTransition = splatTransition(batch)
    if (splat && !look) {
      const radius = splatRadius(batch, joints && !geometry.live ? splatExtent : 1)
      inputs.splatSettings = [radius, splatPixel(width), splatPixel(height), uniforms[figureRows.surface.w]!]
      if (!transform[3] && !transform[7] && !transform[11]) features.push('ORTHOGRAPHIC')
    }
    if (cards) Object.assign(inputs, spriteInputs(cards, cache.pigment))
    if (!splat)
      inputs.picture =
        cards?.items[0]!.card?.image.target ??
        cache.pigment(batch.picture ?? geometry.texture, cards?.nearest ?? (raw && !late))
    if (joints || look) {
      if (!look) features.push('SKINNED')
      inputs.boneRows = poseUniforms(joints ?? identity, batch)
    }
    if (cloth || look) {
      if (!look) features.push('CLOTH')
      const points = geometry.vertices.length / (splat ? 16 : 11)
      inputs.cloth = cache.record('cloth', cloth?.attributes ?? points * 8)
      inputs.offsets = cache.record('offsets', cloth?.offsets ?? 4)
    }
    const source = cards
      ? spriteShader(owner, cards, plainSprite, inputs, cache.pigment)
      : geometry.cutout && !raw && batch.shading !== 'unlit'
        ? plainCard
        : splat
          ? (look?.splat ?? figures.splat)
          : (look?.mesh ?? figures.mesh)
    if (raw && sceneDepth) {
      inputs.worldDepth = sceneDepth
      inputs.opacity = batch.opacity ?? 1
    } else if (sceneDepth && source.features.includes('FADED')) {
      features.push('FADED')
      inputs.sceneDepth = sceneDepth
    }
    Object.assign(inputs, indexed?.inputs)
    const stencil = batchStencil.get(batch)
    const bound = shader(source, batch, inputs, (rows, fresh = true) => cache.record(fresh ? 'offsets' : 'cloth', rows))
    const program = owner.programs.program(
      bindSheet(bound, joints, cloth),
      { features },
      features.includes('SORTED')
        ? splatBlend
        : raw || cards?.blend
          ? { blend: 'premultiplied', depth: { test: false, write: false } }
          : { ...(blend && { blend: 'over' }), ...(stencil && { stencil }) },
    )
    return {
      material: program.material,
      geometry: meshGeometry,
      inputs: Object.fromEntries(program.inputs.map(({ name }) => [name, inputs[name]!])),
    }
  }
  return {
    begin() {
      pool.begin()
      cache.begin()
    },
    draw(colour: GpuTexture, frame: Frame, camera: Camera, prepare?: (scene: Scene) => void) {
      // Faded groups share the frame's pool but each draw consumes separate slots.
      scene.clear()
      for (const batch of frame.draws) {
        const splat = batch.geometry.program?.pass === 'splat'
        const { material, inputs, geometry } = bind(batch, splat, colour, frame)
        const visible = viewGeometry(batch, geometry, frame.shadow)
        if (!visible) continue
        const mesh = pool.add(visible, material)
        stencilMesh(mesh, batchStencil.get(batch))
        if (!frame.late && batch.shading !== 'raw') setOwner(mesh, batch.uniforms[figureOffset.owner]!)
        setInputs(mesh, inputs)
      }
      prepare?.(scene)
      owner.renderer.render(scene, camera)
    },
    finish() {
      pool.finish()
      cache.finish()
    },
    destroy() {
      buffers.destroy()
      pool.destroy()
      cache.destroy()
    },
  }
}

/** One view of solid figures. The caller owns the attachments and may draw more passes into them. */
export function drawFigures3D(
  owner: RenderOwner,
  targets: { colour: GpuTexture; labels: GpuTexture; depth: GpuTexture },
  frame: { draws: readonly Batch[]; background: readonly number[]; look?: FigureLook },
) {
  const { renderer } = owner
  const { colour, labels, depth } = targets
  const before = renderer.getRenderTarget()
  const clear = renderer.getClearColor(new Color())
  const alpha = renderer.getClearAlpha()
  const pass = batchPass(owner)
  try {
    renderer.setClearColor(new Color().fromArray(frame.background), frame.background[3])
    renderer.setRenderTarget(owner.target([colour, labels], depth))
    pass.begin()
    pass.draw(colour, frame, new OrthographicCamera())
  } finally {
    pass.destroy()
    renderer.setRenderTarget(before)
    renderer.setClearColor(clear, alpha)
  }
}
