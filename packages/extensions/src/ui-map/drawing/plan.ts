import { contentSet, type Content, type ContentKind, type ContentSet } from '@automataframework/core'
import type { Host } from '@automataframework/shell/kit'
import type { MapFile } from '../../maps/schema.ts'
import { floorAt } from '../../map-geometry/floors.ts'
import { priority, resolveMap } from '../../map-geometry/resolve.ts'

type Files = Content['files']
type Page = { loadingArt?: { level?: string } }

function readMaps(content: ContentSet) {
  const files: Files = {}
  let levelPath: string | undefined
  for (const name of ['map', ...priority, 'page']) {
    for (const key of content.ids({ name } as ContentKind)) {
      const file = content.get({ name }, key)
      if (name === 'page') levelPath = (file as Page).loadingArt?.level
      else files[key] = file
    }
  }
  const plans = new Map<string | undefined, { level: string | undefined; plan: ReturnType<typeof mapPlan> }>()
  return { levelPath, plans, files }
}

const loaded = new WeakMap<ContentSet, ReturnType<typeof readMaps>>()

export function currentMap(host: Host, id?: string, path?: string) {
  if (!host.hints && id) {
    const map = host.game.file('map', id) as MapFile
    const files: Files = { [id]: map }
    if (map.source?.type === 'paths') files[map.source.paths] = host.game.file('paths', map.source.paths)
    return mapPlan(files, id)
  }
  const content = contentSet(host.hints.own)
  let maps = loaded.get(content)
  if (!maps) {
    maps = readMaps(content)
    loaded.set(content, maps)
  }
  const levelPath = path ?? maps.levelPath
  const level = levelPath ? host.readPath(levelPath) : undefined
  const saved = maps.plans.get(id)
  if (saved && saved.level === level) return saved.plan
  const plan = mapPlan(maps.files, id, level)
  maps.plans.set(id, { level, plan })
  return plan
}

export function mapPlan(files: Files, id?: string, level?: string) {
  const resolved = resolveMap({ files }, id ? { map: id } : {}, level)
  const file = resolved.map.id ? (resolved.map as MapFile) : undefined
  let bounds2D = file?.bounds2D ?? (file?.size && { x: 0, y: 0, ...file.size }) ?? resolved.geometry?.bounds2D
  if (!bounds2D && file?.picture && file.source) {
    const source = { ...file, picture: undefined }
    bounds2D = resolveMap({ files: { ...files, [file.id]: source } }, { map: file.id }).geometry?.bounds2D
  }
  const floors = resolved.geometry?.floors.toSorted((one, two) => one.from - two.from) ?? []
  const bands = file?.floors
    ?.toSorted((one, two) => one.from - two.from)
    .map((band, index) => ({
      from: band.from,
      to: band.to,
      picture: band.picture,
      floor: floors.find((one) => one.id === band.id) ?? floors[index],
    }))
  return {
    file,
    bounds2D,
    layer(height?: number) {
      const band = bands && floorAt(bands, height)
      const picture = band?.picture ?? file?.picture
      if (picture) return { picture }
      return { floor: band ? band.floor : floorAt(floors, height) }
    },
  }
}
