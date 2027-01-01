import type { StaticPiece } from '../coplanar/resolve.ts'
import { boxTriangles } from './convex.ts'
import { bakeDigest } from '@automataframework/3d/bake'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { type Result, writeContent } from '@automataframework/core'
import { listing } from '../plan/listing.ts'
import { z } from 'zod'
import { input, local } from '../asset-intake/source.ts'
import { row } from '../picture-classes/manifest.ts'
import { floorAt } from '../plan-compile/compile.ts'
import { sectorOf, checkFootprint } from '../plan-compile/footprint.ts'
import { placeModel3D, placedMeshes3D } from '../asset-collision/placed.ts'
import { sectors, sectorsSchema, type SectorsPlan } from '@automataframework/3d/scene'
const identifier = z.string().regex(/^[a-z][a-z0-9-]*$/)
const coordinate = z.coerce.number().optional()
const place = z.object({
  id: identifier,
  plan: identifier,
  sector: identifier,
  at: z.union([z.string(), z.tuple([z.number(), z.number()])]).optional(),
  x: coordinate,
  z: coordinate,
  turn: z.coerce.number().default(0),
  surface: z.enum(['mesh', 'splat']).optional(),
})
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
function model(cwd: string, name: string) {
  const root = 'public/models/' + identifier.parse(name) + '/'
  const path = local(cwd, root + 'manifest.json')
  if (!existsSync(path)) throw Error('Prepare ' + name + ' first.')
  const manifest = readFileSync(path),
    bytes = readFileSync(local(cwd, root + 'model.glb'))
  const record = JSON.parse(manifest.toString())
  const sources = [
    { path: root + 'manifest.json', sha256: bakeDigest(manifest) },
    { path: root + 'model.glb', sha256: bakeDigest(bytes) },
  ]
  const output = record.outputs?.find((item: { path: string }) => item.path === 'model.glb')
  if (!output || output.sha256 !== sources[1]!.sha256) throw Error('Prepare ' + name + ' again.')
  const kind = input.shape.class.parse(record.class)
  if (record.id !== name || kind === 'figure') throw Error('Choose a prepared prop or plant.')
  const size = z.number().positive()
  const camera = input.shape.camera.unwrap().nullable().parse(record.camera)
  return {
    sources,
    parts: placedMeshes3D(bytes),
    collision: record.collision,
    class: kind,
    camera,
    size: z.tuple([size, size, size]).parse(record.size),
  }
}
/**
 * Validates asset placements and collision shapes in a sector plan.
 * @param cwd - Game project directory.
 * @param plan - Plan containing assets and sectors.
 */
export function validatePlacements(cwd: string, plan: Pick<SectorsPlan, 'assets' | 'sectors'>) {
  const { pieces: _pieces, staticPieces: _staticPieces, ...result } = preparePlacements(cwd, plan)
  return result
}
export function preparePlacements(cwd: string, plan: Pick<SectorsPlan, 'assets' | 'sectors'>) {
  if ('kind' in plan) sectorsSchema.parse(plan)
  const models = new Map<string, ReturnType<typeof model>>()
  const bodies: { id: string; fadeable: boolean; shapes: ReturnType<typeof placeModel3D>['shapes'] }[] = []
  const staticPieces: StaticPiece[] = []
  const pieces = new Map<string, ArrayLike<number>[]>()
  const assets = (plan.assets ?? []).map((item) => {
    const prepared = models.get(item.asset) ?? model(cwd, item.asset)
    models.set(item.asset, prepared)
    const position3D = checkFootprint(plan, item, prepared)
    const { camera, class: kind } = prepared
    const placed = placeModel3D(prepared, position3D, item.turn)
    if (item.components?.fracture3D) {
      const shape = placed.shapes[0]
      pieces.set(item.id, shape && 'size3D' in shape ? boxTriangles(shape) : placed.meshes)
    }
    if (!item.moving) staticPieces.push({ id: item.id, meshes: placed.meshes })
    if (camera) bodies.push({ id: item.id, fadeable: camera === 'props', shapes: placed.shapes })
    return Object.assign({}, item, { position3D, camera, class: kind })
  })
  return {
    assets,
    bodies,
    geometry: staticPieces.flatMap((piece) => piece.meshes),
    pieces,
    staticPieces,
    sources: [...models.values()].flatMap((item) => item.sources),
  }
}
function plans(cwd: string, name?: string) {
  const file = local(cwd, 'public/automata.json')
  const entries = existsSync(file) ? listing.parse(read(file)).content : []
  return entries
    .filter((entry) => entry.kind === 'sectors3D' && (!name || entry.id === name))
    .map((entry) => {
      if (!/^(?:[\w-]+\/)*[\w-]+\.json$/.test(entry.path)) throw Error('Use a local plan.')
      const path = local(cwd, 'public/' + entry.path)
      const plan = sectors(read(path))
      if (plan.id !== entry.id) throw Error('Check the sector plan id.')
      return { path, plan }
    })
}
function add(cwd: string, options: z.infer<typeof place>) {
  const matches = plans(cwd, options.plan)
  if (matches.length !== 1) throw Error('List one matching sector plan.')
  const { path, plan } = matches[0]!
  const { id: asset, sector, at, turn, surface } = options
  const room = sectorOf(plan, sector)
  const center = (axis: 0 | 1) => room.loop2D.reduce((sum, p) => sum + p[axis], 0) / room.loop2D.length
  const pair = typeof at === 'string' ? JSON.parse(at.startsWith('[') ? at : '[' + at + ']') : at
  const position2D = z.tuple([z.number(), z.number()]).parse(pair ?? [options.x ?? center(0), options.z ?? center(1)])
  const { camera, class: kind } = model(cwd, asset)
  const items = (plan.assets ??= [])
  let index = 1
  while (items.some((item) => item.id === asset + '-' + index)) index++
  const [x, zPosition] = position2D
  const position3D: [number, number, number] = [x, floorAt(room, position2D), zPosition]
  const placement = { asset, sector, position2D, position3D, turn, camera, class: kind, surface }
  items.push({ id: asset + '-' + index, ...placement })
  validatePlacements(cwd, plan)
  writeFileSync(path, writeContent({ schema: sectorsSchema }, plan))
  return items.at(-1)
}
function list(cwd: string) {
  const source = local(cwd, 'SOURCE.md')
  const ledger = existsSync(source) ? readFileSync(source, 'utf8').split('\n') : []
  const usage = plans(cwd).flatMap(({ plan }) => {
    const use = (kind: string, id: string, part: string) => ({ id, kind, where: plan.id + '/' + part })
    const models = (plan.assets ?? []).map((item) => use('models', item.asset, item.sector))
    return models.concat((plan.decals ?? []).map((item) => use('textures', item.picture, item.on)))
  })
  return ['models', 'textures', 'sounds'].flatMap((kind) => {
    const folder = local(cwd, 'public/' + kind)
    if (!existsSync(folder)) return []
    return readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .toSorted((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .flatMap(({ name }) => {
        const root = 'public/' + kind + '/' + name + '/'
        return readdirSync(local(cwd, root))
          .toSorted()
          .filter((file) => /(^|\.)manifest\.json$/.test(file))
          .map((file) => {
            const record = read(local(cwd, root + file))
            const uses = usage.filter((use) => use.kind === kind && use.id === name).map((use) => use.where)
            const clearance = ledger.includes(row(record)) ? record.clearance : null
            return { id: name, kind, class: record.class, clearance, uses: [...new Set(uses)] }
          })
      })
  })
}
type Io = { cwd: string; say(line: string): void; browser?: unknown }
export const placementCommands = ['place', 'list'].map((verb) => ({
  name: 'asset ' + verb,
  tool: 'asset_' + verb,
  summary: verb === 'place' ? 'Place a model on a sector floor.' : 'List assets, clearance and uses.',
  input: verb === 'place' ? place : z.object({}),
  async run(value: unknown, io: Io): Promise<Result<string[]>> {
    try {
      const text = JSON.stringify(verb === 'place' ? add(io.cwd, place.parse(value)) : list(io.cwd), null, 2)
      io.say(text)
      return { ok: true, value: [text] }
    } catch (error) {
      const message =
        error instanceof Error && error.constructor === Error && !('code' in error)
          ? error.message
          : 'Check the placement, sector plan and prepared assets.'
      return { ok: false, problems: [{ file: '', line: 0, message, fix: '' }] }
    }
  },
}))
