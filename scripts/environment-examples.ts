import { cpSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { sourceHook } from './source-3d.ts'
const hook = await sourceHook()
const { quayCrate } = await import('./quay-crate.ts')
const { prepareAsset, validatePlacements, bakeLight, buildSurfaces, buildWorld, compileSectors, sectorsSchema } =
  await import('../packages/world-builder/src/index.ts')
const { buildEnvironment, coarseBakeProfile } = await import('../packages/world-builder/src/environment/build.ts')
const { fractureRecords } = await import('../packages/world-builder/src/fracture/build.ts')
const { preparePlacements } = await import('../packages/world-builder/src/asset-place/place.ts')
const { windows } = await import('../packages/world-builder/src/light/portals/portals.ts')
const { resolveScene } = await import('../packages/3d/src/scene.ts')
hook?.deregister()
export { buildEnvironment, coarseBakeProfile }
export const galleryProfile = {
  ...coarseBakeProfile,
  // Isolate the transmitted pool from sparse probes on the frame and noisy bounce samples on split walls.
  lamps: [{ position3D: { x: 2, y: 7.3, z: -3 }, colour: [9700, 9700, 9700], directSurfaceOnly: true }],
  sunKeys: [{ name: 'day', direction: { x: 0, y: 1, z: 0 }, colour: [0, 0, 0], sky: [0, 0, 0] }],
} satisfies Parameters<typeof bakeLight>[1]
export function prepareInlay(source: string) {
  const result = buildEnvironment(source, 'inlay', coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const root = join(source, 'public')
  const plan = sectorsSchema.parse(JSON.parse(readFileSync(join(root, 'content/inlay.json'), 'utf8')))
  delete plan.bake
  const compiled = compileSectors(plan)
  if (!compiled.ok) throw Error(compiled.problems[0]!.message)
  const { shell } = buildSurfaces(compiled.value)
  const { geometry: assets } = validatePlacements(source, plan)
  const light = bakeLight({ world: buildWorld(compiled.value), shell, assets }, coarseBakeProfile)
  writeFileSync(join(root, 'built/unculled.glb'), shell)
  writeFileSync(join(root, 'built/unculled.bin'), light)
  return result
}
export function prepareGallery(source: string) {
  const profile = galleryProfile
  const result = buildEnvironment(source, 'gallery', profile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const root = join(source, 'public')
  const plan = sectorsSchema.parse(JSON.parse(readFileSync(join(root, 'content/gallery.json'), 'utf8')))
  delete plan.bake!.tintedShadows
  const compiled = compileSectors(plan)
  if (!compiled.ok) throw Error(compiled.problems[0]!.message)
  const folder = join(root, 'built/gallery')
  const shell = readFileSync(join(folder, 'shell.glb'))
  const anatomy = readFileSync(join(folder, 'anatomy.glb'))
  writeFileSync(join(folder, 'opaque.bin'), bakeLight({ world: buildWorld(compiled.value), shell, anatomy }, profile))
  return result
}
export function starterRoom(packages: string) {
  const source = join(packages, 'create-automata/template-3d/public')
  const cache = join(packages, '../node_modules/.cache/automata-starter-3d')
  for (const path of ['automata.json', 'content/room.json']) cpSync(join(source, path), join(cache, 'public', path))
  return cache
}
export const crateCache = join(import.meta.dirname, '../node_modules/.cache/automata-props')
export function prepareCrate(cwd = crateCache) {
  // Extend the open approach beyond the last camera stop, keeping the shop frontage intact.
  const looks = join(import.meta.dirname, '../packages/examples-3d/looks/public')
  const plan = JSON.parse(readFileSync(join(looks, 'content/courtyard.json'), 'utf8'))
  for (const sector of plan.sectors) for (const point of sector.loop2D) if (point[1] === 8) point[1] = 22
  for (const opening of plan.openings) if (opening.kind === 'open' && opening.b2D[1] === 8) opening.b2D[1] = 22
  plan.assets = [{ id: 'quay-1', asset: 'quay', position2D: [4.45, 3.82], sector: 'yard' }]
  mkdirSync(join(cwd, 'public/content'), { recursive: true })
  writeFileSync(join(cwd, 'public/content/courtyard.json'), JSON.stringify(plan))
  writeFileSync(join(cwd, 'public/automata.json'), readFileSync(join(looks, 'automata.json')))
  const file = 'intake/quay.glb'
  mkdirSync(join(cwd, 'intake'), { recursive: true })
  writeFileSync(join(cwd, file), quayCrate())
  try {
    prepareAsset(cwd, {
      file,
      id: 'quay',
      class: 'prop',
      origin: 'made by hand',
      clearance: '2026-12-20 Original example geometry and texture may ship commercially under MIT.',
    })
  } finally {
    rmSync(join(cwd, file), { force: true })
  }
  const result = buildEnvironment(cwd, 'courtyard', coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value.length > 0
}

/** Keep each probe variant separate from the recorded bake. */
export function prepareProbeRoom(source: string, output: string, room: 'hall' | 'courtyard' = 'courtyard') {
  const root = join(source, 'public')
  const plan = sectorsSchema.parse(JSON.parse(readFileSync(join(root, 'content/' + room + '.json'), 'utf8')))
  const compiled = compileSectors(plan)
  if (!compiled.ok) throw Error(compiled.problems[0]!.message)
  const shell = readFileSync(join(root, 'built/' + room + '/shell.glb'))
  const position3D = { x: 4, y: 1.5, z: 3 }
  const reflectionProbe3D = {
    size3D: { x: 8, y: 5, z: 6 },
    priority: 1,
    faces: room === 'hall' ? 32 : 64,
    parallax: 'box',
  } as const
  const reflectionProbes = [{ position3D, ...reflectionProbe3D }]
  const input = { world: buildWorld(compiled.value), shell, reflectionProbes }
  mkdirSync(output, { recursive: true })
  writeFileSync(
    join(output, 'light.bin'),
    bakeLight(input, {
      ...coarseBakeProfile,
      lamps: [{ position3D, colour: room === 'hall' ? [42, 18, 4] : [2, 60, 24] }],
    }),
  )
}

// Keep the optional station out of the shared hall manifest and its cache key.
function prepareWorldStation(source: string) {
  const id = 'world-station'
  const folder = join(source, 'public/built', id)
  const placed = preparePlacements(source, { assets: [], sectors: [] })
  const { records } = fractureRecords(source, id, placed)
  mkdirSync(folder, { recursive: true })
  for (const [file, bake] of records) writeFileSync(join(folder, file), bake())
}

// Direct example bundles can run without the preview or browser setup.
export function prepareStudio(
  source: string,
  name:
    | 'corners'
    | 'physics'
    | 'troupe'
    | 'modern'
    | 'looks'
    | 'sectors'
    | 'world'
    | 'camera'
    | 'orbit'
    | 'pose'
    | 'capsule',
) {
  if (name === 'modern') {
    prepareWorldStation(source)
    return prepareHall(source)
  }
  const plan = {
    corners: 'cove',
    physics: 'room',
    troupe: 'courtyard',
    sectors: 'hall',
    world: 'harbour',
    looks: 'courtyard',
    camera: 'courtyard',
    orbit: 'courtyard',
    pose: 'course',
    capsule: 'course',
  }[name]
  const result = buildEnvironment(source, plan, coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
}

export function prepareHall(source: string) {
  const result = buildEnvironment(source, 'hall', coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const root = join(source, 'public')
  const scene = resolveScene(JSON.parse(readFileSync(join(root, 'content/lighting.json'), 'utf8')))
  const portals = windows(scene.objects.filter((object) => object.components?.lightPortal3D))
  const compiled = compileSectors(
    sectorsSchema.parse(JSON.parse(readFileSync(join(root, 'content/hall.json'), 'utf8'))),
  )
  if (!compiled.ok) throw Error(compiled.problems[0]!.message)
  const shell = readFileSync(join(root, 'built/hall/shell.glb'))
  const light = bakeLight({ world: buildWorld(compiled.value), shell, portals }, coarseBakeProfile)
  writeFileSync(join(root, 'built/hall/lighting.bin'), light)
}

export function buildExamples({
  packages = join(import.meta.dirname, '../packages'),
  tests,
  preview = false,
  limit = tests || preview ? 60_000 : 360_000,
  now = () => performance.now(),
  entries = (directory) => readdirSync(directory, { withFileTypes: true }),
}: {
  preview?: boolean
  packages?: string
  tests?: () => string[] | undefined
  limit?: number
  now?: () => number
  entries?: (directory: string) => { name: string; isDirectory(): boolean }[]
} = {}) {
  const start = now()
  const examples = join(packages, 'examples-3d')
  const candidates = [
    ...entries(examples)
      .filter((item) => item.isDirectory() && item.name !== 'node_modules')
      .toSorted((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((item) => ['examples-3d/' + item.name, item.name] as const),
    ['sample-3d', 'sample-3d'] as const,
    ['create-automata/template-3d', 'starter-3d'] as const,
  ]
  let slowest = '',
    longest = -1,
    built = 0
  if (preview && existsSync(join(examples, 'props'))) {
    const before = now()
    if (prepareCrate()) built++
    slowest = 'props'
    longest = now() - before
  }
  let selected: string[] | undefined | null = null
  for (const [folder, name] of candidates) {
    const cwd = join(packages, folder)
    const file = join(cwd, 'public/automata.json')
    if (
      !existsSync(file) ||
      !JSON.parse(readFileSync(file, 'utf8')).content?.some((entry: { kind: string }) => entry.kind === 'sectors3D')
    )
      continue
    if (selected === null) selected = tests?.()?.map((path) => path.replaceAll('\\', '/'))
    if (
      selected &&
      !selected.some(
        (path) =>
          path.includes(folder + '/') ||
          (!['world', 'camera', 'orbit', 'pose', 'capsule'].includes(name) && path.endsWith('/' + name + '.spec.ts')) ||
          readFileSync(path, 'utf8').includes('/' + name + '/'),
      )
    )
      continue
    const before = now()
    if (name === 'modern') prepareWorldStation(cwd)
    const source = name === 'starter-3d' ? starterRoom(packages) : cwd
    const result =
      name === 'coplanar'
        ? prepareInlay(source)
        : name === 'tinted-glass'
          ? prepareGallery(source)
          : buildEnvironment(source, undefined, tests || preview ? coarseBakeProfile : undefined)
    if (!result.ok) throw Error(name + ': ' + result.problems[0]!.message + ' ' + result.problems[0]!.fix)
    if (result.value.length) built++
    const duration = now() - before
    if (duration > longest) {
      slowest = name
      longest = duration
    }
  }
  const elapsed = now() - start
  if (elapsed > limit)
    throw Error('Building environments exceeded ' + limit + ' ms with ' + slowest + ' taking the longest.')
  return { built, elapsed }
}
