import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import type { Result } from '@automataframework/core'
import { listing } from '../build/build.ts'
import { z } from 'zod'
import { input, local } from '../asset-source/source.ts'
import { hash, row } from '../picture-classes/manifest.ts'
import { floorAt } from '../plan-compile/compile.ts'
import { insideLoop, loopsMeet, type Point2D } from '../plan-schema/loops.ts'
import { sectors3D, type SectorsPlan3D } from '../plan-schema/schema.ts'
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
  const record = read(path)
  const output = record.outputs?.find((item: { path: string }) => item.path === 'model.glb')
  if (!output || output.sha256 !== hash(readFileSync(local(cwd, root + 'model.glb'))))
    throw Error('Prepare ' + name + ' again.')
  const kind = input.shape.class.parse(record.class)
  if (record.id !== name || kind === 'figure') throw Error('Choose a prepared prop or plant.')
  const size = z.number().positive()
  const camera = input.shape.camera.unwrap().nullable().parse(record.camera)
  return { class: kind, camera, size: z.tuple([size, size, size]).parse(record.size) }
}
function sectorOf(plan: SectorsPlan3D, name: string) {
  const sector = plan.sectors.find((item) => item.id === name)
  if (!sector) throw Error('Missing sector ' + name + '.')
  return sector
}
export function validatePlacements3D(cwd: string, plan: SectorsPlan3D) {
  for (const item of sectors3D(plan).assets ?? []) {
    const sector = sectorOf(plan, item.sector)
    const { size, camera, class: kind } = model(cwd, item.asset)
    const [width, , depth] = size
    const [x, depthAt] = item.position2D
    const angle = ((item.turn ?? 0) * Math.PI) / 180
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const corner = (a: number, b: number): Point2D => [x + (a * c + b * s) / 2, depthAt + (b * c - a * s) / 2]
    const corners = [corner(-width, -depth), corner(width, -depth), corner(width, depth), corner(-width, depth)]
    if (
      !insideLoop(sector.loop2D, corners[0]!) ||
      loopsMeet(corners, sector.loop2D) ||
      sector.holes2D?.some(
        (hole) => insideLoop(hole, item.position2D) || insideLoop(corners, hole[0]!) || loopsMeet(hole, corners),
      )
    )
      throw Error('Move ' + item.id + ' inside ' + sector.id + ' and clear of walls and holes.')
    const point = item.position3D
    if (
      (item.class !== undefined && item.class !== kind) ||
      (item.camera !== undefined && item.camera !== camera) ||
      (point && (point[0] !== x || point[2] !== depthAt || point[1] !== floorAt(sector, item.position2D)))
    )
      throw Error('Place ' + item.id + ' again to match its model and floor.')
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
      const plan = sectors3D(read(path))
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
  validatePlacements3D(cwd, plan)
  writeFileSync(path, JSON.stringify(plan, null, 2) + '\n')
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
