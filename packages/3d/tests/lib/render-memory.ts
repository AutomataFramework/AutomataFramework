import type { RenderOwner } from '@automataframework/core/render'

export function memory(owner: RenderOwner) {
  type Resource = { _listeners?: { dispose?: unknown[] } }
  type Draw = { material: Resource; geometry: Resource; object: Resource; lightsNode: Resource }
  const { _objects } = owner.renderer as unknown as { _objects: { _renderObjects: Set<Draw> } }
  const resources = new Set<Resource>()
  for (const { material, geometry, object, lightsNode } of _objects['_renderObjects'])
    for (const resource of [material, geometry, object, lightsNode]) resources.add(resource)
  const listeners = [...resources].reduce((sum, item) => sum + (item['_listeners']?.dispose?.length ?? 0), 0)
  return { ...owner.bytes(), listeners }
}
