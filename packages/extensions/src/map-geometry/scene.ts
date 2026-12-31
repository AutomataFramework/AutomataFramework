import type { Vector2D } from '@automataframework/core'
import { extent, ground, rectangle, type MapArea, type MapGeometry } from './geometry.ts'
import { geometryOfTilemap, type TilemapSource } from './tilemap.ts'

type Transform = { position2D?: Vector2D; rotation?: number; scale?: number }
type SceneObject = Transform & { id: string; parent?: string; components?: Readonly<Record<string, unknown>> }
type SceneSource = { objects: readonly SceneObject[]; tilemaps?: readonly string[] }
type Shape = Transform &
  (
    | { shape: 'box'; size2D: Vector2D }
    | { shape: 'hull'; points2D: readonly Vector2D[] }
    | { shape: 'circle'; radius: number }
    | { shape: 'capsule'; radius: number; height: number }
  )
type Components = { body2D?: { type: string; shapes: readonly Shape[] }; area2D?: { size2D?: Vector2D } }

function transform({ position2D, rotation = 0, scale = 1 }: Transform) {
  const radians = (rotation * Math.PI) / 180
  const cosine = Math.cos(radians) * scale,
    sine = Math.sin(radians) * scale
  return ({ x, y }: Vector2D) => ({
    x: (position2D?.x ?? 0) + cosine * x - sine * y,
    y: (position2D?.y ?? 0) + sine * x + cosine * y,
  })
}

function box({ x, y }: Vector2D) {
  return rectangle(-x / 2, -y / 2, x, y)
}

function outline(shape: Shape) {
  if (shape.shape === 'box') return box(shape.size2D)
  if (shape.shape === 'hull') return shape.points2D
  const offset = shape.shape === 'capsule' ? shape.height / 2 - shape.radius : 0
  return Array.from({ length: offset ? 18 : 16 }, (_, index) => {
    const lower = index < 9
    const angle = ((index - (offset && !lower ? 1 : 0)) * Math.PI) / 8
    return { x: shape.radius * Math.cos(angle), y: shape.radius * Math.sin(angle) + (lower ? offset : -offset) }
  })
}

/**
 * Combines referenced maps, static colliders and room outlines in scene coordinates.
 * @param scene - Objects and tilemap ids from a scene.
 * @param tilemaps - Tilemap files keyed by id.
 */
export function geometryOfScene(scene: SceneSource, tilemaps: Readonly<Record<string, TilemapSource>>): MapGeometry {
  const bounds = extent()
  const areas: MapArea[] = []
  function append(area: Omit<MapArea, 'id'>) {
    areas.push({ ...area, id: `area-${areas.length + 1}` })
  }
  for (const id of new Set(scene.tilemaps)) {
    const source = tilemaps[id]
    if (!source) throw Error('Unknown tilemap ' + id)
    const map = geometryOfTilemap(source)
    const { x, y, width, height } = map.bounds2D
    if (width || height) bounds.include(x, y, width, height)
    for (const area of map.floors[0]!.areas) append(area)
  }
  const objects = new Map(scene.objects.map((object) => [object.id, object]))
  for (const object of scene.objects) {
    const { body2D, area2D } = (object.components ?? {}) as Components
    if (body2D?.type !== 'static' && !area2D) continue
    function add(area: Omit<MapArea, 'id'>) {
      let { loops2D } = area
      let current: SceneObject | undefined = object
      const seen = new Set<string>()
      while (current) {
        if (seen.has(current.id)) throw Error('Loop in scene at ' + current.id)
        seen.add(current.id)
        const apply = transform(current)
        loops2D = loops2D.map((loop) => loop.map(apply))
        current = current.parent ? objects.get(current.parent) : undefined
      }
      for (const loop of loops2D) for (const { x, y } of loop) bounds.include(x, y)
      append({ ...area, loops2D })
    }
    if (body2D?.type === 'static') {
      for (const shape of body2D.shapes) add({ kind: 'solid', loops2D: [outline(shape).map(transform(shape))] })
    }
    if (area2D) add({ kind: 'floor', room: object.id, loops2D: [box(area2D.size2D ?? { x: 1, y: 1 })] })
  }
  return ground(bounds.bounds(), areas)
}
