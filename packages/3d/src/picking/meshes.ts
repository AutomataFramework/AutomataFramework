import { passOf } from '../material-draw/passes/chain.ts'
import { posedMesh } from './pose.ts'
import { Matrix4, Box3, type BufferGeometry } from 'three/webgpu'
import { figureOffset } from '../shaders/shared/layout.ts'
import { meshHit } from './tree.ts'
import type { Ray, RayCollision } from '../primitives/rays.ts'
import type { DrawList } from '../draw/list.ts'
import { spriteBatch } from '../sprites/batch.ts'
import { heldGeometry } from '../figure-draw/render/geometry.ts'
export function meshRays(draws: DrawList, inverse: Matrix4) {
  const effects = new Set<number>()
  const figures: { owner: number; model: Matrix4; pose: () => BufferGeometry | undefined }[] = []
  const objects = new Map<number, { vertices: Float32Array; model: Matrix4 }[]>()
  function add(owner: number, vertices: Float32Array, model: Matrix4) {
    const parts = objects.get(owner) ?? []
    parts.push({ vertices, model })
    objects.set(owner, parts)
  }
  for (const batch of draws.solid.draws) {
    const { geometry, uniforms, instances, joints } = batch
    const pass = passOf.get(batch)
    if (pass?.linked || geometry.shadowOnly || geometry.program?.pass === 'splat' || spriteBatch.get(batch)) continue
    if (!instances) {
      const owner = uniforms[figureOffset.owner]!
      if (pass) effects.add(owner)
      const model = new Matrix4().fromArray(uniforms).premultiply(inverse)
      const { skin } = geometry
      if (skin && joints) {
        let posed: BufferGeometry | undefined
        figures.push({ owner, model, pose: () => (posed ??= posedMesh(batch, skin, joints)) })
      } else add(owner, geometry.vertices, model)
      continue
    }
    for (let start = 0; start < instances.length; start += 16) {
      const matrix = new Matrix4().fromArray(instances, start)
      const data = matrix.elements
      for (let axis = 0; axis < 3; axis++) {
        data[12 + axis] = data[axis * 4 + 3]!
        data[axis * 4 + 3] = 0
      }
      data[15] = 1
      const owner = instances[start + 15]!
      if (pass) effects.add(owner)
      add(owner, geometry.vertices, matrix)
    }
  }
  function hitOwner(ray: Ray, owner: number) {
    let nearest: RayCollision = null
    for (const { vertices, model } of objects.get(owner) ?? []) {
      const geometry = heldGeometry.get(vertices)
      if (!geometry) continue
      const hit = meshHit(ray, geometry, model)
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = hit
    }
    return nearest
  }
  // The colour pass can cover a wall or extend beyond the original outline.
  function originalHit(ray: Ray, label: number) {
    if (!effects.has(label)) return { id: label, hit: label ? hitOwner(ray, label) : null, original: false }
    let id = 0
    let hit: RayCollision = null
    for (const owner of objects.keys()) {
      const candidate = hitOwner(ray, owner)
      if (candidate && (!hit || candidate.distance < hit.distance)) {
        hit = candidate
        id = owner
      }
    }
    for (const { owner, model, pose } of figures) {
      const geometry = pose()
      if (!geometry) continue
      const candidate = meshHit(ray, geometry, model)
      if (candidate && (!hit || candidate.distance < hit.distance)) {
        hit = candidate
        id = owner
      }
    }
    return { id, hit, original: true }
  }
  function shapes() {
    return Array.from(objects).flatMap(([owner, parts]) => {
      const box = new Box3()
      for (const { vertices, model } of parts) {
        const geometry = heldGeometry.get(vertices)
        if (!geometry) continue
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        box.union(geometry.boundingBox!.clone().applyMatrix4(model))
      }
      if (!owner || box.isEmpty()) return []
      const point = ({ x, y, z }: typeof box.min) => ({ x, y, z })
      return [{ owner, low: point(box.min), high: point(box.max) }]
    })
  }
  return Object.assign(hitOwner, { shapes, originalHit })
}
