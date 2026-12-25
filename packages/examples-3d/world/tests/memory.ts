import type { Stage3D } from '@automataframework/3d'
import type { RenderOwner } from '@automataframework/core/render'

type Resource = { _listeners?: { dispose?: unknown[] } }
type RenderObject = { geometry: Resource; material: Resource; object: Resource; lightsNode: Resource }
type Studio = {
  stage: Stage3D & { views: { owner: RenderOwner } }
  redraw(): void
  yaw(): number
  position(): { x: number }
}
export type Browser = typeof globalThis & {
  __automata3D: Studio
  sample: () => ReturnType<typeof memory>
}

// r188 keeps a strong set of render objects. Count each shared resource's listeners once.
export function memory() {
  const { stage } = (globalThis as Browser)['__automata3D']
  const { owner } = stage.views
  const { _objects } = owner.renderer as unknown as { _objects: { _renderObjects: Set<RenderObject> } }
  const live = [..._objects['_renderObjects']]
  function listeners(key: keyof RenderObject) {
    const resources = new Set(live.map((item) => item[key]))
    let count = 0
    for (const resource of resources) count += resource['_listeners']?.dispose?.length ?? 0
    return count
  }
  return {
    objects: live.length,
    materials: listeners('material'),
    geometries: listeners('geometry'),
    meshes: listeners('object'),
    lights: listeners('lightsNode'),
    ...owner.bytes(),
    bytes: stage.gpuBytes3D(),
  }
}
