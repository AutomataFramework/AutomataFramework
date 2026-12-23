// Publishes every public package in `packages/` to npm as a preview, after each merge to `main`
// (`.github/workflows/publish.yml`, which installs and builds first). A preview's version is the package's own version
// with `-preview.<run>.sha-<commit>` after it, under the `preview` dist-tag, so `latest` never moves here.
//
// Each package is packed by pnpm, which turns `workspace:*` into the exact version of the other package in this run,
// and the tarball is checked before anything is uploaded: a missing `bin` or `exports` file, or a `workspace:` range
// left in, stops the whole run with nothing published. Packages go out dependencies first.
//
// How it signs in: npm's trusted publishing (GitHub's OIDC token, no secret) once the package has a trusted publisher on
// npm (`npm trust github <package> --file publish.yml ...`), and `NPM_TOKEN` until then. npm tries OIDC first by
// itself, so nothing here changes when a package moves over. npm stops 2FA-bypass tokens publishing in January 2027,
// so every package moves to trusted publishing as soon as it first exists on npm.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** What this script reads from a package's `package.json`. */
export interface Manifest {
  name: string
  version: string
  private?: boolean
  bin?: string | Record<string, string>
  exports?: unknown
  main?: string
  types?: string
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

interface Item {
  manifest: Manifest
  template?: Record<string, string>
  template3D?: Record<string, string>
}

type Package = Item & { dir: string }

type Get = (url: string, init?: RequestInit) => Promise<{ status: number; json?: () => Promise<unknown> }>

const registry = (name: string): string => `https://registry.npmjs.org/${name.replace('/', '%2f')}`
const ranges = ['dependencies', 'peerDependencies', 'optionalDependencies'] as const
const starters = [
  ['template', 'template'],
  ['template3D', 'template-3d'],
] as const

/** The preview version for a base version, a run number and a commit: `0.0.1-preview.42.sha-1a2b3c4`. */
export function previewVersion(base: string, run: string, sha: string): string {
  const release = base.split(/[-+]/)[0] ?? ''
  if (!/^\d+\.\d+\.\d+$/.test(release)) throw new Error(`"${base}" is not a version like 1.2.3.`)
  if (!/^[1-9]\d*$/.test(run)) throw new Error(`"${run}" is not a run number.`)
  if (!/^[0-9a-f]{7,40}$/.test(sha)) throw new Error(`"${sha}" is not a commit.`)
  return `${release}-preview.${run}.sha-${sha.slice(0, 7)}`
}

/** The packages to publish: every folder in `packages/` whose `package.json` is not private, by name. */
export function publishable(root: string): Package[] {
  const packages = join(root, 'packages')
  let dirs: string[]
  try {
    dirs = readdirSync(packages)
  } catch {
    return []
  }
  return dirs
    .map((name) => join(packages, name))
    .flatMap((dir) => {
      let manifest: Manifest
      try {
        manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Manifest
      } catch {
        return []
      }
      const item: Package = { dir, manifest }
      for (const [key, folder] of starters) {
        const path = join(dir, folder, 'package.json')
        if (!existsSync(path)) continue
        const starter = JSON.parse(readFileSync(path, 'utf8')) as Manifest
        item[key] = starter.dependencies ?? {}
      }
      return [item]
    })
    .filter(({ manifest }) => manifest.private !== true)
    .toSorted((a, b) => a.manifest.name.localeCompare(b.manifest.name))
}

/**
 * Only the 2D starter gates create-automata until the 3D packages have their first npm releases.
 */
function workspaceDeps({ manifest, template }: Item, names: Set<string>): string[] {
  const deps = [...ranges.flatMap((field) => Object.keys(manifest[field] ?? {})), ...Object.keys(template ?? {})]
  return [...new Set(deps)].filter((name) => names.has(name))
}

const base = (version: string): string => version.split(/[-+]/)[0] ?? ''

/** Template dependencies whose base version differs from their package's, so the template would ask for a version that does not exist. */
export function templateMismatches(packages: Item[]): string[] {
  const versions = new Map(packages.map(({ manifest }) => [manifest.name, manifest.version]))
  const problems: string[] = []
  for (const item of packages) {
    for (const [key, folder] of starters) {
      for (const [name, requested] of Object.entries(item[key] ?? {})) {
        const version = versions.get(name)
        const expected = requested === '__VERSION__' ? item.manifest.version : requested
        if (version && base(expected) !== base(version))
          problems.push(`${item.manifest.name} ${folder} asks for ${name} at ${expected}, but ${name} is ${version}.`)
      }
    }
  }
  return problems
}

/** The packages with every dependency before the packages that depend on it, name order otherwise. */
export function publishOrder<T extends Item>(packages: T[]): T[] {
  const names = new Set(packages.map(({ manifest }) => manifest.name))
  const byName = new Map(packages.map((item) => [item.manifest.name, item]))
  const done = new Set<string>()
  const order: T[] = []
  const visit = (item: T, path: string[]): void => {
    const { name } = item.manifest
    if (done.has(name)) return
    if (path.includes(name))
      throw new Error(`The packages depend on each other in a circle: ${[...path, name].join(' > ')}.`)
    for (const dep of workspaceDeps(item, names).toSorted()) visit(byName.get(dep) as T, [...path, name])
    done.add(name)
    order.push(item)
  }
  for (const item of packages.toSorted((a, b) => a.manifest.name.localeCompare(b.manifest.name))) visit(item, [])
  return order
}

/**
 * Which packages this run publishes, in order, and why each other one is left out. CI never makes a package's first
 * version: npm gives a first version the `latest` tag whatever `--tag` says, and a package can get its trusted
 * publisher only once it exists. A package whose dependency in this repo is left out is left out too, so no preview
 * points at a version that is not on npm.
 */
export function plan<T extends Item>(packages: T[], known: Set<string>): { publish: T[]; leftOut: string[] } {
  const names = new Set(packages.map(({ manifest }) => manifest.name))
  const out = new Set<string>()
  const publish: T[] = []
  const leftOut: string[] = []
  for (const item of publishOrder(packages)) {
    const { name } = item.manifest
    const missing = workspaceDeps(item, names).filter((dep) => out.has(dep))
    if (!known.has(name)) {
      out.add(name)
      leftOut.push(`${name} is not on npm yet, so it is left out: its first version is the owner's step.`)
    } else if (missing.length > 0) {
      out.add(name)
      leftOut.push(`${name} is left out because ${missing.join(' and ')} is left out, and it depends on it.`)
    } else {
      publish.push(item)
    }
  }
  return { publish, leftOut }
}

/** Every file a manifest promises: its `bin`, every target in `exports`, `main` and `types`. */
export function promisedFiles(manifest: Manifest): string[] {
  const found: string[] = []
  const walk = (value: unknown): void => {
    if (typeof value === 'string') found.push(value)
    else if (value !== null && typeof value === 'object') for (const inner of Object.values(value)) walk(inner)
  }
  walk(manifest.bin)
  walk(manifest.exports)
  walk(manifest.main)
  walk(manifest.types)
  return [...new Set(found.filter((file) => !file.includes('*')).map((file) => file.replace(/^\.\//, '')))]
}

/** What is wrong with a packed tarball: promised files it lacks and `workspace:` ranges left in. Empty when it is fine. */
export function tarballProblems(manifest: Manifest, files: string[]): string[] {
  const inside = new Set(files.map((file) => file.replace(/^package\//, '')))
  const problems = promisedFiles(manifest)
    .filter((file) => !inside.has(file))
    .map((file) => `${manifest.name}: the tarball has no ${file}, which its package.json promises.`)
  for (const field of ranges) {
    for (const [dep, range] of Object.entries(manifest[field] ?? {})) {
      if (range.startsWith('workspace:')) problems.push(`${manifest.name}: ${field} still says ${dep}@${range}.`)
    }
  }
  return problems
}

/** Packs a package with pnpm into `into` and reads back what the tarball really holds. */
export function pack(dir: string, into: string): { tarball: string; manifest: Manifest; files: string[] } {
  const output = execFileSync('pnpm', ['pack', '--pack-destination', into, '--json'], { cwd: dir, encoding: 'utf8' })
  const tarball = (JSON.parse(output) as { filename: string }).filename
  const files = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
  const manifest = JSON.parse(execFileSync('tar', ['-xzOf', tarball, 'package/package.json'], { encoding: 'utf8' }))
  return { tarball, manifest: manifest as Manifest, files }
}

/** Whether npm already has the package at all. */
export async function onNpm(name: string, get: Get = fetch): Promise<boolean> {
  const response = await get(registry(name))
  if (response.status === 404) return false
  if (response.status !== 200) throw new Error(`npm answered ${response.status} for ${name}.`)
  return true
}

/** The version npm's `preview` dist-tag names, read from npm itself rather than a cache; `undefined` when there is none. */
export async function previewTag(name: string, get: Get = fetch): Promise<string | undefined> {
  const response = await get(`https://registry.npmjs.org/-/package/${name.replace('/', '%2f')}/dist-tags`, {
    headers: { 'cache-control': 'no-cache' },
  })
  if (response.status !== 200 || !response.json) throw new Error(`npm answered ${response.status} for ${name}.`)
  return ((await response.json()) as { preview?: string }).preview
}

/**
 * Whether npm lists this version yet. It asks past any cache (a fresh query each time and `no-cache`), first in the
 * package's own list of versions, which is what an install reads, then in the version's own page.
 */
export async function listed(
  name: string,
  version: string,
  get: Get = fetch,
  fresh = String(Date.now()),
): Promise<boolean> {
  const init = { headers: { 'cache-control': 'no-cache' } }
  const whole = await get(`${registry(name)}?fresh=${fresh}`, init)
  if (whole.status === 200 && whole.json) {
    const versions = ((await whole.json()) as { versions?: Record<string, unknown> }).versions ?? {}
    if (version in versions) return true
  }
  const one = await get(`${registry(name)}/${version}?fresh=${fresh}`, init)
  return one.status === 200
}

type Run = (command: string, args: string[]) => { status: number | null; stderr: string }

const runNpm: Run = (command, args) => {
  const result = spawnSync(command, args, { stdio: ['ignore', 'inherit', 'pipe'], encoding: 'utf8' })
  process.stderr.write(result.stderr)
  return { status: result.status, stderr: result.stderr }
}

/**
 * Uploads one tarball. npm's "cannot publish over" for this exact version means an earlier try of this run uploaded it
 * and npm does not list it yet (a job cancelled after the upload can leave that), so it counts as published and the
 * read-back decides.
 */
export function upload(tarball: string, version: string, run: Run = runNpm): 'published' | 'already' {
  const { status, stderr } = run('npm', ['publish', tarball, '--tag', 'preview', '--access', 'public', '--provenance'])
  if (status === 0) return 'published'
  const over = /cannot publish over the previously published versions?: (\S+?)\.?(?:\s|$)/i.exec(stderr)
  if (over?.[1] === version) return 'already'
  throw new Error(`npm publish of ${tarball} failed.`)
}

/** The package.json text with only its version changed. */
export function withVersion(text: string, version: string): string {
  const manifest = JSON.parse(text) as Record<string, unknown>
  manifest.version = version
  return `${JSON.stringify(manifest, null, 2)}\n`
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

type Version = { name: string; version: string }

/**
 * Waits until npm lists every version, within one budget for the whole run, and returns the ones it still does not.
 * npm has taken more than eight minutes to serve a version it had taken (run 18), so the budget is ten.
 */
export async function waitForAll(
  versions: Version[],
  { budgetMs = 600_000, everyMs = 10_000, get = fetch as Get, wait = sleep, now = Date.now } = {},
): Promise<Version[]> {
  const end = now() + budgetMs
  let left = versions
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- one round of reads, then a pause, until all are there
    const seen = await Promise.all(left.map(({ name, version }) => listed(name, version, get)))
    for (const [index, item] of left.entries()) if (seen[index]) console.log(`npm serves ${item.name}@${item.version}.`)
    left = left.filter((_, index) => !seen[index])
    if (left.length === 0 || now() >= end) return left
    // oxlint-disable-next-line no-await-in-loop -- the pause between rounds
    await wait(everyMs)
  }
}

/** The previews earlier runs left under the `preview` tag, other than this run's own versions, to check again. */
export function earlierToCheck(tags: { name: string; version: string | undefined }[], current: Version[]): Version[] {
  const ours = new Set(current.map(({ name, version }) => `${name}@${version}`))
  return tags.flatMap(({ name, version }) =>
    version === undefined || ours.has(`${name}@${version}`) ? [] : [{ name, version }],
  )
}

/**
 * Judges what npm still does not serve at the end of the wait. npm being slow with this run's versions is only a
 * warning, since the next run checks them again; an earlier run's version npm still does not serve is red.
 */
export function readBack(
  current: Version[],
  earlier: Version[],
  left: Version[],
): { red: string[]; warnings: string[] } {
  const key = ({ name, version }: Version): string => `${name}@${version}`
  const ours = new Set(current.map(key))
  const before = new Set(earlier.map(key))
  const red: string[] = []
  const warnings: string[] = []
  for (const item of left) {
    if (ours.has(key(item)))
      warnings.push(`npm took ${key(item)} but does not serve it yet; the next run checks it again.`)
    else if (before.has(key(item))) red.push(`npm took ${key(item)} in an earlier run and still does not serve it.`)
  }
  return { red, warnings }
}

/** The lines to print and the exit code: GitHub warning lines, the red lines, and 1 when there is any red. */
export function finish({ red, warnings }: { red: string[]; warnings: string[] }): {
  warnings: string[]
  red: string[]
  code: number
} {
  return { warnings: warnings.map((line) => `::warning::${line}`), red, code: red.length > 0 ? 1 : 0 }
}

async function main(): Promise<void> {
  const { RUN_NUMBER: run, HEAD_SHA: sha } = process.env
  if (run === undefined || sha === undefined) throw new Error('RUN_NUMBER and HEAD_SHA must be set.')
  const root = fileURLToPath(new URL('..', import.meta.url))
  const packages = publishable(root)
  const known = new Set<string>()
  for (const { manifest } of packages) {
    // oxlint-disable-next-line no-await-in-loop -- a handful of reads, one after another
    if (await onNpm(manifest.name)) known.add(manifest.name)
  }
  const mismatches = templateMismatches(packages)
  if (mismatches.length > 0) throw new Error(`Nothing was published:\n${mismatches.join('\n')}`)
  const { publish, leftOut } = plan(packages, known)
  for (const line of leftOut) console.log(line)
  if (publish.length === 0) {
    console.log('No package to publish.')
    return
  }

  // Every version is set before any package is packed, so pnpm writes the preview version of each dependency.
  for (const { dir, manifest } of publish) {
    const file = join(dir, 'package.json')
    writeFileSync(file, withVersion(readFileSync(file, 'utf8'), previewVersion(manifest.version, run, sha)))
  }
  const into = mkdtempSync(join(tmpdir(), 'preview-'))
  const packed = publish.map(({ dir }) => pack(dir, into))
  const current = packed.map(({ manifest }) => ({ name: manifest.name, version: manifest.version }))
  const tags = await Promise.all(current.map(async ({ name }) => ({ name, version: await previewTag(name) })))
  const earlier = earlierToCheck(tags, current)
  const problems = packed.flatMap(({ manifest, files }) => tarballProblems(manifest, files))
  if (problems.length > 0) throw new Error(`Nothing was published:\n${problems.join('\n')}`)

  for (const { tarball, manifest } of packed) {
    // oxlint-disable-next-line no-await-in-loop -- one package at a time, dependencies first
    if (await listed(manifest.name, manifest.version)) {
      console.log(`npm already has ${manifest.name}@${manifest.version}, so it is not uploaded again.`)
      continue
    }
    console.log(`Publishing ${manifest.name}@${manifest.version} under the preview tag.`)
    if (upload(tarball, manifest.version) === 'already') {
      console.log(`npm already took ${manifest.name}@${manifest.version} and does not list it yet.`)
    }
  }
  for (const { name, version } of earlier)
    console.log(`Checking again that npm serves ${name}@${version} from an earlier run.`)
  const left = await waitForAll([...earlier, ...current])
  const result = finish(readBack(current, earlier, left))
  for (const line of result.warnings) console.log(line)
  for (const line of result.red) console.error(line)
  process.exitCode = result.code
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
