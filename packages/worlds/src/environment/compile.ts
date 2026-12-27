import type { Model, Scene3D } from '@automataframework/3d/scene'
import { length3D, subtract3D, withIds } from '@automataframework/core'
import { pathsSchema, type PathsFile } from '@automataframework/extensions/paths'
import { mapSchema, type MapFile } from '@automataframework/extensions/maps'
import type { ShapeDescription3D, BodyDescription3D } from '@automataframework/physics/kinds'
import { toMap2D } from '../agents/plane.ts'
import { craftPiece } from './craft.ts'
import { environment, type Environment } from './schema.ts'

const nameShapes = withIds('shape')
const staticBody = (shapes: ShapeDescription3D[]) => ({
  body3D: { type: 'static', shapes: nameShapes(shapes) } as BodyDescription3D,
})
function routes({ id: world, sectors, portals, map }: Environment) {
  const places = [...sectors, ...portals]
  const positions3D = places.map((place) => place.position3D)
  const plane = map ?? { origin3D: { x: 0, y: 0, z: 0 }, scale: 1 }
  const centres = new Map(sectors.map((entry) => [entry.id, entry.position3D]))
  const paths: PathsFile = pathsSchema.parse({
    format: 2,
    id: world + '-paths',
    kind: 'paths',
    blockers: portals.flatMap((entry) => (entry.door ? [{ id: entry.id, closed: entry.door.closed }] : [])),
    graph: {
      places: places.map((place) => ({ id: place.id, position2D: toMap2D(plane, place.position3D) })),
      edges: portals.flatMap((portal) => {
        function edge(sector: string, entering: boolean) {
          const distance = length3D(subtract3D(portal.position3D, centres.get(sector)!))
          return {
            id: portal.id + (entering ? '-in' : '-out'),
            from: entering ? sector : portal.id,
            to: entering ? portal.id : sector,
            cost: portal.cost ?? Math.max(1, Math.round(10 * distance)),
            ...(portal.oneWay ? { oneWay: true } : {}),
            ...(portal.door ? { blocker: portal.id } : {}),
          }
        }
        const entrance = edge(portal.from, true)
        return typeof portal.to === 'string' ? [entrance, edge(portal.to, false)] : [entrance]
      }),
    },
  })
  const chart: MapFile | null = map
    ? mapSchema.parse({
        format: 2,
        id: world + '-map',
        kind: 'map',
        paths: paths.id,
        legend: map.legend,
        places: sectors.flatMap(({ id, name, legend, travel, position3D }) =>
          name ? [{ id, name, legend, ...(travel ? { travel } : {}), position2D: toMap2D(plane, position3D) }] : [],
        ),
      })
    : null
  return { paths, positions3D, map: chart }
}

/**
 * Converts an environment definition into scene data.
 * @param data - Environment to compile.
 */
export function compileEnvironment(data: Environment) {
  const file = environment(data)
  const scene: Scene3D = { format: 2, id: file.id, kind: 'scene3D', objects: [] }
  const models: Record<string, Model> = {}
  const colliders = new Map<string, ShapeDescription3D[]>()
  for (const [name, piece] of Object.entries(file.pieces)) {
    if ('parts' in piece) {
      const { model, shapes } = craftPiece(piece, name)
      models[file.id + '/' + name] = model
      colliders.set(name, shapes)
    } else colliders.set(name, piece.collider ?? [])
  }
  for (const { id, position3D, size3D, floor, pieces } of file.sectors) {
    scene.objects.push({
      id,
      position3D,
      region: { shape: 'box', size3D },
      components: { region3D: { layer: 'sectors' } },
    })
    scene.objects.push({
      id: id + '-floor',
      parent: id,
      position3D: { x: 0, y: -0.05, z: 0 },
      components: staticBody([{ shape: 'box', size3D: { ...size3D, y: 0.1 }, ground: floor }]),
    })
    for (const item of pieces ?? []) {
      const definition = file.pieces[item.piece]!
      const shapes = colliders.get(item.piece)!
      const surface = 'parts' in definition ? 'mesh' : (item.surface ?? definition.surface)
      scene.objects.push({
        id: item.id,
        parent: id,
        position3D: item.position3D,
        ...(item.rotation3D ? { rotation3D: item.rotation3D } : {}),
        model: 'parts' in definition ? file.id + '/' + item.piece : definition.model,
        ...(surface ? { surface } : {}),
        ...(shapes.length ? { components: staticBody(shapes) } : {}),
      })
    }
  }
  for (const { id, position3D, size3D, door } of file.portals) {
    const region = { shape: 'box' as const, size3D }
    scene.objects.push({ id, position3D, region, ...(door ? { components: staticBody([region]) } : {}) })
  }
  return { scene, models, ...routes(file) }
}
