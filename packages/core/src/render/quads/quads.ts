import { Mesh, type Scene, type InstancedBufferGeometry } from 'three/webgpu'
import { clamp } from '../../numbers/numbers.ts'
import type { RenderOwner, GpuTexture, ShaderSource } from '../contract/types.ts'
import { programGeometry } from '../programs/geometry.ts'
import { setInputs, type InputValue } from '../programs/program.ts'
import { quadCard, quadState } from '../shaders/quad-card.ts'
import { pipelines } from '../../pipelines/schema.ts'
import recorded from './pipelines.json' with { type: 'json' }

/** Lists the pipelines for drawing textured quads. */
export const quadPipelines = pipelines.schema.parse(recorded)

/** Describes the image dimensions and horizontal region of a texture atlas. */
export type QuadPicture = {
  atlas: GpuTexture
  width: number
  height: number
  left: number
  share: number
}

/** Combines a drawable entity with layer, depth and lighting settings. */
export type Quad = {
  entity?: import('koota').Entity | undefined
  options?: import('../../view/quad.ts').QuadOptions | undefined
  layer?:
    | {
        parallax?: number
        castsShadow?: boolean
        receivesLight?: boolean
        order: number
        depth: number
        haze?: readonly number[]
      }
    | undefined
  picture: QuadPicture
  cutout: number
  order: number
  shader: { source: ShaderSource; inputs: Record<string, InputValue> } | undefined
  x: number
  y: number
  scaleX: number
  scaleY: number
  rotation: number
  tint: number
  alpha: number
}
/**
 * Allocates sprite geometry with power-of-two capacity.
 * @param count - Number of quads to accommodate.
 */
export function geometryFor(count: number) {
  const capacity = 2 ** Math.ceil(Math.log2(count))
  return programGeometry('sprite2D', {
    centre: Array.from({ length: capacity * 3 }, () => 0),
  }) as InstancedBufferGeometry
}

function fill(geometry: InstancedBufferGeometry, sprites: Quad[], start: number, end: number) {
  const { centre, axes, region, tint, cutout } = geometry.attributes
  for (let index = start; index < end; index++) {
    const { x, y, picture, scaleX, scaleY, rotation, tint: colour, alpha } = sprites[index]!
    const slot = index - start
    const across = (picture.width * scaleX) / 2
    const down = (picture.height * scaleY) / 2
    const cosine = Math.cos(rotation)
    const sine = Math.sin(rotation)
    centre!.setXYZ(slot, x, y, sprites[index]!.layer?.depth ?? 0)
    axes!.setXYZW(slot, across * cosine, across * sine, -down * sine, down * cosine)
    cutout!.setX(slot, sprites[index]!.cutout)
    region!.setXY(slot, picture.left, picture.share)
    const weight = clamp(alpha, 0, 1)
    tint!.setXYZW(
      slot,
      ((colour >> 16) * weight) / 255,
      (((colour >> 8) & 255) * weight) / 255,
      ((colour & 255) * weight) / 255,
      weight,
    )
  }
  geometry.instanceCount = end - start
  for (const attribute of [centre, axes, region, tint, cutout]) attribute!.needsUpdate = true
}

/**
 * Creates a quad drawing system for a scene.
 * @param owner - Owner of shader programs.
 * @param scene - Scene receiving the quads.
 */
export function quads(owner: RenderOwner, scene: Scene) {
  const { programs } = owner
  programs.add([quadCard])
  const { material } = programs.program(quadCard, {}, quadState)
  const linear = programs.program(quadCard, { features: ['LINEAR'] }, quadState).material
  function materialFor(first: Quad, depth: boolean) {
    const smooth = first.picture.atlas.description.filter === 'linear'
    const solid = isSolid(first)
    if (!depth && !first.layer?.haze && !solid && !first.shader) return smooth ? linear : material
    const features = smooth ? ['LINEAR'] : []
    if (solid) features.push('CUTOUT')
    if (first.layer?.haze) features.push('HAZE')
    if (depth) features.push('DEPTH')
    const source = first.shader?.source ?? quadCard
    return programs.program(
      source,
      { features },
      depth ? { ...quadState, depth: { test: true, write: true } } : quadState,
    ).material
  }
  const runs: Mesh<InstancedBufferGeometry>[] = []
  function batch(index: number, count: number) {
    let mesh = runs[index]
    if (!mesh) {
      mesh = new Mesh(geometryFor(count), material)
      mesh.frustumCulled = false
      mesh.renderOrder = index
      scene.add(mesh)
      runs.push(mesh)
    } else if (mesh.geometry.getAttribute('centre').count < count) {
      mesh.geometry.dispose()
      mesh.geometry = geometryFor(count)
    }
    return mesh
  }

  return {
    prepare(
      pool: Quad[],
      used: number,
      transform: readonly number[] | ((layer: Quad['layer']) => readonly number[]),
      depth = false,
    ) {
      const sprites = inOrder(pool, used)
      let run = 0
      for (let start = 0; start < used;) {
        const first = sprites[start]!
        const picture = first.picture.atlas
        let end = start + 1
        while (end < used && sameBatch(first, sprites[end]!)) end++
        const mesh = batch(run++, end - start)
        mesh.material = materialFor(first, depth)
        mesh.visible = true
        fill(mesh.geometry, sprites, start, end)
        const matrix = typeof transform === 'function' ? transform(first.layer) : transform
        const haze = first.layer?.haze
        setInputs(mesh, { picture, transform: matrix, ...(haze && { planeHaze: haze }), ...first.shader?.inputs })
        start = end
      }
      for (; run < runs.length; run++) runs[run]!.visible = false
    },
    reset() {
      for (const mesh of runs) setInputs(mesh, {})
    },
    destroy() {
      for (const mesh of runs) {
        scene.remove(mesh)
        mesh.geometry.dispose()
      }
    },
  }
}

function sameBatch(first: Quad, next: Quad) {
  if (first.layer !== next.layer || first.picture.atlas !== next.picture.atlas) return false
  if (isSolid(first) !== isSolid(next)) return false
  if (first.shader === next.shader) return true
  if (!first.shader || first.shader.source !== next.shader?.source) return false
  const inputs = next.shader.inputs
  if (Object.keys(first.shader.inputs).length !== Object.keys(inputs).length) return false
  return Object.entries(first.shader.inputs).every(([key, value]) => {
    const other = inputs[key]
    if (value === other) return true
    return (
      Array.isArray(value) &&
      Array.isArray(other) &&
      value.length === other.length &&
      value.every((part, index) => part === other[index])
    )
  })
}

const isSolid = (quad: Quad) => quad.cutout > 0

function compare(left: Quad, right: Quad) {
  return (left.layer?.order ?? 0) - (right.layer?.order ?? 0) || left.order - right.order
}

function inOrder(pool: Quad[], used: number) {
  for (let index = 1; index < used; index++) {
    if (compare(pool[index]!, pool[index - 1]!) < 0) {
      const active = pool.length === used ? pool : pool.slice(0, used)
      return active.toSorted(compare)
    }
  }
  return pool
}
