import { length3D, parseJson, type Problem, type Path } from '@automataframework/core'
import { package3D, type SceneModule } from '../../check-models/read-model.ts'
import type { Loaded } from '../../check-words/words.ts'
import { besideOrNext } from '../../lib/beside.ts'

type Fields = { scale3D?: unknown; components?: { fogVolume3D?: { shape?: string } } }
type Item = Fields & { id: string; overrides?: Record<string, Fields> }
type Group = { id: string; objects: Item[]; prefabs?: Record<string, Group> }
type Placed = Fields & { id: string; parent?: string; world: Float32Array }
const scaleFix = 'Use the same scale on all three axes.'

function uneven(world: Float32Array) {
  const axes = [0, 4, 8].map((index) => length3D({ x: world[index]!, y: world[index + 1]!, z: world[index + 2]! }))
  return Math.max(...axes) - Math.min(...axes) > 1e-6 * Math.max(...axes)
}

function locations(group: Group, prefix: Path, objects: Placed[]) {
  const scales = new Map<string, Path>()
  const shapes = new Map<string, Path>()
  const parents = new Map(objects.map(({ id, parent }) => [id, parent]))
  group.objects.forEach((item, index) => {
    const at = [...prefix, 'objects', index]
    if (item.scale3D) scales.set(item.id, [...at, 'scale3D'])
    for (const [name, fields] of Object.entries(item.overrides ?? {})) {
      const id = item.id + '/' + name
      const override = [...at, 'overrides', name]
      if (fields.scale3D) scales.set(id, [...override, 'scale3D'])
      if (fields.components?.fogVolume3D?.shape) shapes.set(id, [...override, 'components', 'fogVolume3D'])
    }
  })
  return (id: string) => {
    const shape = shapes.get(id)
    if (shape && !scales.has(id)) return shape
    for (let current: string | undefined = id; current; current = parents.get(current)) {
      const scale = scales.get(current)
      if (scale) return scale
    }
    return [...prefix, 'objects', group.objects.findIndex((item) => item.id === id.split('/')[0])]
  }
}

export async function volumeProblems(cwd: string, files: readonly Loaded[]) {
  const scenes = files.filter(({ kind }) => kind === 'scene3D' || kind === 'prefab3D')
  if (!scenes.length) return []
  const reader = await besideOrNext<SceneModule>(cwd, package3D, 'scene')
  if (!reader) return []
  const problems: Problem[] = []
  const prefabs = Object.fromEntries(
    scenes.filter(({ kind }) => kind === 'prefab3D').map(({ value }) => [(value as Group).id, value]),
  )
  for (const { path, text, value } of scenes) {
    const scene = value as Group
    const parsed = parseJson(text)
    if (!parsed.ok) continue
    const { lineOf } = parsed
    function check(group: Group, prefix: Path) {
      let resolved: { objects: Placed[] }
      try {
        resolved = reader!.resolveScene({ ...scene, objects: group.objects }, undefined, prefabs) as typeof resolved
      } catch {
        // Scene link checks report missing or looping parents and prefabs.
        return
      }
      const location = locations(group, prefix, resolved.objects)
      for (const item of resolved.objects) {
        const shape = item.components?.fogVolume3D?.shape
        if ((shape !== 'cone' && shape !== 'sphere') || !uneven(item.world)) continue
        problems.push({
          file: path,
          line: lineOf(location(item.id)),
          message: 'Fog volume scales a ' + shape + ' unevenly.',
          fix: scaleFix,
        })
      }
    }
    check(scene, [])
    for (const [key, prefab] of Object.entries(scene.prefabs ?? {})) check(prefab, ['prefabs', key])
  }
  return problems
}
