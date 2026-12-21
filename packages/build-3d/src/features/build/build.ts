import { pictureClasses } from '../plan-decals/decals.ts'
import { kitLibrary3D } from '../anatomy-pack/pack.ts'
import { checkedAnatomy3D } from '../anatomy-audit/audit.ts'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, sep } from 'node:path'
import type { Entry, Problem, Result } from '@automataframework/core'
import { z } from 'zod'
import { checkSectors3D, type CompiledSectors3D } from '../plan-check/check.ts'
import { buildSurfaces3D } from '../surfaces/spans.ts'
import { buildColliders3D } from '../colliders/build.ts'
import { buildWorld3D } from '../nav/world.ts'
import { bakeLight3D, lightHash3D } from '../light-probes/bake.ts'

export const testBakeProfile3D = Object.freeze({ seed: 7, samples: 2, spacing: 8 })
type Profile = typeof testBakeProfile3D | undefined
export const listing = z.object({
  assets: z.array(z.object({ id: z.string(), class: z.string().optional() })).optional(),
  content: z.array(z.object({ id: z.string(), kind: z.string(), path: z.string() })),
})
const baseNames = ['world.json', 'shell.glb', 'colliders.json', 'light.bin']
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => JSON.stringify(value) + '\n'
const folder = (id: string) => 'public/built/' + id + '/'
type Source = {
  entry: Entry
  bytes: Buffer
  plan: CompiledSectors3D
  pictures: Record<string, string>
  kits: ReturnType<typeof kitLibrary3D>
}

function read(root: string, path: string) {
  if (!lstatSync(root).isDirectory()) throw Error()
  const target = realpathSync(join(root, path))
  if (!target.startsWith(realpathSync(root) + sep) || !target.endsWith('.json')) throw Error()
  return readFileSync(target)
}

function source(cwd: string, entry: Entry): Result<Source> {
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
  const pictures = plan.decals.length
    ? pictureClasses(listing.parse(JSON.parse(read(join(cwd, 'public'), 'automata.json').toString())).assets)
    : {}
  const kits = plan.anatomy.length ? kitLibrary3D(cwd) : []
  return { ok: true, value: { entry, bytes, plan, pictures, kits } }
}

function manifest(
  { entry: { id, path }, bytes, plan, pictures, kits }: Source,
  outputs: { path: string; sha256: string }[],
  profile: Profile,
) {
  const record = {
    format: 1,
    ...(plan.decals.length ? { pictures: hash(json(pictures)) } : {}),
    ...(plan.anatomy.length ? { kits: hash(json(kits)) } : {}),
    shellVersion: 2,
    id,
    profile: profile ? 'test' : 'default',
    revision: plan.revision,
    sources: [{ path: 'public/' + path, sha256: hash(bytes) }],
    outputs,
  }
  return json({ ...record, sha256: hash(json(record)) })
}

function problem(file: string, reason: string): Problem {
  return { file: file.slice(7), line: 1, message: file + ' ' + reason + '.', fix: 'Run `automata environment build`.' }
}

function inspect(cwd: string, input: Source, profile: Profile) {
  const { entry, plan } = input
  const names = plan.anatomy.length || plan.decals.length ? [...baseNames, 'anatomy.glb'] : baseNames
  const base = folder(entry.id)
  const path = base + 'manifest.json'
  const stale = 'was baked from an older public/' + entry.path
  const edited = 'was changed by hand'
  let file = path
  try {
    for (const directory of ['public', 'public/built', base.slice(0, -1)])
      if (!lstatSync(join(cwd, directory)).isDirectory()) return problem(path, 'is missing')
    function bytes(name: string) {
      file = name
      const target = join(cwd, name)
      if (!lstatSync(target).isFile()) throw Error()
      return readFileSync(target)
    }
    const raw = bytes(path).toString()
    const { sha256, ...record } = JSON.parse(raw)
    if (hash(json(record)) !== sha256 || raw !== json({ ...record, sha256 })) return problem(path, edited)
    if (
      record.shellVersion !== 2 ||
      record.revision !== plan.revision ||
      record.sources[0].sha256 !== hash(input.bytes)
    )
      return problem(path, stale)
    if (record.profile !== (profile ? 'test' : 'default')) return problem(path, stale)
    if (
      raw !== manifest(input, record.outputs, profile) ||
      record.outputs.length !== names.length ||
      names.some((name, index) => record.outputs[index].path !== base + name)
    )
      return problem(path, edited)
    const outputs = names.map((name) => bytes(base + name))
    for (const [index, data] of outputs.entries())
      if (hash(data) !== record.outputs[index].sha256) return problem(base + names[index], edited)
    const anatomy = outputs[4]
    const expected = lightHash3D(
      { world: buildWorld3D(plan), shell: outputs[1]!, ...(anatomy && { anatomy }) },
      profile,
    )
    if (!outputs[3]!.subarray(0, 32).equals(expected)) return problem(base + 'light.bin', stale)
  } catch (error) {
    return problem(file, (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'is missing' : edited)
  }
}

export function checkBuiltEnvironment3D(cwd: string, content: readonly Entry[], profile?: Profile): Problem[] {
  return content
    .filter((entry) => entry?.kind === 'sectors3D')
    .flatMap((entry) => {
      try {
        const input = source(cwd, entry)
        if (!input.ok) return input.problems
        const issue = inspect(cwd, input.value, profile)
        return issue ? [issue] : []
      } catch {
        return [problem('public/' + entry.path, 'is missing')]
      }
    })
}

export function isBuiltFresh3D(cwd: string, content: readonly Entry[], profile?: Profile) {
  return checkBuiltEnvironment3D(cwd, content, profile).length === 0
}

export function outputWriter(cwd: string, id: string) {
  const base = folder(id)
  for (const directory of ['public/built', base.slice(0, -1)]) {
    const path = join(cwd, directory)
    if (!existsSync(path)) mkdirSync(path)
    if (!lstatSync(path).isDirectory()) throw Error()
  }
  return function save(name: string, data: string | Uint8Array) {
    const path = base + name
    const target = join(cwd, path)
    const temporary = target + '.' + randomUUID()
    try {
      writeFileSync(temporary, data, { flag: 'wx' })
      renameSync(temporary, target)
    } finally {
      rmSync(temporary, { force: true })
    }
    return { path, sha256: hash(data) }
  }
}

function write(cwd: string, input: Source, profile: Profile) {
  const { plan } = input
  const save = outputWriter(cwd, plan.id)
  const world = buildWorld3D(plan)
  const { shell } = buildSurfaces3D(plan)
  const names = [...baseNames],
    colliders = buildColliders3D(plan)
  const geometry: { world: typeof world; shell: Uint8Array; anatomy?: Uint8Array } = { world, shell }
  if (plan.anatomy.length || plan.decals.length) {
    const result = checkedAnatomy3D(plan, input.entry.path, input.pictures, input.kits)
    if (!result.ok) return result
    geometry.anatomy = result.value.anatomy
    colliders.bodies.push(...result.value.bodies)
    names.push('anatomy.glb')
  }
  const files: (string | Uint8Array)[] = [json(world), shell, json(colliders), bakeLight3D(geometry, profile)]
  if (geometry.anatomy) files.push(geometry.anatomy)
  else rmSync(join(cwd, folder(plan.id), 'anatomy.glb'), { force: true })
  const outputs = files.map((data, index) => save(names[index]!, data))
  save('manifest.json', manifest(input, outputs, profile))
}

export function withSectorPlans(
  cwd: string,
  id: string | undefined,
  run: (input: Source) => Result<string[]>,
): Result<string[]> {
  let file = 'automata.json'
  function refuse(message: string, fix: string): Result<never> {
    return { ok: false, problems: [{ file, line: 1, message, fix }] }
  }
  try {
    const root = join(cwd, 'public')
    if (!lstatSync(root).isDirectory() || !lstatSync(join(root, file)).isFile()) throw Error()
    const { content } = listing.parse(JSON.parse(read(root, file).toString()))
    const inputs: Source[] = []
    const ids = new Set<string>()
    for (const entry of content) {
      if (entry.kind !== 'sectors3D' || (id !== undefined && entry.id !== id)) continue
      file = entry.path
      if (ids.has(entry.id)) throw Error()
      ids.add(entry.id)
      const input = source(cwd, entry)
      if (!input.ok) return input
      inputs.push(input.value)
    }
    if (!inputs.length) return refuse('No matching sector plan is listed.', 'List a sectors3D file and use its id.')
    const built: string[] = []
    for (const input of inputs) {
      file = folder(input.plan.id).slice(7)
      const result = run(input)
      if (!result.ok) return result
      built.push(...result.value)
    }
    return { ok: true, value: built }
  } catch {
    return refuse('Cannot build the environment.', 'Check the plan list, input files and write access inside public.')
  }
}

export function buildEnvironment3D(cwd: string, id?: string, profile?: Profile): Result<string[]> {
  return withSectorPlans(cwd, id, (input) => {
    if (!inspect(cwd, input, profile)) return { ok: true, value: [] }
    const failure = write(cwd, input, profile)
    if (failure) return failure
    return { ok: true, value: [input.plan.id] }
  })
}
