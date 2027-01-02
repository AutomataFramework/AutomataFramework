import { expect } from 'bun:test'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  type ContentFiles,
  type Manifest,
  type Json,
  type AtomicOp,
  type Simulation,
  contentHash,
  findSubject,
  kindOf,
  position2D,
  projectKinds,
  writeContent,
} from '@automataframework/core'
import { placeOf3D, scene3D } from '@automataframework/3d'
import { folderSync, memoryFolder } from '../../packages/tools/src/sync/index.ts'
import { contentKinds } from './content-kinds.ts'
import { openGame, projectSources } from './headless-games.ts'
import { all } from './schema-places.ts'

const skip = new Set([
  'node_modules',
  'dist',
  'build',
  'built',
  'coverage',
  'temp',
  'tmp',
  'test-results',
  'playwright-report',
])
export function projects(root: string, folder = ''): string[] {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'automata.json' && entry.isFile()) return [folder]
    if (!entry.isDirectory() || entry.name.startsWith('.') || skip.has(entry.name)) return []
    return projects(root, folder ? folder + '/' + entry.name : entry.name)
  })
}

const annotated = new Set(all.filter((place) => place.note?.label).map((place) => place.path.split('.')[0]))
export async function openProject(name: string) {
  const { text } = projectSources(name)
  const manifest: Manifest = JSON.parse(text('automata.json'))
  const own = Object.fromEntries(
    Object.entries(manifest.kinds ?? {}).map(([kind, path]) => {
      const schema = JSON.parse(text(path))
      expect(JSON.stringify(schema)).toContain('"x-automata"')
      return [kind, schema]
    }),
  )
  const kinds = projectKinds(contentKinds, own)
  const sources: Record<string, Uint8Array> = {}
  const listed = [{ path: 'automata.json', kind: 'manifest' }, ...manifest.content]
  for (const { path, kind } of listed) {
    const source = text(path)
    const file: Json = JSON.parse(source)
    const definition = kindOf(path, file, kinds)!
    expect(definition?.name, path).toBe(kind)
    expect(annotated.has(kind) || Object.hasOwn(own, kind), kind).toBe(true)
    // Bakes use compact JSON. Import those outputs in the editor's format and check authored bytes verbatim.
    const bytes = writeContent(definition, file)
    if (!path.startsWith('built/')) expect(source, path).toBe(bytes)
    sources[path] = new TextEncoder().encode(bytes)
  }
  const folder = memoryFolder(sources)
  const open = () => folderSync(folder, kinds)
  const port = await open()
  const { files } = await port.open(name)
  expect([...files.keys()].toSorted()).toEqual(Object.keys(sources).toSorted())
  async function start(current = files) {
    const opened = await openGame(
      name,
      (path, original) => {
        const file = current.get(path)
        return file === undefined ? original : writeContent(kindOf(path, file, kinds)!, file)
      },
      true,
    )
    return {
      ...opened,
      [Symbol.dispose]() {
        opened.host.destroy()
        opened.plan.destroy()
      },
    }
  }
  async function saved(current: ContentFiles) {
    return Promise.all(
      [...current].map(async ([path, file]) => {
        const kind = kindOf(path, file, kinds)!
        const bytes = await folder.read(path)
        expect(new TextDecoder().decode(bytes), path).toBe(writeContent(kind, file))
        return { path, bytes, hash: contentHash(kind, file) }
      }),
    )
  }
  return { files, start, port, open, saved, kinds, [Symbol.asyncDispose]: () => port.close() }
}

export function placement(files: ContentFiles) {
  const manifest = files.get('automata.json') as Manifest
  const entry =
    manifest.content.find((row) => row.kind === 'scene3D' && row.id === 'stage') ??
    manifest.content.find((row) => row.kind === 'scene3D' || row.kind === 'scene2D' || row.kind === 'level')!
  const { path: file, kind, id } = entry
  if (kind === 'level') {
    const { stars } = files.get(file) as { stars: number[][] }
    const [x, y] = stars[0]! as [number, number]
    const op: AtomicOp = { op: 'set', file, path: ['stars', 0, 0], from: x, to: x + 1 }
    return {
      id,
      op,
      x,
      next: x + 1,
      live: (simulation: Simulation) =>
        simulation
          .query(position2D)
          .map((entity) => entity.get(position2D)!)
          .find((point) => point.y === y)?.x,
    }
  }
  const dimension = kind === 'scene3D' ? 'position3D' : 'position2D'
  type Point = { x: number; y: number; z?: number }
  const { objects } = files.get(file) as { objects: ({ id: string } & Partial<Record<typeof dimension, Point>>)[] }
  const thing = id === 'yard' ? objects.find((object) => object.id === 'coin')! : objects[0]!
  const from = thing[dimension]
  const point = from ?? { x: 0, y: 0, z: 0 }
  const next = point.x + 0.25
  const op: AtomicOp = {
    op: 'set',
    file,
    path: ['objects', { id: thing.id }, dimension],
    ...(from && { from }),
    to: { ...point, x: next },
  }
  function live(simulation: Simulation) {
    if (id === 'harbour-set') return placeOf3D(simulation.content(scene3D, id), thing.id).x
    return findSubject(simulation, id === 'yard' ? 'yard.coin' : thing.id)?.place.x
  }
  return { id, op, x: point.x, next, live }
}
