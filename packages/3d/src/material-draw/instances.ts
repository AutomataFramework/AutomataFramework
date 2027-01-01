import { expandPasses, passOf } from './passes/chain.ts'
import { withoutTint } from '../geometry/vertex-colour.ts'
import { spriteBatch } from '../sprites/batch.ts'
import {
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type Scene,
} from 'three/webgpu'
import { setInputs, type RenderOwner } from '@automataframework/core/render'
import { batchStencil, stencilMesh, stencilOrder, geometryFor, clipTransform } from '../figure-draw/render/geometry.ts'
import type { Batch } from '../geometry/batches.ts'
import type { DrawList } from '../draw/list.ts'
import { vertexLightRequested } from '../draw/vertex-light.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { attachment } from '../geometry/attachment.ts'
import { materialLibrary, type Custom } from './library.ts'
import type { StencilState } from '../materials/material.ts'

type Group = { custom: Custom; stencil?: StencilState | undefined; draws: Batch[] }
const prepared = attachment<DrawList, Mesh[]>()

const matrixColumns = 4
const floatsPerColumn = 4
const ownerOffset = matrixColumns * floatsPerColumn
const ownerFloats = 1
const baseStride = ownerOffset + ownerFloats
const floatsPerBlock = 4

function makeMesh(owner: RenderOwner, { custom, stencil, draws }: Group) {
  const geometry = new InstancedBufferGeometry()
  const base = geometryFor(draws[0]!.geometry, false, false)
  geometry.name = 'mesh'
  geometry.attributes = base.attributes
  geometry.instanceCount = draws.length
  const blocks = Math.ceil(custom.width / floatsPerBlock)
  const stride = baseStride + floatsPerBlock * blocks
  const data = new Float32Array(draws.length * stride)
  for (const [index, batch] of draws.entries()) {
    const offset = index * stride
    data.set(clipTransform(batch.uniforms, owner.renderer.coordinateSystem), offset)
    data[offset + ownerOffset] = batch.uniforms[figureOffset.owner]!
    custom.pack(data, offset + baseStride, batch.instanceUniforms)
  }
  const program = owner.programs.program(custom.shader, {}, stencil ? { stencil } : {})
  const buffer = owner.buffer(custom.shader.name, 'instance', data, stride)
  const rows = new InstancedInterleavedBuffer(buffer.attribute.array, stride)
  const bind = (name: string, size: number, offset: number) =>
    geometry.setAttribute(name, new InterleavedBufferAttribute(rows, size, offset))
  for (let index = 0; index < matrixColumns; index++) bind('clip' + index, floatsPerColumn, index * floatsPerColumn)
  bind('pickId', ownerFloats, ownerOffset)
  for (let index = 0; index < blocks; index++)
    bind('values' + index, floatsPerBlock, baseStride + index * floatsPerBlock)
  const mesh = new Mesh(geometry, program.material)
  mesh.frustumCulled = false
  stencilMesh(mesh, stencil)
  setInputs(mesh, custom.inputs)
  geometry.addEventListener('dispose', () => buffer.destroy())
  return mesh
}

export function prepareMaterials(owner: RenderOwner, list: DrawList, limit: number, budget: number, lighting: string) {
  const entries = materialLibrary.get(owner.programs)
  if (!entries?.size) return
  const passes = lighting === 'plain' ? undefined : expandPasses(list, entries, limit, budget)
  const groups = new Map<Custom, Map<Batch['geometry'], Group>>()
  const marked: Batch[] = []
  const originals = new Map<Batch, Batch['geometry']>()
  function materialFor(batch: Batch) {
    const entry = batch.material ? entries?.get(batch.material) : undefined
    const mode = entry ? (entry.material.vertexColour ?? 'off') : undefined
    if (mode && mode !== 'tint') {
      if (mode === 'light') vertexLightRequested.set(list, true)
      const geometry = withoutTint(batch.geometry, mode === 'light')
      if (geometry !== batch.geometry) {
        originals.set(batch, batch.geometry)
        batch.geometry = geometry
      }
    }
    if (entry?.material.stencil) {
      batchStencil.set(batch, entry.material.stencil)
      marked.push(batch)
    }
    return entry
  }
  for (const group of [...list.faded, ...(list.late ?? [])]) for (const batch of group.draws) materialFor(batch)
  function standard(batch: Batch) {
    const entry = materialFor(batch)
    const state = entry?.material.stencil
    const custom = entry?.custom
    if (!custom || passOf.get(batch) || spriteBatch.get(batch)) return true
    let meshes = groups.get(custom)
    if (!meshes) groups.set(custom, (meshes = new Map()))
    let group = meshes.get(batch.geometry)
    if (!group) meshes.set(batch.geometry, (group = { custom, stencil: state, draws: [] }))
    group.draws.push(batch)
    return false
  }
  const solid = list.solid
  const remaining = solid.draws.filter(standard)
  const meshes: Mesh[] = []
  function release() {
    list.solid = solid
    passes?.release()
    vertexLightRequested.delete(list)
    for (const [batch, geometry] of originals) batch.geometry = geometry
    for (const batch of marked) batchStencil.delete(batch)
    prepared.delete(list)
    for (const mesh of meshes) {
      mesh.removeFromParent()
      mesh.dispatchEvent({ type: 'dispose' })
      mesh.geometry.dispose()
    }
  }
  try {
    for (const byGeometry of groups.values())
      for (const group of byGeometry.values()) meshes.push(makeMesh(owner, group))
    if (meshes.length) list.solid = { ...solid, draws: remaining }
    const stencil = marked.length > 0
    if (stencil || meshes.length) prepared.set(list, meshes)
    return { stencil, release, dropped: !!passes?.dropped }
  } catch (error) {
    release()
    throw error
  }
}

export function finishSolids(scene: Scene, list: DrawList) {
  const meshes = prepared.get(list)
  if (!meshes) return
  for (const mesh of meshes) {
    mesh.renderOrder = scene.children.length
    scene.add(mesh)
  }
  const users = scene.children.filter((mesh) => stencilOrder.get(mesh) !== undefined)
  users.sort((a, b) => stencilOrder.get(a)! - stencilOrder.get(b)!)
  for (const [index, mesh] of users.entries()) mesh.renderOrder = scene.children.length + index
}
