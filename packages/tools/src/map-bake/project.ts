import { existsSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { checkPath, coreKinds, type Json, newUid, slugId, uidIndex } from '@automataframework/core'
import { z } from 'zod'
import { writeProject } from '../edit/folder.ts'
import { readProject, type Project } from '../export/read-project.ts'
import type { MapFile, MapGeometry, Maps } from './types.ts'

const sourceKinds = {
  hud: z.unknown(),
  places: z.unknown(),
  tilemap2D: z.unknown(),
  scene2D: z.unknown(),
  paths: z.unknown(),
  sectors3D: z.unknown(),
}

type Target = { map: MapFile; path?: string }

function discover(project: Project, maps: Maps, wanted?: string) {
  const files: Record<string, Json> = Object.create(null)
  const targets = new Map<string, Target>()
  const levels = new Set<string>()
  let automatic = false
  for (const [path, value] of project.files) {
    if (!value || typeof value !== 'object' || !('kind' in value) || !('id' in value) || typeof value.id !== 'string')
      continue
    const { id, kind } = value
    if (Object.hasOwn(files, id)) throw Error(`Duplicate content id "${id}".`)
    files[id] = value
    if (kind === 'map') {
      const map = maps.mapSchema.parse(value)
      files[id] = map
      targets.set(id, { map, path })
    }
    if (kind === 'places') levels.add(id)
    if (kind === 'hud' && Array.isArray(value.items))
      automatic ||= value.items.some((item) => item?.type === 'minimap' && !item.map)
  }
  if (automatic) {
    const covered = new Set([...targets.values()].map(({ map }) => map.level))
    for (const level of levels.size ? levels : [undefined]) {
      if (level && covered.has(level)) continue
      const id = level ? level + '-map' : 'minimap'
      const existing = targets.get(id)
      if (existing && !level && existing.map.source?.geometry === id + '-plan') continue
      if (wanted && wanted !== level && wanted !== id) continue
      if (existing) throw Error(`The automatic map id "${id}" is taken.`)
      const map = { format: 3, kind: 'map', id, ...(level && { level }), legend: [], places: [] }
      targets.set(id, { map })
    }
  }
  const selected = [...targets.values()].filter(({ map }) => !wanted || map.id === wanted || map.level === wanted)
  if (wanted && !selected.length) throw Error(`No map or level named "${wanted}".`)
  return { files, selected }
}

function safeOutput(cwd: string, path: string) {
  let file = cwd
  for (const part of checkPath('public/' + path).split('/')) {
    file = join(file, part)
    if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error(`Cannot write through a link: ${path}.`)
  }
  return file
}

function contentList(cwd: string, manifest: Json | undefined) {
  if (manifest === undefined && !existsSync(join(cwd, 'public/automata.json'))) return
  if (!manifest || typeof manifest !== 'object' || !('content' in manifest) || !Array.isArray(manifest.content))
    throw Error('Cannot read the content list in public/automata.json.')
  safeOutput(cwd, 'automata.json')
  return { ...manifest, content: [...manifest.content] }
}

function outputs(cwd: string, project: Project, files: Record<string, Json>) {
  const after = new Map(project.files)
  const manifest = contentList(cwd, after.get('automata.json'))
  const taken = new Set(uidIndex(after).files.keys())
  const paths = new Set([...after.keys()].map((path) => path.toLowerCase()))
  const ids = new Set(Object.keys(files))
  for (const row of manifest?.content ?? []) {
    ids.add(row.id)
    paths.add(row.path.toLowerCase())
    if (row.uid) taken.add(row.uid)
  }
  function add(kind: string, id: string) {
    const path = 'content/' + slugId.parse(id) + '.json'
    if (ids.has(id) || paths.has(path.toLowerCase()) || existsSync(safeOutput(cwd, path)))
      throw Error(`The id "${id}" or path "${path}" is taken.`)
    const uid = newUid(taken, kind, id)
    taken.add(uid)
    ids.add(id)
    paths.add(path.toLowerCase())
    if (manifest) {
      manifest.content.push({ id, kind, uid, path })
      after.set('automata.json', manifest)
    }
    return { path, uid }
  }
  return { after, add }
}

function finiteFloors({ floors }: MapGeometry) {
  // The readers leave end bands open. JSON has no infinities, and floorAt extends both end floors.
  return floors.map((floor) => ({
    ...floor,
    from: floor.from === -Infinity ? -Number.MAX_VALUE : floor.from,
    to: floor.to === Infinity ? Number.MAX_VALUE : floor.to,
  }))
}

export function bakeProject(cwd: string, maps: Maps, wanted?: string, navigation?: MapGeometry) {
  const project = readProject(
    cwd,
    { ...coreKinds, ...sourceKinds, map: maps.mapKind, mapGeometry: maps.mapGeometryKind },
    true,
  )
  const { files, selected } = discover(project, maps, wanted)
  const { after, add } = outputs(cwd, project, files)
  for (const { map, path } of selected) {
    const { id, level, source } = map
    const plan = id + '-plan'
    const linked = source?.type === 'geometry' && source.geometry === plan
    const previous = linked && files[plan] ? maps.mapGeometrySchema.parse(files[plan]) : undefined
    if (linked && !navigation) {
      if (!previous) throw Error(`Missing map geometry "${plan}".`)
      continue
    }
    if (!navigation && map.picture && !source) continue
    const { picture, ...drawing } = map
    const content = picture ? { ...files, [id]: drawing } : files
    const resolved = navigation
      ? { geometry: navigation }
      : maps.resolveMap({ files: content }, path ? { map: id } : {}, level)
    if (!resolved.geometry) throw Error(resolved.diagnostic ?? `No geometry for map "${id}".`)
    const { unit, bounds2D } = resolved.geometry
    const destination = 'content/' + plan + '.json'
    if (previous && project.files.get(destination) !== files[plan]) throw Error(`Expected "${plan}" at ${destination}.`)
    const uid = previous ? previous.uid : add('mapGeometry', plan).uid
    safeOutput(cwd, destination)
    after.set(
      destination,
      maps.mapGeometrySchema.parse({
        format: 1,
        kind: 'mapGeometry',
        id: plan,
        uid,
        unit,
        bounds2D,
        floors: finiteFloors(resolved.geometry),
      }),
    )
    if (linked) continue
    const { path: target, uid: mapUid } = path ? { path, uid: map.uid } : add('map', id)
    safeOutput(cwd, target)
    after.set(
      target,
      maps.mapSchema.parse({
        ...map,
        uid: mapUid,
        source: { type: 'geometry', geometry: plan },
      }),
    )
  }
  return writeProject(cwd, project, after)
}
