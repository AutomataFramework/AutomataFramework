// The playable preview for every pull request (`.github/workflows/preview.yml`). The workflow builds the shell's test
// game from the pull request's code, uploads it to the `automata-framework-preview` Worker (`preview/wrangler.jsonc`)
// under the alias `pr-<number>`, and keeps one comment on the pull request with the link. The link stays the same on
// every push and always plays the newest one. A merge to `main` deploys the Worker itself, so its own link plays `main`.
//
//   node scripts/preview.ts build <folder>   builds the test game into <folder>, and the starter's game into <folder>/starter
//   node scripts/preview.ts link <log>       prints the link from wrangler's upload output, or fails
//   node scripts/preview.ts comment          writes or updates the comment (GH_TOKEN, GITHUB_REPOSITORY, PR, SHA, LINK)
//   node scripts/preview.ts body             puts the link atop the pull request's text (GH_TOKEN, GITHUB_REPOSITORY, PR, LINK)
import { copyFigures } from '../packages/create-automata/template-3d/figure.js'
import { automataBase } from '../packages/base-figures/src/index.ts'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'

/** The first line of the comment this job keeps, so the next push finds it. */
export const marker = '<!-- automata-preview -->'

const bot = 'github-actions[bot]'

/** The link from `wrangler versions upload` output: the pull request's alias link, else the one-version link. */
export function previewLink(log: string): string | null {
  const find = (label: string) => new RegExp(`^${label}:\\s*(https://\\S+)\\s*$`, 'm').exec(log)?.[1] ?? null
  return find('Version Preview Alias URL') ?? find('Version Preview URL')
}

// Table order breaks ties between examples. Package defaults apply only when no example matches.
const routes = Object.entries({
  'temp/gull-street/': '/gull-street/',
  'examples/budget/': '/budget/',
  'examples/yard/': '/yard/',
  'examples/dungeon/': '/dungeon/',
  'examples/corridor/': '/corridor/',
  'examples/cellar/': '/cellar/',
  'examples/beacon-bay/': '/beacon-bay/',
  'scripts/check-base-figure-3d.': '/figure/',
  'scripts/prepare-base-figure-3d.': '/figure/',
  'packages/create-automata/template-3d/': '/starter-3d/',
  'packages/tools/tests/journeys/starter-3d.spec.ts': '/starter-3d/',
  'packages/tools/tests/lib/install-3d.ts': '/starter-3d/',
  'packages/3d/examples/bounce.ts': '/lit2d/',
  'examples/lit2d/': '/lit2d/',
  'packages/3d/examples/hd2d/': '/hd2d/',
  'packages/3d/src/sprites/': '/hd2d/',
  'packages/examples-3d/tinted-glass/': '/tinted-glass/',
  'packages/examples-3d/coplanar/': '/coplanar/',
  'packages/examples-3d/corners/': '/corners/',
  'packages/examples-3d/seams/': '/seams/',
  'packages/3d/tests/features/figure-live/': '/seams/',
  'packages/3d/src/figure-draw/figures.ts': '/figure/',
  'packages/3d/tests/fixtures/splats/': '/figure/',
  'packages/3d/src/figure-draw/': '/seams/',
  'packages/examples-3d/figure/': '/figure/',
  'packages/examples-3d/sectors/': '/sectors/',
  'packages/examples-3d/looks/': '/looks/',
  'packages/examples-3d/world/': '/world/',
  'packages/examples-3d/camera/': '/camera/',
  'packages/examples-3d/orbit/': '/orbit/',
  'packages/examples-3d/props/': '/props/',
  'packages/examples-3d/pose/': '/pose/',
  'packages/examples-3d/capsule/': '/capsule/',
  'packages/examples-3d/troupe/': '/troupe/',
  'packages/examples-3d/physics/': '/physics/',
  'packages/examples-3d/modern/': '/modern/',
  'packages/examples-3d/sample-3d/': '/sample-3d/',
  'packages/examples-3d/starter-3d/': '/starter-3d/',
  'packages/examples-3d/shared/': '/looks/',
  'packages/sample-3d/': '/sample-3d/',
  'packages/base-figures/': '/figure/',
  'packages/characters/': '/figure/',
  'packages/world-builder/': '/sectors/',
  'packages/3d/src/look.ts': '/looks/',
  'packages/3d/src/retro/': '/looks/',
  'packages/3d/src/look-engine/retro/': '/looks/',
  'packages/3d/src/look-engine/grid/': '/looks/',
  'packages/3d/src/pixel-grid/': '/looks/',
  'packages/3d/tests/vintage/': '/looks/',
  'packages/3d/src/physical/': '/modern/',
  'packages/3d/src/film/': '/modern/',
  'packages/3d/src/look-engine/physical/': '/modern/',
  'packages/3d/src/sky/gradient/': '/modern/',
  'packages/3d/src/water/': '/modern/',
  'packages/3d/tests/modern/': '/modern/',
  'packages/3d/tests/fixtures/aim-range/': '/camera/',
  'packages/3d/tests/fixtures/calibration/': '/modern/',
  'packages/3d/tests/fixtures/camera-yard/': '/camera/',
  'packages/3d/tests/fixtures/cameras/': '/camera/',
  'packages/3d/tests/fixtures/effects/': '/looks/',
  'packages/3d/tests/fixtures/figure-game/': '/figure/',
  'packages/3d/tests/fixtures/figures/': '/figure/',
  'packages/3d/tests/fixtures/lit-rooms/': '/looks/',
  'packages/3d/tests/fixtures/mixes/': '/looks/',
  'packages/3d/tests/fixtures/models/': '/sectors/',
  'packages/3d/tests/fixtures/orbit-room/': '/orbit/',
  'packages/3d/tests/fixtures/pose-numbers/': '/pose/',
  'packages/3d/tests/fixtures/scenes/': '/sectors/',
  'packages/physics/tests/fixtures/capsule-2d/': '/capsule/',
  'packages/physics/tests/fixtures/capsule-ground/': '/capsule/',
  'packages/physics/tests/fixtures/crates-2d/': '/physics/',
  'packages/physics/tests/fixtures/falling-boxes/': '/physics/',
  'packages/physics/tests/fixtures/ragdoll/': '/physics/',
  'packages/physics/tests/fixtures/wall-and-trigger/': '/physics/',
  'packages/worlds/tests/fixtures/harbour/': '/world/',
  'packages/worlds/tests/fixtures/play-room/': '/world/',
  'packages/3d/src/camera-modes/orbit.ts': '/orbit/',
  'packages/3d/src/cameras/fade.ts': '/orbit/',
  'packages/3d/src/camera': '/camera/',
  'packages/3d/src/pose/': '/pose/',
  'packages/3d/src/rig/pose.ts': '/pose/',
  'packages/3d/src/draw/beautify.ts': '/looks/',
  'packages/3d/tests/features/fade-sweep/': '/camera/',
  'packages/3d/tests/features/spring-arm/': '/camera/',
  'packages/3d/tests/features/orbit-camera/': '/orbit/',
  'packages/3d/tests/features/wall-fade/': '/orbit/',
  'packages/3d/tests/features/camera': '/camera/',
  'packages/3d/tests/features/shoulder-camera/': '/camera/',
  'packages/3d/tests/features/pose': '/pose/',
  'packages/3d/tests/features/figures/': '/figure/',
  'packages/3d/tests/features/beautify/': '/looks/',
  'packages/physics/src/movement/capsule.ts': '/capsule/',
  'packages/physics/tests/features/floating-capsule/': '/capsule/',
  'packages/extensions/src/sequence-content/steps.ts': '/camera/',
  'packages/extensions/tests/features/camera-steps-3d/': '/camera/',
  'packages/core/src/requests/sound-position-3d.ts': '/sample-3d/',
  'packages/core/tests/features/audio-3d/': '/sample-3d/',
  'packages/core/src/numbers/vector-3d.ts': '/sectors/',
})

const defaults = new Map([
  ['3d', '/sectors/'],
  ['physics', '/physics/'],
  ['worlds', '/world/'],
  ['examples-3d', '/figure/'],
])

export function primaryRoute(changed: readonly string[], body = ''): string {
  const override = /^\s*<!-- automata-preview-route: (\/(?:[a-z0-9-]+\/(?:\?station=[a-z0-9-]+)?)?) -->\s*$/m.exec(
    body,
  )?.[1]
  if (override && override !== '/') return override
  const paths = changed.map((path) => path.replace(/^tests\/scripts\//, 'scripts/'))
  const match = routes.find(([prefix]) => paths.some((path) => path.startsWith(prefix)))
  if (match && override !== '/') return match[1]
  let touches3D = false
  for (const path of paths) {
    const [, name = ''] = path.split('/')
    const fallback = defaults.get(name)
    if (path.startsWith('packages/') && fallback) {
      touches3D = true
      // A new example must have its own route, even when its package has a default.
      if (/^packages\/(examples-3d|[^/]+\/tests\/fixtures)\/[^/]+\//.test(path)) continue
      if (override !== '/') return fallback
    }
    if (/^(packages|scripts)\/(?:.*[-/])?3d[/.-]/i.test(path)) touches3D = true
  }
  if (match || touches3D) {
    throw new Error(
      'Add <!-- automata-preview-route: /camera/ --> to the pull request body with the correct 3D example route.',
    )
  }
  return '/'
}

/** The big link, the same words in the comment and at the top of the pull request. */
export function headline(link: string, route = '/'): string {
  if (route !== '/')
    return `**[Play the ${route.split('/')[1]} example for this pull request](${link.replace(/\/$/, '')}${route})**`
  return `**[Play the test game for this pull request](${link})**`
}

/** Ends the line this job keeps at the top of the pull request's text. At the end, so the link still shows. */
export const bodyMarker = '<!-- automata-preview-link -->'

/**
 * The pull request's text with the link on its first line, below the two attribution lines a session puts first.
 * Gives null when nothing needs to change: the line is already there, or a person already put the link in the text.
 */
export function bodyWithLink(body: string | null | undefined, link: string, route = '/'): string | null {
  const text = body ?? ''
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text === '' ? [] : text.split(/\r?\n/)
  const ours = `${headline(link, route)} ${bodyMarker}`
  // Only a line that ends with the marker is ours: text that only mentions the marker is a person's.
  const at = lines.findIndex((line) => line.trimEnd().endsWith(bodyMarker))
  if (at >= 0) lines.splice(at, 1)
  else if (route === '/' && text.includes(link)) return null
  let top = 0
  if (lines[0]?.startsWith('<!-- claude-projects-attribution')) top = lines[1]?.startsWith('_Requested by') ? 2 : 1
  const head = lines.slice(0, top)
  const rest = lines.slice(top)
  while (rest[0]?.trim() === '') rest.shift()
  const next = [...head, ...(head.length ? [''] : []), ours, ...(rest.length ? ['', ...rest] : [])].join(eol)
  return next === text ? null : next
}

export function commentBody(link: string, sha: string, route = '/'): string {
  const base = link.replace(/\/$/, '')
  return [
    marker,
    headline(link, route),
    ...(route === '/' ? [] : ['', headline(base)]),
    '',
    `[Play the 2D game the starter makes](${base}/starter/)`,
    `[Play Gull Street](${base}/gull-street/)`,
    '',
    `[View the figures](${base}/figure/) · [View splats](${base}/figure/?surface=splat)`,
    '',
    `[Light the harbour in 2D](${base}/lit2d/)`,
    `[Visit the night library in HD-2D](${base}/hd2d/)`,
    `[Change a live figure](${base}/seams/)`,
    `[Inspect the quay crate](${base}/props/)`,
    `[Watch the troupe](${base}/troupe/)`,
    `[Compare light through tinted glass](${base}/tinted-glass/)`,
    `[Compare coplanar faces](${base}/coplanar/)`,
    `[Compare baked corner light](${base}/corners/)`,
    `[Explore Modern materials](${base}/modern/)`,
    `[Explore Vintage looks](${base}/looks/)`,
    `[Explore the hall and terrace](${base}/sectors/)`,
    '',
    `[Play the 3D sample game](${base}/sample-3d/)`,
    '',
    `[Play the 3D game the starter makes](${base}/starter-3d/)`,
    '',
    `[See the pose solver](${base}/pose/)`,
    `[Drop crates and barrels](${base}/physics/)`,
    '',
    `[Play the camera yard](${base}/camera/)`,
    `[Play the orbit room](${base}/orbit/)`,
    `[Play the capsule course](${base}/capsule/)`,
    '',
    `[Walk the harbour](${base}/world/)`,
    '',
    `Built from \`${sha.slice(0, 7)}\`. The link stays the same and plays the newest push.`,
  ].join('\n')
}

interface Comment {
  id: number
  body?: string | null
  user?: { login: string } | null
}

/** The comment this job wrote before, if any: only the bot's, so a person quoting the marker is left alone. */
export function ourComment(comments: Comment[]): number | null {
  return comments.find((c) => c.user?.login === bot && c.body?.startsWith(marker))?.id ?? null
}

async function github(path: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`https://api.github.com/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${process.env.GH_TOKEN}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
    },
  })
  if (!response.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path}: ${response.status}`)
  return response.json()
}

export async function pullPreview(repo: string, pr: string) {
  const path = `repos/${repo}/pulls/${pr}`
  const changed: string[] = []
  const previous: string[] = []
  let body: string
  try {
    const pull = (await github(path)) as { body: string | null; changed_files: number }
    body = pull.body ?? ''
    for (let page = 1; ; page += 1) {
      // oxlint-disable-next-line no-await-in-loop -- the first short page ends the list
      const files = await github(`${path}/files?per_page=100&page=${page}`)
      if (!Array.isArray(files)) throw new Error()
      for (const file of files) {
        if (typeof file.filename !== 'string') throw new Error()
        changed.push(file.filename)
        if (file.previous_filename) previous.push(file.previous_filename)
      }
      if (files.length < 100) break
    }
    if (changed.length < pull.changed_files) throw new Error()
  } catch {
    throw new Error('Could not read the pull request and its changed files for the preview.')
  }
  return { body, route: primaryRoute([...changed, ...previous], body) }
}

async function comment(): Promise<void> {
  const { GITHUB_REPOSITORY: repo, PR: pr, SHA: sha, LINK: link } = process.env
  if (!repo || !pr || !sha || !link) throw new Error('comment needs GITHUB_REPOSITORY, PR, SHA and LINK')
  const { route } = await pullPreview(repo, pr)
  const body = JSON.stringify({ body: commentBody(link, sha, route) })
  const comments: Comment[] = []
  for (let page = 1; ; page += 1) {
    // oxlint-disable-next-line no-await-in-loop -- pages come one after another
    const batch = (await github(`repos/${repo}/issues/${pr}/comments?per_page=100&page=${page}`)) as Comment[]
    comments.push(...batch)
    if (batch.length < 100) break
  }
  const id = ourComment(comments)
  if (id === null) await github(`repos/${repo}/issues/${pr}/comments`, { method: 'POST', body })
  else await github(`repos/${repo}/issues/comments/${id}`, { method: 'PATCH', body })
  console.log(`${id === null ? 'Added' : 'Updated'} the preview comment: ${link}`)
}

async function putLinkInBody(): Promise<void> {
  const { GITHUB_REPOSITORY: repo, PR: pr, LINK: link } = process.env
  if (!repo || !pr || !link) throw new Error('body needs GITHUB_REPOSITORY, PR and LINK')
  const { body, route } = await pullPreview(repo, pr)
  const next = bodyWithLink(body, link, route)
  if (next === null) {
    console.log(`The pull request's text already has the link: ${link}`)
    return
  }
  await github(`repos/${repo}/pulls/${pr}`, { method: 'PATCH', body: JSON.stringify({ body: next }) })
  console.log(`Put the link at the top of the pull request: ${link}`)
}

const build3DAliases = [
  {
    find: '@automataframework/world-builder/kinds',
    replacement: join(import.meta.dirname, '../packages/world-builder/src/kinds.ts'),
  },
  {
    find: '@automataframework/world-builder/plan',
    replacement: join(import.meta.dirname, '../packages/world-builder/src/plan/schema.ts'),
  },
]

/**
 * Builds the game `create-automata` makes (the selected template, named "My game") into `to`, so the preview can play the
 * starter as a newcomer gets it. The copy sits under `node_modules` so its imports reach the packages' own source.
 */
export async function buildStarter(
  to: string,
  template: 'template' | 'template-3d' = 'template',
  modules?: Set<string>,
): Promise<void> {
  const { buildGame } = await import('../packages/shell/tests/lib/test-game.ts')
  const root = join(import.meta.dirname, '..', 'node_modules', '.cache', 'automata-preview')
  mkdirSync(root, { recursive: true })
  const { create } = await import('../packages/create-automata/src/index.ts')
  const folder = mkdtempSync(join(root, 'starter-'))
  const game = join(folder, 'my-game')
  try {
    const starter = join(import.meta.dirname, '..', 'packages', 'create-automata')
    const { version } = JSON.parse(readFileSync(join(starter, 'package.json'), 'utf8'))
    create(game, join(starter, template), version)
    if (template === 'template-3d') {
      const { starterRoom, buildEnvironment, coarseBakeProfile } = await import('./environment-examples.ts')
      const room = starterRoom(join(starter, '..'))
      const result = buildEnvironment(room, 'room', coarseBakeProfile)
      if (!result.ok) throw Error(result.problems[0]!.message)
      cpSync(join(room, 'public/built'), join(game, 'public/built'), { recursive: true })
      copyStarterFigures(join(game, 'public'))
    }
    await buildGame(game, resolve(to), undefined, build3DAliases, modules)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** Preview builds have source packages in place of the starter's installed dependencies. */
export function copyStarterFigures(folder: string) {
  copyFigures(folder, automataBase, (path: string) => join(import.meta.dirname, '../packages/base-figures', path))
}

export const buildPose = (to: string) => buildStudio(to, 'pose')
export const buildCapsule = (to: string) => buildStudio(to, 'capsule')

export async function buildTextureProbe() {
  const { bundle } = await import('../tests/lib/bundle.ts')
  return bundle(join(import.meta.dirname, '../packages/examples-3d/looks/tests/textures.ts'))
}

export async function buildCapsuleReplay() {
  const { bundle } = await import('../tests/lib/bundle.ts')
  return bundle(join(import.meta.dirname, '../packages/examples-3d/capsule/tests/course-replay.ts'))
}

export async function buildPhysics(to: string) {
  const { buildGame, oneAtATime } = await import('../packages/shell/tests/lib/test-game.ts')
  const { prepareStudio } = await import('./environment-examples.ts')
  const source = join(import.meta.dirname, '../packages/examples-3d/physics')
  await oneAtATime(join(source, 'node_modules/.automata-build-lock'), async () => {
    prepareStudio(source, 'physics')
    await buildGame(source, resolve(to))
    // The room is compiled into the game. Only the shell files need runtime loading.
    const file = join(to, 'automata.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    manifest.content = manifest.content.filter((entry: { kind: string }) => entry.kind !== 'sectors3D')
    writeFileSync(file, JSON.stringify(manifest))
  })
}

export const buildCamera = (to: string) => buildStudio(to, 'camera')
export const buildOrbit = (to: string) => buildStudio(to, 'orbit')
export const buildWorld = (to: string) => buildStudio(to, 'world')
export async function buildTintedGlass(to: string) {
  const { prepareGallery } = await import('./environment-examples.ts')
  const name = 'packages/examples-3d/tinted-glass'
  prepareGallery(join(import.meta.dirname, '..', name))
  await buildSmallExample(name, to)
}
export async function buildCoplanar(to: string) {
  const { prepareInlay } = await import('./environment-examples.ts')
  const name = 'packages/examples-3d/coplanar'
  prepareInlay(join(import.meta.dirname, '..', name))
  await buildSmallExample(name, to)
}
export async function buildCorners(to: string) {
  const { prepareStudio } = await import('./environment-examples.ts')
  prepareStudio(join(import.meta.dirname, '../packages/examples-3d/corners'), 'corners')
  await buildSmallExample('packages/examples-3d/corners', to)
}
export const buildSeams = (to: string) => buildSmallExample('packages/examples-3d/seams', to)
export const buildLibrary = (to: string) => buildSmallExample('packages/3d/examples/hd2d', to)
export const buildHarbour = (to: string) => buildSmallExample('examples/lit2d', to)
async function buildSmallExample(
  name:
    | 'packages/examples-3d/tinted-glass'
    | 'packages/examples-3d/coplanar'
    | 'packages/examples-3d/corners'
    | 'examples/lit2d'
    | 'packages/examples-3d/seams'
    | 'packages/3d/examples/hd2d',
  to: string,
) {
  const { buildGame } = await import('../packages/shell/tests/lib/test-game.ts')
  await buildGame(join(import.meta.dirname, '..', name), resolve(to), undefined, build3DAliases)
}
export const buildFigure = (to: string) => buildStudio(to, 'figure')
export const buildProps = (to: string) => buildStudio(to, 'props')
export const buildModern = (to: string) => buildStudio(to, 'modern')
export const buildTroupe = (to: string) => buildStudio(to, 'troupe')
export const buildLooks = (to: string) => buildStudio(to, 'looks')
export const buildSectors = (to: string) => buildStudio(to, 'sectors')
async function buildStudio(
  to: string,
  name:
    'modern' | 'troupe' | 'camera' | 'orbit' | 'pose' | 'capsule' | 'figure' | 'looks' | 'sectors' | 'world' | 'props',
) {
  const source = join(import.meta.dirname, '../packages/examples-3d', name)
  if (name !== 'figure' && name !== 'props') {
    const { prepareStudio } = await import('./environment-examples.ts')
    prepareStudio(source, name)
  }
  const { buildGame, oneAtATime } = await import('../packages/shell/tests/lib/test-game.ts')
  const pair = await (await import('./figure-example.ts')).buildPair()
  await oneAtATime(join(source, 'node_modules/.automata-build-lock'), async () => {
    await buildGame(source, resolve(to), undefined, build3DAliases)
    if (name === 'figure') writeFileSync(join(to, 'automata.json'), JSON.stringify(pair))
  })
  if (name === 'modern') {
    const { prepareGeometry } = await import('./geometry-station.ts')
    prepareGeometry(join(to, 'geometry'))
    const { prepareProbeRoom } = await import('./environment-examples.ts')
    prepareProbeRoom(source, join(to, 'reflections'), 'hall')
  }
  if (name === 'looks') {
    const { prepareProbeRoom } = await import('./environment-examples.ts')
    prepareProbeRoom(source, join(to, 'probe-room'))
  }
  if (name === 'props') {
    const { prepareCrate, crateCache } = await import('./environment-examples.ts')
    if (
      !existsSync(join(crateCache, 'public/built/courtyard/manifest.json')) ||
      !existsSync(join(crateCache, 'public/models/quay/manifest.json'))
    )
      prepareCrate()
    cpSync(join(crateCache, 'public/built/courtyard'), join(to, 'built/courtyard'), { recursive: true })
    cpSync(join(crateCache, 'public/models/quay'), join(to, 'built/public/models/quay'), { recursive: true })
    cpSync(join(source, '../looks/public/content/fixtures.json'), join(to, 'content/fixtures.json'))
  }
  if (name !== 'figure') {
    cpSync(join(source, '../figure/public/built'), join(to, 'built'), { recursive: true })
    return
  }
  for (const { path } of [...pair.content, ...pair.assets])
    if (path.startsWith('clips/')) cpSync(join(source, '../../base-figures', path), join(to, path))
  for (const { asset } of automataBase) cpSync(join(source, '../../base-figures', asset.path), join(to, asset.path))
}

export async function build3D(to: string) {
  await buildLibrary(join(to, 'hd2d'))
  await buildHarbour(join(to, 'lit2d'))
  await buildCoplanar(join(to, 'coplanar'))
  await buildCorners(join(to, 'corners'))
  await buildTintedGlass(join(to, 'tinted-glass'))
  await buildSeams(join(to, 'seams'))
  await buildFigure(join(to, 'figure'))
  await buildModern(join(to, 'modern'))
  await buildTroupe(join(to, 'troupe'))
  await buildLooks(join(to, 'looks'))
  await buildSectors(join(to, 'sectors'))
  await buildProps(join(to, 'props'))
  await buildCamera(join(to, 'camera'))
  await buildOrbit(join(to, 'orbit'))
  await buildSample(to)
  await buildStarter(join(to, 'starter-3d'), 'template-3d')
}

export async function buildSample(to: string, bake?: typeof import('../packages/3d/src/bake.ts').bakeModel) {
  const { buildGame, oneAtATime } = await import('../packages/shell/tests/lib/test-game.ts')
  const { makeAssets, loadBaker } = await import('../packages/sample-3d/make-assets.ts')
  const root = join(import.meta.dirname, '../packages/sample-3d')
  await oneAtATime(join(root, 'node_modules/.automata-build-lock'), async () => {
    makeAssets(undefined, bake ?? (await loadBaker()))
    await buildGame(root, resolve(to, 'sample-3d'), join(root, 'vite.config.ts'))
  })
}

export async function buildGullStreet(to: string) {
  const { buildGame, oneAtATime } = await import('../packages/shell/tests/lib/test-game.ts')
  const root = join(import.meta.dirname, '../temp/gull-street')
  // Plain Node needs the source of every package here, because the tailor runs before the first package build.
  const { paths } = JSON.parse(readFileSync(join(import.meta.dirname, '../tsconfig.json'), 'utf8')).compilerOptions
  const { registerHooks } = await import('node:module')
  const hook = registerHooks({
    resolve(name, context, next) {
      const own =
        paths[name]?.[0] ??
        (/^@automataframework\/[a-z0-9-]+$/.test(name) && `./packages/${name.split('/')[1]}/src/index.ts`)
      return next(own ? new URL('../' + own, import.meta.url).href : name, context)
    },
  })
  const { makeAssets } = await import('../temp/gull-street/make-assets.ts')
  hook.deregister()
  await oneAtATime(join(root, 'node_modules/.automata-build-lock'), async () => {
    await makeAssets()
    await buildGame(root, resolve(to), undefined, build3DAliases)
  })
}

export async function loadBeaconBay() {
  const { sourceHook } = await import('./source-3d.ts')
  const hook = await sourceHook()
  try {
    return await import('../packages/shell/tests/lib/beacon-bay.ts')
  } finally {
    hook?.deregister()
  }
}

export function checkPreviewSizes(folder: string) {
  const oversized: string[] = []
  for (const path of readdirSync(folder, { recursive: true, encoding: 'utf8' }).toSorted()) {
    const entry = lstatSync(join(folder, path))
    if (entry.isDirectory()) continue
    if (!entry.isFile()) throw Error('Cannot verify preview file size for ' + path)
    if (entry.size > 25 * 1024 * 1024) oversized.push(`${path.replaceAll('\\', '/')}: ${entry.size} bytes`)
  }
  if (oversized.length) throw Error('Preview files exceed the 25 MiB upload limit:\n' + oversized.join('\n'))
}

async function build(to: string): Promise<void> {
  const { buildExamples } = await import('./environment-examples.ts')
  const { built: environments, elapsed } = buildExamples({ preview: true })
  console.log('Preview built ' + environments + ' environments in ' + elapsed.toFixed(2) + ' ms.')
  const { buildTestGame, setRoundSeconds } = await import('../packages/shell/tests/lib/test-game.ts')
  const built = await buildTestGame()
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  cpSync(built, to, { recursive: true })
  const { addBay } = await loadBeaconBay()
  const bay = join(to, 'beacon-bay')
  cpSync(built, bay, { recursive: true })
  addBay(bay)
  setRoundSeconds(bay)
  const { addPack } = await import('../packages/shell/tests/lib/pack.ts')
  const { plusGame } = await import('../packages/shell/tests/lib/difficulty.ts')
  const levels = join(to, 'levels')
  cpSync(built, levels, { recursive: true })
  writeFileSync(join(levels, 'config/page.json'), JSON.stringify({ format: 1, id: 'page', kind: 'page' }))
  const manifest = join(levels, 'automata.json')
  const data = JSON.parse(readFileSync(manifest, 'utf8'))
  data.content.push({ id: 'page', kind: 'page', path: 'config/page.json' })
  writeFileSync(manifest, JSON.stringify(data))
  plusGame(levels)
  setRoundSeconds(levels)
  const pack = join(to, 'items')
  cpSync(built, pack, { recursive: true })
  addPack(pack)
  setRoundSeconds(pack)
  const { addMarket } = await import('../packages/shell/tests/lib/market.ts')
  const market = join(to, 'market')
  cpSync(built, market, { recursive: true })
  addMarket(market)
  setRoundSeconds(market)
  const { addMap } = await import('../packages/shell/tests/lib/map.ts')
  const town = join(to, 'map')
  cpSync(built, town, { recursive: true })
  addMap(town, 'explore')
  setRoundSeconds(town)
  const { bundle } = await import('../tests/lib/bundle.ts')
  for (const route of ['cellar', 'corridor', 'dungeon', 'yard', 'budget']) {
    const example = join(import.meta.dirname, '../examples', route)
    // oxlint-disable-next-line no-await-in-loop -- keep one bundle in memory at a time
    await bundle(join(example, 'main.ts'), join(to, route))
    cpSync(join(example, 'index.html'), join(to, route, 'index.html'))
  }
  await buildStarter(join(to, 'starter'))
  await buildGullStreet(join(to, 'gull-street'))
  await buildPose(join(to, 'pose'))
  await buildPhysics(join(to, 'physics'))
  await buildCapsule(join(to, 'capsule'))
  await buildWorld(join(to, 'world'))
  await build3D(to)
  checkPreviewSizes(to)
  console.log(`Built the test game into ${to}, and the starter's game into ${to}/starter`)
}

if (import.meta.main) {
  const [command, arg] = process.argv.slice(2)
  if (command === 'build' && arg) await build(arg)
  else if (command === 'link' && arg) {
    const link = previewLink(readFileSync(arg, 'utf8'))
    if (!link) throw new Error('wrangler printed no preview link')
    console.log(link)
  } else if (command === 'comment' || command === 'body') {
    try {
      if (command === 'comment') await comment()
      else await putLinkInBody()
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      process.exitCode = 1
    }
  } else throw new Error('use: build <folder> | link <log> | comment | body')
}
