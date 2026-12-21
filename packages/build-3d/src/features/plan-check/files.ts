import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { join, sep } from 'node:path'
import type { Entry, Result } from '@automataframework/core'
import { listing, pictureClasses } from '../plan-schema/listing.ts'
import { checkSectors3D, type CompiledSectors3D } from './check.ts'
export type PlanSource = { entry: Entry; bytes: Buffer; plan: CompiledSectors3D; pictures: Record<string, string> }
function read(root: string, path: string) {
  if (!lstatSync(root).isDirectory()) throw Error()
  const target = realpathSync(join(root, path))
  if (!target.startsWith(realpathSync(root) + sep) || !target.endsWith('.json')) throw Error()
  return readFileSync(target)
}

export function readPlan(cwd: string, entry: Entry): Result<PlanSource> {
  if (
    !/^[a-z][a-z0-9-]*$/.test(entry.id) ||
    !/^[\w.-]+(?:\/[\w.-]+)*\.json$/.test(entry.path) ||
    entry.path.split('/').some((segment) => segment === '.' || segment === '..')
  )
    throw Error()
  const bytes = read(join(cwd, 'public'), entry.path)
  const checked = checkSectors3D(bytes.toString(), entry)
  if (!checked.ok) return checked
  const plan = checked.value
  const assets = plan.decals.length
    ? listing.parse(JSON.parse(read(join(cwd, 'public'), 'automata.json').toString())).assets
    : []
  return {
    ok: true,
    value: {
      entry,
      bytes,
      plan,
      pictures: pictureClasses(assets),
    },
  }
}
export function withSectorPlans(
  cwd: string,
  id: string | undefined,
  run: (input: PlanSource) => Result<string[]>,
): Result<string[]> {
  let file = 'automata.json'
  function refuse(message: string, fix: string): Result<never> {
    return { ok: false, problems: [{ file, line: 1, message, fix }] }
  }
  try {
    const root = join(cwd, 'public')
    if (!lstatSync(root).isDirectory() || !lstatSync(join(root, file)).isFile()) throw Error()
    const { content } = listing.parse(JSON.parse(read(root, file).toString()))
    const inputs: PlanSource[] = []
    const ids = new Set<string>()
    for (const entry of content) {
      if (entry.kind !== 'sectors3D' || (id !== undefined && entry.id !== id)) continue
      file = entry.path
      if (ids.has(entry.id)) throw Error()
      ids.add(entry.id)
      const input = readPlan(cwd, entry)
      if (!input.ok) return input
      inputs.push(input.value)
    }
    if (!inputs.length) return refuse('No matching sector plan is listed.', 'List a sectors3D file and use its id.')
    const built: string[] = []
    for (const input of inputs) {
      file = 'built/' + input.plan.id + '/'
      const result = run(input)
      if (!result.ok) return result
      built.push(...result.value)
    }
    return { ok: true, value: built }
  } catch {
    return refuse('Cannot build the environment.', 'Check the plan list, input files and write access inside public.')
  }
}
