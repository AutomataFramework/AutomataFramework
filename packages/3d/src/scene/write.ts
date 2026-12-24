import type { Scene3D, SceneObject3D, SceneChange3D } from './schema.ts'

function sortedEntries<Value>(record: Record<string, Value>) {
  return Object.entries(record).toSorted(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
}
function fields(item: SceneChange3D, override = false) {
  const { position3D, rotation3D, scale3D, model, surface } = item
  return {
    position3D: override || position3D?.x || position3D?.y || position3D?.z ? position3D : undefined,
    rotation3D:
      override || rotation3D?.x || rotation3D?.y || rotation3D?.z || rotation3D?.w !== 1 ? rotation3D : undefined,
    scale3D: override || scale3D?.x !== 1 || scale3D.y !== 1 || scale3D.z !== 1 ? scale3D : undefined,
    model,
    surface,
  }
}
function objects(list: SceneObject3D[]) {
  return list.map(({ id, parent, region, visible, tags, prefab, overrides, components, ...placement }) => ({
    id,
    parent,
    ...fields(placement),
    region,
    visible: visible === false ? false : undefined,
    tags: tags?.length ? tags : undefined,
    prefab,
    overrides:
      overrides && Object.keys(overrides).length
        ? Object.fromEntries(
            sortedEntries(overrides).map(([path, change]) => [
              path,
              { ...fields(change, true), visible: change.visible, tags: change.tags, components: change.components },
            ]),
          )
        : undefined,
    components,
  }))
}
export function writeScene3D({ format, id, uid, kind, prefabs, objects: list }: Scene3D) {
  return (
    JSON.stringify(
      {
        format,
        id,
        uid,
        kind,
        prefabs:
          prefabs && Object.keys(prefabs).length
            ? Object.fromEntries(
                sortedEntries(prefabs).map(([name, group]) => [name, { objects: objects(group.objects) }]),
              )
            : undefined,
        objects: objects(list),
      },
      null,
      2,
    ) + '\n'
  )
}
