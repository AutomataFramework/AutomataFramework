import { parseJson, type Problem, type Path } from '@automataframework/core'
import type { Loaded } from '../../check-words/words.ts'

type Item = {
  id: string
  scale3D?: { x?: number; y?: number; z?: number }
  components?: { fogVolume3D?: { shape: string } }
  overrides?: Record<string, Item>
  prefab?: string
}
type Group = { id: string; objects: Item[]; prefabs?: Record<string, Group> }
const scaleFix = 'Use the same scale on all three axes.'

export function volumeProblems(files: readonly Loaded[]) {
  const problems: Problem[] = []
  const prefabs = new Map(
    files.filter((f) => f.kind === 'prefab3D').map(({ value }) => [(value as Group).id, value as Group]),
  )
  for (const { kind, path, text, value } of files) {
    if (kind !== 'scene3D' && kind !== 'prefab3D') continue
    const scene = value as Group
    const parsed = parseJson(text)
    if (!parsed.ok) continue
    const { lineOf } = parsed
    function check(item: Item, at: Path, base?: Item) {
      const shape = (item.components?.fogVolume3D ?? base?.components?.fogVolume3D)?.shape
      if (shape !== 'cone' && shape !== 'sphere') return
      const { x = 1, y = 1, z = 1 } = { ...base?.scale3D, ...item.scale3D }
      const axes = [Math.abs(x), Math.abs(y), Math.abs(z)]
      if (Math.max(...axes) - Math.min(...axes) <= 1e-6 * Math.max(...axes)) return
      problems.push({
        file: path,
        line: lineOf([...at, 'scale3D']),
        message: 'Fog volume scales a ' + shape + ' unevenly.',
        fix: scaleFix,
      })
    }
    function group(sourceGroup: Group, prefix: Path) {
      sourceGroup.objects.forEach((item, index) => {
        const at = [...prefix, 'objects', index]
        check(item, at)
        if (!item.prefab) return
        const source = scene.prefabs?.[item.prefab] ?? prefabs.get(item.prefab)
        for (const [key, patch] of Object.entries(item.overrides ?? {}))
          check(
            patch,
            [...at, 'overrides', key],
            source?.objects.find((other) => other.id === key),
          )
      })
    }
    group(scene, [])
    for (const [key, prefab] of Object.entries(scene.prefabs ?? {})) group(prefab, ['prefabs', key])
  }
  return problems
}
