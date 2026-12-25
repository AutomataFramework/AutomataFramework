import { Mesh, type BufferGeometry, type Material, type Scene } from 'three/webgpu'

/** A scene can draw the same geometry and material several times with different inputs. */
export function meshPool(scene: Scene) {
  const buckets = new Map<string, { slots: Mesh[]; used: number }>()
  function trim() {
    for (const [key, bucket] of buckets) {
      // Removing a child alone leaves its RenderObject registered on the material and lights.
      while (bucket.slots.length > bucket.used) bucket.slots.pop()!.dispatchEvent({ type: 'dispose' })
      if (!bucket.used) buckets.delete(key)
    }
  }
  function begin() {
    scene.clear()
    for (const bucket of buckets.values()) bucket.used = 0
  }
  return {
    begin,
    add(geometry: BufferGeometry, material: Material) {
      const key = geometry.id + '/' + material.id
      let bucket = buckets.get(key)
      if (!bucket) {
        bucket = { slots: [], used: 0 }
        buckets.set(key, bucket)
      }
      const mesh = (bucket.slots[bucket.used++] ??= new Mesh(geometry, material))
      mesh.frustumCulled = false
      mesh.renderOrder = scene.children.length
      scene.add(mesh)
      return mesh
    },
    finish: trim,
    destroy() {
      begin()
      trim()
      scene.dispatchEvent({ type: 'dispose' })
    },
  }
}
