import { fractureRecords } from '../fracture/build.ts'
import { bakeDigest } from '@automataframework/3d/bake'
import { materialCopies, prepareMaterialFolder } from '../picture-materials/sample.ts'
import { readMaterials, readPlan, type PlanSource, withSectorPlans } from '../plan-check/files.ts'
import { preparePlacements } from '../asset-place/place.ts'
import { scatterSplats3D } from '../surfaces/scatter.ts'
import { kitLibrary } from '../anatomy/kits/pack.ts'
import { checkedAnatomy3D } from '../anatomy/audit.ts'
import { randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Entry, Problem, Result } from '@automataframework/core'
import { local } from '../asset-intake/source.ts'
import { buildSurfaces } from '../surfaces/spans.ts'
import { buildColliders } from '../surfaces/build.ts'
import { bakeNavigationMesh3D } from '../navigation/mesh.ts'
import { buildWorld } from '../light-bake/world.ts'
import { buildLight3D } from '../light-bake/seam/baker.ts'
import { lightHash, type LightInput } from '../light-bake/bake.ts'

export { withSectorPlans }
/** Provides a fixed seed and sparse lighting samples for coarse builds. */
export const coarseBakeProfile = Object.freeze({ seed: 7, samples: 2, spacing: 8 })
type Profile = typeof coarseBakeProfile | undefined
const baseNames = ['world.json', 'shell.glb', 'colliders.json', 'light.bin']
const json = (value: unknown) => JSON.stringify(value) + '\n'
const folder = (id: string) => 'public/built/' + id + '/'
type LayerPlan = Pick<PlanSource, 'plan' | 'pictures'>
type Source = PlanSource & ReturnType<typeof layers>
function pictureSources(cwd: string, { plan, pictures }: LayerPlan) {
  const sources = []
  for (const id of new Set(plan.decals.map((item) => item.picture))) {
    const kind = pictures[id]
    if (kind !== 'sign' && kind !== 'decal') throw Error(id + ' needs a sign or decal picture.')
    const root = 'public/textures/' + id + '/'
    const path = root + kind + '.manifest.json'
    const bytes = readFileSync(local(cwd, path))
    const picture = JSON.parse(bytes.toString())
    const name = id + '.vintage.png'
    const sha256 = bakeDigest(readFileSync(local(cwd, root + name)))
    if (
      picture.id !== id ||
      picture.class !== kind ||
      !picture.outputs.some((item: { path: string; sha256: string }) => item.path === name && item.sha256 === sha256)
    )
      throw Error('Prepare ' + id + ' with a Vintage copy.')
    sources.push({ path, sha256: bakeDigest(bytes) }, { path: root + name, sha256 })
  }
  return sources
}
function layers(cwd: string, source: LayerPlan) {
  const { plan } = source
  const kits = plan.anatomy.length ? kitLibrary(cwd) : []
  const placed = preparePlacements(cwd, plan)
  placed.sources.push(...pictureSources(cwd, source))
  const splats = plan.splats.map(({ id, kind, on }) => ({ id, kind, on, path: id + '.splat.glb' }))
  const names = [...baseNames]
  if (plan.navigationMesh) names.push('navigation-mesh.json')
  if (plan.anatomy.length || plan.decals.length) names.push('anatomy.glb')
  if (placed.assets.length) names.push('assets.json')
  if (splats.length) names.push('splats.json', ...splats.map((item) => item.path))
  const { records, paintedLight, reflectionProbes } = fractureRecords(cwd, plan.id, placed)
  names.push(...records.keys())
  const { copies, palette } = materialCopies(cwd, plan)
  return {
    kits,
    records,
    paintedLight,
    reflectionProbes,
    ...placed,
    splats,
    copies,
    palette,
    names: [...names, ...copies.keys()],
  }
}

export function checkLayers3D(cwd: string, { plan, pictures }: LayerPlan, file: string): Problem[] {
  try {
    const { kits, assets } = layers(cwd, { plan, pictures })
    if (plan.anatomy.length || plan.decals.length) {
      const checked = checkedAnatomy3D(plan, file, pictures, kits)
      if (!checked.ok) return checked.problems
    }
    if (plan.splats.length) plan.splats.forEach(scatterSplats3D(plan, { seed: plan.seed, assets }))
    return []
  } catch (error) {
    return [layerProblem(file, error)]
  }
}
function layerProblem(file: string, error: unknown): Problem {
  const message =
    error instanceof Error && !('code' in error) && !(error instanceof SyntaxError) && !('issues' in error)
      ? error.message
      : 'Check the prepared models, kits and pictures.'
  return { file, line: 1, message, fix: 'Check the plan and prepare its assets again.' }
}
const shellVersion = (plan: Source['plan']) => (plan.bake?.coplanarCull ? 7 : 5)
function manifest(
  { entry: { id, path }, bytes, plan, pictures, kits, sources, palette }: Source,
  outputs: { path: string; sha256: string }[],
  profile: Profile,
) {
  const record = {
    format: 1,
    ...(plan.decals.length ? { pictures: bakeDigest(json(pictures)) } : {}),
    ...(plan.anatomy.length ? { kits: bakeDigest(json(kits.map(({ uid: _uid, ...kit }) => kit))) } : {}),
    shellVersion: shellVersion(plan),
    ...(palette && { palette: bakeDigest(json(palette)) }),
    ...(plan.splats.some(({ kind }) => kind === 'canopy') ? { canopyVersion: 3 } : {}),
    id,
    profile: profile ? 'coarse' : 'default',
    revision: plan.revision,
    sources: [{ path: 'public/' + path, sha256: bakeDigest(bytes) }, ...sources],
    outputs,
  }
  return json({ ...record, sha256: bakeDigest(json(record)) })
}
function problem(file: string, reason: string): Problem {
  return { file: file.slice(7), line: 1, message: file + ' ' + reason + '.', fix: 'Run `automata environment build`.' }
}

function inspect(cwd: string, input: Source, profile: Profile) {
  const { entry, plan, names, geometry: assets, paintedLight, reflectionProbes } = input
  const base = folder(entry.id)
  const path = base + 'manifest.json'
  const stale = 'was baked from an older public/' + entry.path
  const edited = 'was changed by hand'
  let file = path
  try {
    for (const directory of ['public', 'public/built', base.slice(0, -1)])
      if (!lstatSync(join(cwd, directory)).isDirectory()) return problem(path, 'is missing')
    if (input.copies.size && !lstatSync(join(cwd, base, 'materials')).isDirectory()) return problem(path, edited)
    function bytes(name: string) {
      file = name
      return builtReader(cwd)(name)
    }
    const raw = bytes(path).toString()
    const { sha256, ...record } = JSON.parse(raw)
    if (bakeDigest(json(record)) !== sha256 || raw !== json({ ...record, sha256 })) return problem(path, edited)
    if (
      record.shellVersion !== shellVersion(plan) ||
      record.revision !== plan.revision ||
      record.sources[0].sha256 !== bakeDigest(input.bytes)
    )
      return problem(path, stale)
    if (json(record.sources.slice(1)) !== json(input.sources))
      return problem(path, 'was baked from older prepared assets')
    if (record.profile !== (profile ? 'coarse' : 'default')) return problem(path, stale)
    if (
      raw !== manifest(input, record.outputs, profile) ||
      record.outputs.length !== names.length ||
      names.some((name, index) => record.outputs[index].path !== base + name)
    )
      return problem(path, edited)
    const outputs = names.map((name) => bytes(base + name))
    for (const [index, data] of outputs.entries())
      if (bakeDigest(data) !== record.outputs[index].sha256) return problem(base + names[index], edited)
    const anatomy = outputs[names.indexOf('anatomy.glb')]
    const world = buildWorld(plan)
    const shell = outputs[1]!
    const expected = lightHash(
      { world, shell, materials: input.materials, assets, paintedLight, reflectionProbes, ...(anatomy && { anatomy }) },
      profile,
    )
    if (!outputs[3]!.subarray(0, 32).equals(expected)) return problem(base + 'light.bin', stale)
  } catch (error) {
    return problem(file, (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'is missing' : edited)
  }
}

/**
 * Reports missing or stale environment builds.
 * @param cwd - Game project directory.
 * @param content - Manifest entries to check.
 * @param profile - Expected lighting bake profile.
 */
export function checkBuiltEnvironment(cwd: string, content: readonly Entry[], profile?: Profile): Problem[] {
  return content
    .filter((entry) => entry?.kind === 'sectors3D')
    .flatMap((entry) => {
      try {
        const input = readPlan(cwd, entry)
        if (!input.ok) return input.problems
        const prepared = prepare(cwd, input.value)
        if (!prepared.ok) return prepared.problems
        const issue = inspect(cwd, prepared.value, profile)
        return issue ? [issue] : []
      } catch {
        return [problem('public/' + entry.path, 'is missing')]
      }
    })
}
/**
 * Checks whether all required environment builds are current.
 * @param cwd - Game project directory.
 * @param content - Manifest entries to check.
 * @param profile - Expected lighting bake profile.
 */
export function isBuiltFresh(cwd: string, content: readonly Entry[], profile?: Profile) {
  return checkBuiltEnvironment(cwd, content, profile).length === 0
}

export const builtReader = (directory: string) => (file: string) => {
  const path = join(directory, file)
  if (!lstatSync(path).isFile()) throw Error()
  return readFileSync(path)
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
    return { path, sha256: bakeDigest(data) }
  }
}

function write(cwd: string, input: Source, profile: Profile) {
  const { plan, materials, geometry: positions, paintedLight, reflectionProbes } = input
  const save = outputWriter(cwd, plan.id)
  const world = buildWorld(plan)
  const { shell } = buildSurfaces(plan, [], input.staticPieces)
  const { names, assets, splats, bodies } = input
  const colliders = buildColliders(plan)
  const geometry: LightInput = { world, shell, materials, assets: positions, paintedLight, reflectionProbes }
  if (plan.anatomy.length || plan.decals.length) {
    const result = checkedAnatomy3D(plan, input.entry.path, input.pictures, input.kits)
    if (!result.ok) return result
    geometry.anatomy = result.value.anatomy
    colliders.bodies.push(...result.value.bodies)
  }
  const files: (string | Uint8Array)[] = [
    json(world),
    shell,
    json({ ...colliders, bodies: [...colliders.bodies, ...bodies] }),
    buildLight3D(geometry, profile),
  ]
  if (plan.navigationMesh) files.push(json(bakeNavigationMesh3D(plan)))
  if (geometry.anatomy) files.push(geometry.anatomy)
  if (assets.length) files.push(json(assets))
  if (splats.length) {
    const scatter = scatterSplats3D(plan, { seed: plan.seed, assets })
    files.push(json(splats), ...plan.splats.map(scatter))
  }
  for (const bake of input.records.values()) files.push(bake())
  const directory = join(cwd, folder(plan.id))
  prepareMaterialFolder(directory, input.copies)
  for (const render of input.copies.values()) files.push(render())
  for (const name of readdirSync(directory))
    if (
      (['navigation-mesh.json', 'anatomy.glb', 'assets.json', 'splats.json'].includes(name) ||
        name.endsWith('.splat.glb') ||
        /^shards\.[\w.-]+\.bin$/.test(name)) &&
      !names.includes(name)
    )
      rmSync(join(directory, name), { force: true })
  const outputs = files.map((data, index) => save(names[index]!, data))
  save('manifest.json', manifest(input, outputs, profile))
}
function prepare(cwd: string, source: PlanSource): Result<Source> {
  try {
    const prepared = layers(cwd, source)
    const materials = prepared.reflectionProbes.length ? readMaterials(join(cwd, 'public')) : source.materials
    return { ok: true, value: { ...source, ...prepared, materials } }
  } catch (error) {
    return { ok: false, problems: [layerProblem(source.entry.path, error)] }
  }
}
/**
 * Builds environment outputs for selected sector plans.
 * @param cwd - Game project directory.
 * @param id - Plan ID to limit the build.
 * @param profile - Lighting bake settings.
 */
export function buildEnvironment(cwd: string, id?: string, profile?: Profile): Result<string[]> {
  return withSectorPlans(cwd, id, (source) => {
    const prepared = prepare(cwd, source)
    if (!prepared.ok) return prepared
    const input = prepared.value
    if (!inspect(cwd, input, profile)) return { ok: true, value: [] }
    const failure = write(cwd, input, profile)
    if (failure) return failure
    return { ok: true, value: [input.plan.id] }
  })
}
