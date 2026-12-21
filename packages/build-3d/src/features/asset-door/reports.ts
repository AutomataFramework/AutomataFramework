import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { z } from 'zod'
import type { Result } from '@automataframework/core'
import { readGlb3D } from '@automataframework/3d/scene'
import { isDeepStrictEqual } from 'node:util'
import { input as modelInput, local } from '../asset-source/source.ts'
import { measure, totals } from '../asset-budget/budget.ts'
import { sectorsSchema3D } from '../plan-schema/schema.ts'
const identifier = z.string().regex(/^[\w-]+$/)
function report(cwd: string, options: { id?: string | undefined; plan?: string | undefined }) {
  const read = (path: string) => JSON.parse(readFileSync(local(cwd, 'public/' + path), 'utf8'))
  const records = new Map<string, ReturnType<typeof read>>()
  function model(id: string) {
    if (records.has(id)) return records.get(id)
    const path = 'models/' + identifier.parse(id) + '/manifest.json'
    if (!existsSync(local(cwd, 'public/' + path))) throw Error('Prepare ' + id + ' first.')
    const record = read(path)
    const kind = modelInput.shape.class.parse(record.class)
    if (record.id !== id) throw Error('Prepare ' + id + ' again.')
    if (kind !== 'figure') {
      function level(name: string) {
        const result = readGlb3D(id, readFileSync(local(cwd, 'public/models/' + id + '/' + name + '.glb')))
        if (!result.ok) throw Error('Prepare ' + id + ' again.')
        return result.value
      }
      const near = level('lod0')
      const actual = measure(kind, near, near.meshes, level('lod1').meshes)
      if (!isDeepStrictEqual(actual, record.budget)) throw Error('Prepare ' + id + ' again to update the budget.')
    }
    records.set(id, record)
    return record
  }
  if (options.id) return model(options.id)
  const budget = (id: string) => {
    const record = model(id).budget
    if (!record) throw Error('Missing model budget for ' + id + '.')
    records.set(id, record)
    return record
  }
  const listing = local(cwd, 'public/automata.json')
  const entries: { id: string; kind: string; path: string }[] = existsSync(listing)
    ? (read('automata.json').content ?? [])
    : []
  const plans = entries.filter((entry) => entry.kind === 'sectors3D' && (!options.plan || entry.id === options.plan))
  if (options.plan && !plans.length) throw Error('Missing plan ' + options.plan + '.')
  if (!plans.length) {
    const root = local(cwd, 'public/models')
    return totals(
      'library',
      existsSync(root)
        ? readdirSync(root, { withFileTypes: true })
            .filter((item) => item.isDirectory())
            .map((item) => item.name)
            .toSorted()
            .filter((id) => model(id).budget)
        : [],
      budget,
    )
  }
  return plans.flatMap(({ id, path }) => {
    if (!/^(?:[\w-]+\/)*[\w-]+\.json$/.test(path)) throw Error('Use a local plan.')
    const plan = sectorsSchema3D.parse(read(path))
    for (const item of plan.assets ?? []) {
      if (!plan.sectors.some((sector) => sector.id === item.sector)) throw Error('Missing sector ' + item.sector + '.')
    }
    return plan.sectors.flatMap((sector) =>
      totals(
        id + '/' + sector.id,
        (plan.assets ?? []).filter((asset) => asset.sector === sector.id).map((asset) => asset.asset),
        budget,
      ),
    )
  })
}
export function assetReport(verb: 'inspect' | 'budget') {
  const input = verb === 'inspect' ? z.object({ id: identifier }) : z.object({ plan: identifier.optional() })
  return {
    name: 'asset ' + verb,
    tool: 'asset_' + verb,
    summary:
      verb === 'inspect'
        ? 'Show a prepared model and its clearance.'
        : 'Check sector triangle and texture totals by tier.',
    input,
    async run(options: z.infer<typeof input>, io: { cwd: string; say(line: string): void }): Promise<Result<string[]>> {
      try {
        const text = JSON.stringify(report(io.cwd, input.parse(options)), null, 2)
        io.say(text)
        return { ok: true, value: [text] }
      } catch (error) {
        const message =
          error instanceof Error && error.constructor === Error && !('code' in error)
            ? error.message
            : 'Check the model and plan files.'
        return { ok: false, problems: [{ file: '', line: 0, message, fix: '' }] }
      }
    },
  }
}
