import { bindSurface, surfacePictures } from './surface.ts'
import type { GpuTexture, InputValue, ShaderSource } from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'
import { derived } from '../../geometry/lifetime.ts'
import type { Batch } from '../../geometry/batches.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import { withSteps } from '../../shaders/shared/deform/point.ts'
import { maskPoint } from '../../shaders/shared/mask.ts'
import { cutoutCard } from '../../shaders/figure-surface/cards.ts'
import { cardLayer } from '../parts/cards.ts'
import { coverage } from '../parts/coverage.ts'
import { figureCloth } from '../cloth/binding.ts'
import { withSheet } from '../../shaders/shared/cloth.ts'
import { posedRows, sheetRows } from '../../draw/figure.ts'
import { frameFor } from './deformers.ts'
import { morphTargets, morphs, writeMorphs } from './morphs.ts'

type Binding = { attributes: Float32Array; offsets: Float32Array<ArrayBuffer> }
const offsets = attachment<object, Map<number, Float32Array<ArrayBuffer>>>()
const points = attachment<object, Map<number, Float32Array<ArrayBuffer>>>()
function storage(cache: typeof offsets, key: object, batch: Batch, size: number) {
  const copies = cache.get(key) ?? new Map<number, Float32Array<ArrayBuffer>>()
  cache.set(key, copies)
  const id = batch.uniforms[figureOffset.owner]!
  let values = copies.get(id)
  if (!values || values.length !== size) {
    values = derived(key, new Float32Array(size))
    copies.set(id, values)
  }
  return values
}
export function bindSheet(source: ShaderSource, rows?: Float32Array, cloth?: Binding) {
  return withSheet(source, cloth && rows ? sheetRows.get(rows) : undefined)
}
export function drawnCloth(batch: Batch, provided?: Binding) {
  const { geometry, joints } = batch
  if (posedRows.get(geometry)) return
  const state = joints && frameFor.get(joints)
  if (!state) return provided
  const cloth = figureCloth(geometry)
  const attributes = provided?.attributes ?? cloth?.attributes
  if (!attributes) return
  const rows = storage(offsets, cloth?.particles ?? attributes, batch, state.frame.offsets.length)
  rows.set(state.frame.offsets)
  if (provided)
    for (let i = 0; i < provided.offsets.length; i++) {
      if (cloth?.particles[i >>> 2]?.kind !== 'flexion') rows[i] = rows[i]! + provided.offsets[i]!
    }
  return { attributes, offsets: rows }
}
type Variant = { callbacks: unknown[]; source: ShaderSource }
const cutouts = attachment<ShaderSource, ShaderSource>()
const shaders = attachment<object, Map<ShaderSource, Map<string, Variant[]>>>()
export function figureShaders(manager: object, ...cache: Parameters<typeof surfacePictures> | []) {
  const picture = cache.length ? surfacePictures(...cache) : undefined
  const variants = shaders.get(manager) ?? new Map<ShaderSource, Map<string, Variant[]>>()
  shaders.set(manager, variants)
  return (
    source: ShaderSource,
    batch: Batch,
    inputs: Record<string, InputValue>,
    record: (rows: Float32Array, refresh?: boolean) => GpuTexture,
  ) => {
    const { geometry, joints } = batch
    const card = cardLayer.get(geometry)
    if (card && !card.afterFinish) {
      if (!cutouts.get(source)) cutouts.set(source, cutoutCard(source))
      source = cutouts.get(source)!
    }
    const base = maskPoint(
      bindSurface(source, geometry, inputs, (rows) => record(rows, false), picture),
      coverage(geometry),
    )
    const state = joints && frameFor.get(joints)
    if (!state?.nodes.length || posedRows.get(geometry)) return base
    const nodes = state.nodes.filter((node) => node !== morphs || morphTargets.get(geometry))
    if (!nodes.length) return base
    const count = geometry.vertices.length / (geometry.program?.pass === 'splat' ? 16 : 11)
    const data = storage(points, geometry.vertices, batch, count * 4)
    writeMorphs(geometry, state.frame.morphs, data)
    inputs.pointData = record(data)
    const key = JSON.stringify(nodes.map((node) => [node.stage, node.id]))
    const programs = variants.get(base) ?? new Map<string, Variant[]>()
    variants.set(base, programs)
    const versions = programs.get(key) ?? []
    const existing = versions.find(({ callbacks }) => nodes.every((step, i) => callbacks[i] === step.node))
    if (existing) return existing.source
    const variant = withSteps(base, nodes, versions.length ? key + ' #' + versions.length : key)
    versions.push({ callbacks: nodes.map((step) => step.node), source: variant })
    programs.set(key, versions)
    return variant
  }
}
