import type { Loaded } from '../check-words/words.ts'

type Item = { id: string; components?: Record<string, unknown>; overrides?: Record<string, Item> }
type Scene = { sectors?: Item[]; objects?: Item[]; prefabs?: Record<string, Scene> }

export function navigationNotes(files: readonly Loaded[], say: (message: string) => void) {
  for (const { kind, path, value } of files) {
    if (!['sectors3D', 'scene3D', 'prefab3D'].includes(kind)) continue
    function visit(item: Item, name: string) {
      for (const key of ['navigationLink3D', 'navigationObstacle3D']) {
        if (item.components?.[key])
          say('Note: ' + path + ' ' + name + ' has ' + key + '. Agents do not use it yet (M4A and M4B.7).')
      }
    }
    const scene = value as Scene
    for (const group of [scene, ...Object.values(scene.prefabs ?? {})]) {
      for (const item of group.sectors ?? group.objects ?? []) {
        visit(item, item.id)
        for (const [child, override] of Object.entries(item.overrides ?? {})) visit(override, item.id + '/' + child)
      }
    }
  }
}
