import { length3D, parseJson, type Problem, type Path, type Vector3D } from '@automataframework/core'
import { package3D, type SceneModule } from '../../check-models/read-model.ts'
import type { Loaded } from '../../check-words/words.ts'
import { besideOrNext } from '../../lib/beside.ts'

type Fields = {
  scale3D?: unknown
  components?: {
    fogVolume3D?: { shape?: string; size3D?: Vector3D }
    lightVolume3D?: { shape: string; radius: number; length: number }
    light3D?: unknown
  }
}
type Item = Fields & { id: string; overrides?: Record<string, Fields> }
type Group = { id: string; objects: Item[]; prefabs?: Record<string, Group> }
type Placed = Fields & { id: string; parent?: string; world: Float32Array }
const scaleFix = 'Use the same scale on all three axes.'

function bounds({ world }: Placed, x: number, y: number, z: number, down = false) {
  return [0, 1, 2].map((axis) => {
    const centre = world[12 + axis]! - (down ? y * world[4 + axis]! : 0)
    const span = Math.abs(world[axis]! * x) + Math.abs(world[4 + axis]! * y) + Math.abs(world[8 + axis]! * z)
    return { low: centre - span, high: centre + span }
  })
}

function overlaps(objects: Placed[]) {
  const fog = objects.flatMap((item) => {
    const volume = item.components?.fogVolume3D
    if (!volume) return []
    const { x, y, z } = volume.size3D ?? { x: 0, y: 0, z: 0 }
    if (volume.shape === 'cone') return [bounds(item, x, y / 2, x, true)]
    return [volume.shape === 'sphere' ? bounds(item, x, x, x) : bounds(item, x, y, z)]
  })
  const lamps = objects.filter((item) => item.components?.light3D)
  return objects.filter((item) => {
    const light = item.components?.lightVolume3D
    if (!light) return false
    const { radius, length, shape } = light
    const shaft = shape !== 'halo'
    const box = bounds(item, radius, shaft ? length / 2 : radius, radius, shaft)
    return fog.some((mist) => {
      const shared = mist.map(({ low, high }, axis) => ({
        low: Math.max(low, box[axis]!.low),
        high: Math.min(high, box[axis]!.high),
      }))
      return (
        shared.every(({ low, high }) => low <= high) &&
        !lamps.some(({ world }) =>
          shared.every(({ low, high }, axis) => world[12 + axis]! >= low && world[12 + axis]! <= high),
        )
      )
    })
  })
}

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
      for (const item of overlaps(resolved.objects))
        problems.push({
          file: path,
          line: lineOf(location(item.id)),
          message:
            item.id + ' overlaps fog. A light volume is presentation only and makes no light. A fog volume holds fog.',
          fix: 'Add a light3D at the overlap to light surfaces, or move the volumes apart.',
        })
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
