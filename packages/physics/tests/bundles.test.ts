import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { create } from '../../create-automata/src/index.ts'

const entryPath = resolve('packages/physics/src/2d.ts')
function inventory(ids: Iterable<string>) {
  const modules = [...ids].map((id) => id.replaceAll('\\', '/'))
  return {
    previews: modules.filter((id) =>
      /\/(core|shell|3d)\/(src|dist)\/(audio-preview\/|previews\/|figure-draw\/preview\.|preview-ports\/types\.|audio-sources\/observation\.)/.test(
        id,
      ),
    ),
    travel: modules.filter((id) => /\/core\/(src|dist)\/develop\//.test(id)),
    editor: modules.filter((id) => id.includes('/2d/src/editor/') || id.includes('/core/src/editor/')),
    lighting: modules.filter((id) => /\/2d\/(?:src|dist)\/light\//.test(id)),
    three: modules.filter((id) => id.includes('/three/')).toSorted(),
    threeD: modules.filter(
      (id) =>
        id.includes('three-mesh-bvh') ||
        id.includes('/3d/src/') ||
        id.includes('/@automataframework/3d/') ||
        id.includes('rapier3d'),
    ),
    rapier: modules.some((id) => id.includes('rapier2d')),
  }
}
async function standalone() {
  const { rolldown } = await import('rolldown')
  const build = await rolldown({ input: entryPath, tsconfig: 'tsconfig.json', platform: 'browser' })
  try {
    const { output } = await build.generate({ format: 'esm' })
    return inventory(output.flatMap((chunk) => (chunk.type === 'chunk' ? chunk.moduleIds : [])))
  } finally {
    await build.close()
  }
}
async function starter(withPhysics: boolean) {
  const { buildGame } = await import('../../shell/tests/lib/test-game.ts')
  const folder = mkdtempSync(resolve('node_modules/starter-physics-'))
  try {
    const game = join(folder, 'my-game'),
      out = join(folder, 'dist')
    create(game, resolve('packages/create-automata/template'), '0.0.1')
    const entry = join(game, 'src/game.ts')
    const original = readFileSync(entry, 'utf8')
    if (!original.includes('modules: [module2D()]')) throw Error('The starter modules changed.')
    const physics = withPhysics ? ', physicsModule2D(await loadPhysics2D())' : ''
    const source = original.replace(
      'modules: [module2D()]',
      'modules: [module2D()' + physics + ', ...(import.meta.env.DEV ? [developModule()] : [])]',
    )
    const extra = withPhysics ? "import {physicsModule2D,loadPhysics2D} from '@automataframework/physics/2d'\n" : ''
    writeFileSync(entry, "import {developModule} from '@automataframework/core'\n" + extra + source)
    const modules = new Set<string>()
    await buildGame(game, out, undefined, [{ find: '@automataframework/physics/2d', replacement: entryPath }], modules)
    const scripts = readdirSync(out, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.js'))
      .map((file) => readFileSync(join(out, file)))
    return {
      bridge: scripts.some((script) =>
        /(feel|sound|animation|access)\.preview|sound\.(heard|moveEar)|screens\.check|No movement with motion off|Choose a playlist for next|plan\.order|develop\.monitors|develop\.place|render\.capture|__automataModules|sequence\.breakpoints/.test(
          script.toString(),
        ),
      ),
      ...inventory(modules),
      bytes: scripts.reduce((sum, file) => sum + file.length, 0),
      gzip: scripts.reduce((sum, file) => sum + gzipSync(file, { level: 9 }).length, 0),
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
// Vite builds the starter under Node with the same production settings as a game.
if (process.versions.bun) {
  const { expect, test } = await import('bun:test')
  test('S33 the starter adds only 2D Rapier and the standalone entry draws nothing', () => {
    const output = execFileSync('node', [import.meta.filename], {
      cwd: resolve(import.meta.dirname, '../../..'),
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'production', TEST_WORKER_INDEX: '', AUTOMATA_CHARACTERIZE: '' },
    })
    const { entry, plain, physics } = JSON.parse(output)
    expect(entry).toEqual({ previews: [], travel: [], editor: [], lighting: [], three: [], threeD: [], rapier: true })
    expect(plain.bridge).toBe(false)
    expect(physics.bridge).toBe(false)
    expect(plain.previews).toEqual([])
    expect(physics.previews).toEqual([])
    expect(plain.travel).toEqual([])
    expect(physics.travel).toEqual([])
    expect(plain.editor).toEqual([])
    expect(plain.rapier).toBe(false)
    expect(plain.threeD).toEqual([])
    expect(plain.lighting).toEqual([])
    expect(plain.three.length).toBeGreaterThan(0)
    expect(plain.bytes).toBeGreaterThan(0)
    // The host port adds 5,920 bytes to the 3,598,297-byte starter at 150faaf6 on macOS.
    expect(plain.bytes).toBeLessThanOrEqual(3_605_000)
    expect(physics.rapier).toBe(true)
    expect(physics.threeD).toEqual([])
    expect(physics.three).toEqual(plain.three)
  }, 120000)
} else {
  console.log(JSON.stringify({ entry: await standalone(), plain: await starter(false), physics: await starter(true) }))
}
