import { contentSet, type Content, type ContentKind, type ContentSet } from '@automataframework/core'
import type { Host } from '@automataframework/shell/kit'
import type { PathsFile } from '../../paths/schema.ts'
import type { PlacesFile } from '../../levels/schema.ts'
import { levelMarkers, placeMarkers, roomMarkers } from './markers.ts'
import type { MapFile } from '../../maps/schema.ts'
import { ground } from '../../map-geometry/geometry.ts'
import { fogReader } from '../../map-fog/fog.ts'
import { floorAt } from '../../map-geometry/floors.ts'
import { priority, resolveMap } from '../../map-geometry/resolve.ts'

type Files = Content['files']
type Page = { loadingArt?: { level?: string } }

function readMaps(content: ContentSet) {
  const files: Files = {}
  let levelPath: string | undefined
  for (const name of ['map', 'places', ...priority, 'page']) {
    for (const key of content.ids({ name } as ContentKind)) {
      const file = content.get({ name }, key)
      if (name === 'page') levelPath = (file as Page).loadingArt?.level
      else files[key] = file
    }
  }
  type Saved = { level: string | undefined; path: string | undefined; plan: ReturnType<typeof mapPlan> }
  const plans = new Map<string | undefined, Saved>()
  return { levelPath, plans, files }
}

const loaded = new WeakMap<ContentSet, ReturnType<typeof readMaps>>()

export function currentMap(host: Host, id?: string, path?: string) {
  if (!host.hints && id) {
    const map = host.game.file('map', id) as MapFile
    const files: Files = { [id]: map }
    if (map.source?.type === 'paths') files[map.source.paths] = host.game.file('paths', map.source.paths)
    if (map.routes && !files[map.routes]) files[map.routes] = host.game.file('paths', map.routes)
    const level = map.level ?? (path && host.readPath(path))
    if (level && !Object.hasOwn(files, level) && map.markers?.places !== false) {
      try {
        const places = host.game.file('places', level)
        if (places) files[level] = places
      } catch {
        // A stub host may throw for an absent places file.
      }
    }
    return mapPlan(files, id, level)
  }
  const content = contentSet(host.hints.own)
  let maps = loaded.get(content)
  if (!maps) {
    maps = readMaps(content)
    loaded.set(content, maps)
  }
  const saved = maps.plans.get(id)
  const levelPath = path ?? saved?.path ?? maps.levelPath
  const level = levelPath ? host.readPath(levelPath) : undefined
  if (saved && saved.level === level && saved.path === levelPath) return saved.plan
  const plan = mapPlan(maps.files, id, level)
  maps.plans.set(id, { level, path: levelPath, plan })
  return plan
}

export function mapPlan(files: Files, id?: string, level?: string) {
  const resolved = resolveMap({ files }, id ? { map: id } : {}, level)
  const file = resolved.map.id ? (resolved.map as MapFile) : undefined
  let geometry = resolved.geometry
  if (file?.picture && (file.source || file.floors?.length || file.fog?.mode === 'radius')) {
    const source = { ...file, picture: undefined }
    geometry = resolveMap({ files: { ...files, [file.id]: source } }, { map: file.id }, level).geometry
  }
  const bounds2D = file?.bounds2D ?? (file?.size && { x: 0, y: 0, ...file.size }) ?? geometry?.bounds2D
  const fogBounds = file?.fog && file.fog.mode !== 'off' && bounds2D
  if (fogBounds && !geometry && !file?.floors?.length) geometry = ground(fogBounds, [])
  const drawings = geometry?.floors.toSorted((one, two) => one.from - two.from) ?? []
  const floors: NonNullable<MapFile['floors']> = file?.floors?.length
    ? file.floors.toSorted((one, two) => one.from - two.from)
    : drawings.map(({ id: floorId, from, to }) => ({ id: floorId, from, to }))
  const byId = new Map(drawings.map((floor) => [floor.id, floor]))
  const layers = new Map(
    floors.map((band, index) => {
      const floor = byId.get(band.id) ?? drawings[index]
      const picture = band.picture ?? file?.picture
      const readFog = file && fogBounds ? fogReader(file, fogBounds, band.id, floor) : undefined
      return [
        band.id,
        {
          ...(readFog && { readFog }),
          picture,
          floor: picture ? undefined : floor,
          rooms: floor && file?.markers?.rooms !== false ? roomMarkers(floor) : [],
        },
      ]
    }),
  )
  const key = file?.level ?? level
  const places = key && file?.markers?.places !== false ? levelMarkers(files[key] as PlacesFile | undefined) : []
  return {
    file,
    floors,
    routes: file?.routes ? (files[file.routes] as PathsFile | undefined) : undefined,
    bounds2D,
    places,
    authored: file ? placeMarkers(file) : [],
    layer(height?: number, floorId?: string) {
      const selected = floorId && layers.get(floorId)
      if (selected) return selected
      const band = floorAt(floors, height)
      return band ? layers.get(band.id)! : { picture: file?.picture, floor: undefined, rooms: [] }
    },
  }
}
