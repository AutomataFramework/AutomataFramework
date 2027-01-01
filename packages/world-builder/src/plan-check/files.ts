import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { join, sep } from 'node:path'
import { material, type Material } from '@automataframework/3d/scene'
import { contentValue, type Entry, type Result } from '@automataframework/core'
import { listing, pictureClasses } from '../plan/listing.ts'
import { checkSectors, type CompiledSectors } from './check.ts'
export type PlanSource = {
  entry: Entry
  bytes: Buffer
  plan: CompiledSectors
  materials: Record<string, Material>
  pictures: Record<string, string>
}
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
  const checked = checkSectors(bytes.toString(), entry)
  if (!checked.ok) return checked
  const plan = checked.value
  const root = join(cwd, 'public')
  const manifest =
    plan.decals.length || plan.bake?.tintedShadows === true
      ? listing.parse(JSON.parse(read(root, 'automata.json').toString()))
      : undefined
  const materials = plan.bake?.tintedShadows ? readMaterials(root, manifest) : {}
  return {
    ok: true,
    value: {
      entry,
      bytes,
      plan,
      materials,
      pictures: pictureClasses(manifest?.assets),
    },
  }
}
export function readMaterials(
  root: string,
  manifest = listing.parse(JSON.parse(read(root, 'automata.json').toString())),
) {
  const materials: Record<string, Material> = Object.create(null)
  for (const item of manifest.content)
    if (item.kind === 'material3D')
      materials[item.id] = contentValue(material, JSON.parse(read(root, item.path).toString()))
  return materials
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
