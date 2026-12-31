import { copyScreens } from '../../packages/create-automata/src/lib/shared.ts'
import { nodeFolder } from '../../packages/tools/src/lib/node-folder.ts'
// Every example and starter, played with no browser and no pictures.
import { afterAll, beforeAll, mock } from 'bun:test'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Extension,
  type Game,
  type GameDefinition,
  type LoadOptions,
  type Renderer,
  createSimulationHost,
  developModule,
  engineFor,
  gameFromPlan,
  loadGame,
} from '@automataframework/core'
import { giveFigures, loadFigures } from '@automataframework/3d/scene'
import * as looks from '@automataframework/3d/look'
import { bakeModel } from '../../packages/3d/src/bake.ts'
import { buildEnvironment, coarseBakeProfile } from '../../packages/world-builder/src/environment/build.ts'
import { authorGame3D } from '../../packages/characters/src/authoring/commands.ts'
import { makeAssets } from '../../packages/sample-3d/make-assets.ts'
import { coreText } from '../../packages/tools/src/check-models/models.ts'
import { copyStarterFigures } from '../../scripts/preview.ts'
import { shellKindsWith } from '../../packages/shell/src/kinds.ts'
import { pairManifest } from '../../scripts/figure-example.ts'
import { prepareCrate } from '../../scripts/environment-examples.ts'

const packages = join(import.meta.dir, '../../packages')
// Inside the repo, so that a starter that was copied here still finds the packages.
const cache = join(packages, '../node_modules/.cache')
mkdirSync(cache, { recursive: true })
const built = mkdtempSync(join(cache, 'headless-games-'))
afterAll(() => rmSync(built, { recursive: true, force: true }))

type Manifest = Parameters<typeof loadFigures>[0]
type Tools = { name: string; openRenderer?(renderer: unknown): Promise<void> | void }
let started: { game: GameDefinition<unknown>; extensions: readonly Extension[] } | undefined
/** Where the game that is starting finds its files, first match first. */
let folders: string[] = []

function find(path: string) {
  const folder = folders.find((each) => existsSync(join(each, path)))
  if (!folder) throw Error('No game file is called ' + path)
  return readFileSync(join(folder, path))
}
const read = async (path: string) => new Uint8Array(find(path))
const stockTextures = new URL('../../packages/3d/presets/textures/', import.meta.url)
const readAsset = async (path: string) =>
  new Response(path.startsWith(stockTextures.href) ? readFileSync(new URL(path)) : find(path))

mock.module('@automataframework/shell', () => ({
  readAsset,
  startGame(game: GameDefinition<unknown>, options: { extensions?: readonly Extension[] } = {}) {
    started = { game, extensions: options.extensions ?? [] }
  },
}))

// Two examples open a second renderer for their pictures, and steer a look that only a renderer makes ready.
const { createLook } = looks
const steered: Pick<looks.LookOptions, 'ready'> = {}
mock.module('@automataframework/3d/look', () => ({
  ...looks,
  createLook(preset: Parameters<typeof createLook>[0], settings?: looks.LookOptions) {
    if (preset === looks.vintage) steered.ready = settings?.ready ?? (() => {})
    return createLook(preset, settings)
  },
}))

// The examples read the size of the page and draw one decal. Nothing here looks at a picture.
Object.assign(globalThis, {
  location: { search: '', pathname: '/' },
  innerWidth: 1280,
  innerHeight: 720,
  document: { createElement: () => ({}) },
  createImageBitmap: async () => ({ width: 1, height: 1, close() {} }),
  OffscreenCanvas: class {
    getContext = () => ({ drawImage() {}, setTransform() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }) })
  },
})

/** The examples ask their stage which look is on. This one always shows the plain look. */
const stage = {
  looks: { current: () => 'plain' },
  look: () => ({}),
  look3D: () => ({ atmosphere: 'day' }),
  setLook3D() {},
  canvas: { width: 1280, height: 720 },
  quality3D: () => 1,
  rendererName3D: () => 'none',
}

export const games = [
  ...readdirSync(join(packages, 'examples-3d'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(packages, 'examples-3d', entry.name, 'src/main.ts')))
    .map(({ name }) => 'examples-3d/' + name),
  'sample-3d',
  'create-automata/template',
  'create-automata/template-3d',
]

const starter = (game: string) => game.startsWith('create-automata/')

/** A copy with no built files, so no other test that builds the same example meets half a file. */
function copy(game: string, to = join(built, game)) {
  for (const folder of ['public', ...(starter(game) ? ['src'] : [])])
    cpSync(join(packages, game, folder), join(to, folder), {
      recursive: true,
      filter: (path) => !/[\\/]public[\\/]built$/.test(path),
    })
  if (starter(game)) copyScreens(to)
  return to
}

const prepared = new Set<string>()
/** Copies a game and bakes what it needs, once. The answer is its `public` folder. */
function prepare(game: string) {
  const folder = join(built, game, 'public')
  if (prepared.has(game)) return folder
  prepared.add(game)
  const cwd = copy(game)
  if (game === 'create-automata/template-3d') copyStarterFigures(folder)
  if (game === 'sample-3d') makeAssets(join(cwd, 'public'), bakeModel)
  const list = join(cwd, 'public/automata.json')
  writeFileSync(list, readFileSync(list, 'utf8').replace('__ID__', 'starter').replace('__TITLE__', 'Starter'))
  const { content }: Manifest = JSON.parse(readFileSync(list, 'utf8'))
  if (!content.some(({ kind }) => String(kind) === 'sectors3D')) return folder
  const result = buildEnvironment(cwd, undefined, coarseBakeProfile)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return folder
}

const pair = join(built, 'pair')
const crate = join(built, 'crate/built')
beforeAll(async () => {
  copy('examples-3d/figure', pair)
  const authored = await authorGame3D({
    files: { project: nodeFolder(join(pair, 'public')), supplied: nodeFolder(join(packages, 'base-figures')) },
    say() {},
  })
  if (!authored.ok) throw Error(authored.problems[0]!.message)
  for (const name of ['watchman', 'keeper']) {
    const figure = JSON.parse(readFileSync(join(pair, `public/built/${name}.json`), 'utf8'))
    writeFileSync(
      join(pair, `public/built/${name}-splat.json`),
      JSON.stringify({ ...figure, id: figure.id + '-splat', surface: 'splat' }),
    )
  }
  prepareCrate(crate)
}, 60_000)

export function projectSources(name: string) {
  const folder = prepare(name)
  folders = [
    folder,
    join(pair, 'public'),
    join(crate, 'public'),
    join(crate, '..'),
    join(packages, 'base-figures'),
    join(packages, 'examples-3d/looks/public'),
  ]
  return { folder, text: (path: string) => find(path).toString() }
}

/** Prepares and starts a game. `change` may put other text in place of one of its content files. */
export async function openGame(
  name: string,
  change: (path: string, text: string) => string = (_path, text) => text,
  inspect = false,
) {
  const { folder } = projectSources(name)
  started = undefined
  // A game keeps its own state in its module, so each start gets a fresh one.
  if (name === 'shell/tests/fixtures/test-game') {
    const { testGame } = await import('../../packages/shell/tests/fixtures/test-game/src/game.ts')
    started = { game: testGame() as GameDefinition<unknown>, extensions: [] }
  } else await import(join(starter(name) ? built : packages, name, 'src/main.ts') + '?' + crypto.randomUUID())
  const { game: definition, extensions } = started!
  // Keep the real registrations and schedules, but leave GPU setup to browser tests.
  const engine = engineFor(
    inspect
      ? {
          ...definition,
          modules: (definition.modules ?? []).map(({ openRenderer: _openRenderer, ...module }) => module),
        }
      : definition,
  )
  if (inspect) engine.add(developModule())
  const { plan } = await engine.build({ content: null, read })
  const host = createSimulationHost()
  host.plan = plan
  const kinds: NonNullable<LoadOptions['kinds']> = Object.assign(
    inspect ? shellKindsWith(extensions) : {},
    Object.fromEntries(plan.kinds),
    ...extensions.map((extension) => extension.kinds),
  )
  const readText = async (path: string) => {
    const text = change(path, find(path).toString())
    if (inspect && name === 'examples-3d/figure' && path === 'automata.json')
      return JSON.stringify(pairManifest(JSON.parse(text)))
    return coreText(path, text)
  }
  const loaded = await loadGame(readText, host, { extensions, kinds })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  const { manifest } = loaded.value
  const figures = await loadFigures(manifest, read)
  if (!figures.ok) throw Error(JSON.stringify(figures.problems))
  giveFigures(figures.value, host)
  steered.ready?.({ update() {} } as unknown as looks.LookControls)
  const tools = (definition.modules as readonly Tools[] | undefined)?.find((module) => module.name === 'gallery tools')
  await tools?.openRenderer?.({ shared: () => stage, manifest, read: readAsset } satisfies Partial<
    Record<keyof Renderer, unknown>
  >)
  const game: Game<unknown> = gameFromPlan(definition, plan)
  return { game, host, manifest, folder, plan }
}
