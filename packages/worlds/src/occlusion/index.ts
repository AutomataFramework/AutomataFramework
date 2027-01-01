import type { Scene3D } from '@automataframework/3d/scene'
import { gameStore, rendererHost } from '@automataframework/core'
import type { Engine, PrepareSystem, SimulationView, SoundOcclusion, Vector3D } from '@automataframework/core'
import { box, type Portal } from './boxes.ts'
import { connectSoundOcclusion, soundThroughWalls } from './sound.ts'
import { boundaries, walk, type Sector } from './walk.ts'

/** Presentation queries over a built world's sector boundaries and switchable boxes. */
export type SectorOcclusionIndex = {
  visible(from3D: Vector3D, to3D: Vector3D): boolean
  wallsBetween(from3D: Vector3D, to3D: Vector3D): number
  sectorsSeenFrom(sector: string): ReadonlySet<string>
  setBox(id: string, open: boolean): void
}

/**
 * Halves sound transmission for each wall down to a minimum of 6%. A 2D place lies at z = 0.
 * @param index - Sector boundaries and current door and partition states.
 */
export function sectorSoundOcclusion(index: SectorOcclusionIndex): SoundOcclusion {
  return soundThroughWalls(index)
}

type Geometry = { sectors: Sector[]; portals: Portal[] }
const geometry = Symbol('geometry')

/** Build an independent presentation index with the original door and partition states.
 * @param scene - The sceneFile returned by readBuiltWorld.
 */
export function createSectorOcclusionIndex(scene: Scene3D): SectorOcclusionIndex {
  const world = (scene as Scene3D & { [geometry]?: Geometry })[geometry]
  if (!world) throw Error('Use the sceneFile returned by readBuiltWorld for sector occlusion.')
  const links = new Map(world.sectors.map(({ id }) => [id, [] as Portal[]]))
  const boxes = new Map<string, ReturnType<typeof box>>()
  for (const portal of world.portals) {
    links.get(portal.from)!.push(portal)
    links.get(portal.to)!.push(portal)
    if (portal.door || portal.kind === 'partition') boxes.set(portal.id, box(portal))
  }
  const sectors = world.sectors.map((sector) => boundaries(sector, links.get(sector.id)!))
  function wallsBetween(from3D: Vector3D, to3D: Vector3D) {
    if (from3D.x === to3D.x && from3D.y === to3D.y && from3D.z === to3D.z) return 0
    let count = walk(sectors, from3D, to3D)
    for (const item of boxes.values()) if (!item.open && item.crosses(from3D, to3D)) count++
    return count
  }
  return {
    wallsBetween,
    visible: (from3D, to3D) => wallsBetween(from3D, to3D) === 0,
    sectorsSeenFrom(sector) {
      const seen = new Set<string>()
      if (links.has(sector)) seen.add(sector)
      for (const current of seen) {
        for (const { id, from, to } of links.get(current)!) {
          if (boxes.get(id)?.open !== false) seen.add(current === from ? to : from)
        }
      }
      return seen
    },
    setBox(id, open) {
      const item = boxes.get(id)
      if (!item) throw Error('Unknown door or partition "' + id + '".')
      item.open = open
    },
  }
}

type Facts = { closed: Readonly<Record<string, boolean>>; broken: readonly string[] }

export function sectorPresentation(scene: Scene3D, { sectors, portals }: Geometry) {
  Object.defineProperty(scene, geometry, { value: { sectors, portals } })
  const switches = portals.filter(({ door, kind }) => door || kind === 'partition')
  return (
    read: (view: SimulationView) => Facts,
    show?: (index: SectorOcclusionIndex) => void,
    engine?: Engine,
  ): PrepareSystem => {
    const runs = new WeakMap<object, { index: SectorOcclusionIndex; previous: Map<string, boolean> }>()
    let active: SectorOcclusionIndex | undefined
    const boxes = Symbol.for('@automataframework/3d/closed-boxes')
    type Connect = (ids: Iterable<string>) => void
    const attached = new WeakMap<Connect, number>()
    let revision = 0
    return (view, renderer) => {
      let run = runs.get(view.state)
      let changed = !run
      if (!run) {
        const previous = new Map(switches.map(({ id, door }) => [id, door ? !door.closed : false]))
        run = { index: createSectorOcclusionIndex(scene), previous }
        runs.set(view.state, run)
      }
      const { closed, broken } = read(view)
      const saved = gameStore(view, 'worlds:broken')?.get() as readonly string[] | undefined
      for (const { id, door } of switches) {
        const open = saved?.includes(id) || (door ? !(closed[id] ?? door.closed) : broken.includes(id))
        if (run.previous.get(id) === open) continue
        run.index.setBox(id, open)
        run.previous.set(id, open)
        changed = true
      }
      const connect = renderer && (rendererHost(renderer)?.parts.get(boxes) as Connect | undefined)
      const refresh = changed || active !== run.index
      if (engine && refresh) connectSoundOcclusion(engine, run.index)
      if (refresh) revision++
      if (connect && attached.get(connect) !== revision) {
        connect(Array.from(run.previous).flatMap(([id, open]) => (open ? [] : [id])))
        attached.set(connect, revision)
      }
      active = run.index
      show?.(run.index)
    }
  }
}
