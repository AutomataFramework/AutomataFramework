import { quayCrate } from './quay-crate.ts'
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { sourceHook } from './source-3d.ts'
const hook = await sourceHook()
const { prepareAsset3D, buildEnvironment3D, testBakeProfile3D } = await import('../packages/build-3d/src/index.ts')
hook?.deregister()
export { buildEnvironment3D }
export const crateCache = join(import.meta.dirname, '../node_modules/.cache/automata-props')
export function prepareCrate(source = crateCache) {
  const cwd = join(source, 'public/built')
  // Extend the open approach beyond the last camera stop, keeping the shop frontage intact.
  const looks = join(import.meta.dirname, '../packages/examples-3d/looks/public')
  const plan = JSON.parse(readFileSync(join(looks, 'content/courtyard.json'), 'utf8'))
  for (const sector of plan.sectors) for (const point of sector.loop2D) if (point[1] === 8) point[1] = 22
  for (const opening of plan.openings) if (opening.kind === 'open' && opening.b2D[1] === 8) opening.b2D[1] = 22
  mkdirSync(join(source, 'public/content'), { recursive: true })
  writeFileSync(join(source, 'public/content/courtyard.json'), JSON.stringify(plan))
  writeFileSync(join(source, 'public/automata.json'), readFileSync(join(looks, 'automata.json')))
  const result = buildEnvironment3D(source, 'courtyard')
  if (!result.ok) throw Error(result.problems[0]!.message)
  const file = 'intake/quay.glb'
  mkdirSync(join(cwd, 'intake'), { recursive: true })
  writeFileSync(join(cwd, file), quayCrate())
  try {
    prepareAsset3D(cwd, {
      file,
      id: 'quay',
      class: 'prop',
      origin: 'made by hand',
      clearance: '2026-12-20 Original example geometry and texture may ship commercially under MIT.',
    })
  } finally {
    rmSync(join(cwd, file), { force: true })
  }
}

// Direct example bundles can run without the preview or browser setup.
export function prepareStudio(
  source: string,
  name: 'physics' | 'troupe' | 'modern' | 'looks' | 'sectors' | 'world' | 'camera' | 'orbit' | 'pose' | 'capsule',
) {
  const plan = {
    physics: 'room',
    modern: 'hall',
    troupe: 'courtyard',
    sectors: 'hall',
    world: 'harbour',
    looks: 'courtyard',
    camera: 'courtyard',
    orbit: 'courtyard',
    pose: 'course',
    capsule: 'course',
  }[name]
  if (name !== 'physics' && existsSync(join(source, 'public/built', plan, 'manifest.json'))) return
  const profile = name === 'physics' && process.env.TEST_WORKER_INDEX ? testBakeProfile3D : undefined
  const result = buildEnvironment3D(source, plan, profile)
  if (!result.ok) throw Error(result.problems[0]!.message)
}

export function buildExamples({
  packages = join(import.meta.dirname, '../packages'),
  tests,
  limit = tests ? 60_000 : 360_000,
  now = () => performance.now(),
  entries = (directory) => readdirSync(directory, { withFileTypes: true }),
}: {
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
  let selected: string[] | undefined | null = null
  for (const [folder, name] of candidates) {
    const cwd = join(packages, folder)
    const file = join(cwd, 'public/automata.json')
    if (
      !existsSync(file) ||
      !JSON.parse(readFileSync(file, 'utf8')).content?.some((entry: { kind: string }) => entry.kind === 'sectors3D')
    )
      continue
    if (selected === null) selected = tests?.()
    if (
      selected &&
      !selected.some(
        (path) =>
          path.replaceAll('\\', '/').includes(folder + '/') ||
          (!['world', 'camera', 'orbit', 'pose', 'capsule'].includes(name) && path.endsWith('/' + name + '.spec.ts')) ||
          readFileSync(path, 'utf8').includes('/' + name + '/'),
      )
    )
      continue
    const before = now()
    const result = buildEnvironment3D(cwd, undefined, tests ? testBakeProfile3D : undefined)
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
