import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { rolldown } from 'rolldown'
import { create } from '../../../create-automata/src/index.ts'
import { buildGame } from '../../../shell/tests/lib/test-game.ts'

const entry = resolve('packages/physics/src/2d.ts')
function inventory(ids: Iterable<string>) {
  const modules = [...ids].map((id) => id.replaceAll('\\', '/'))
  return {
    three: modules.filter((id) => id.includes('/three/')).toSorted(),
    threeD: modules.filter(
      (id) => id.includes('/3d/src/') || id.includes('/@automataframework/3d/') || id.includes('rapier3d'),
    ),
    rapier: modules.some((id) => id.includes('rapier2d')),
  }
}
async function standalone() {
  const build = await rolldown({ input: entry, tsconfig: 'tsconfig.json', platform: 'browser' })
  try {
    const { output } = await build.generate({ format: 'esm' })
    return inventory(output.flatMap((chunk) => (chunk.type === 'chunk' ? chunk.moduleIds : [])))
  } finally {
    await build.close()
  }
}
async function starter(withPhysics: boolean) {
  const folder = mkdtempSync(resolve('node_modules/starter-physics-'))
  try {
    const game = join(folder, 'my-game'),
      out = join(folder, 'dist')
    create(game, resolve('packages/create-automata/template'), '0.0.1')
    if (withPhysics) {
      const file = join(game, 'src/game.ts')
      const source = readFileSync(file, 'utf8').replace(
        'modules: [module2D()]',
        'modules: [module2D(), physicsModule2D(await loadPhysics2D())]',
      )
      writeFileSync(file, "import {physicsModule2D,loadPhysics2D} from '@automataframework/physics/2d'\n" + source)
    }
    const modules = new Set<string>()
    await buildGame(game, out, undefined, [{ find: '@automataframework/physics/2d', replacement: entry }], modules)
    const scripts = readdirSync(out, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.js'))
      .map((file) => readFileSync(join(out, file)))
    return {
      ...inventory(modules),
      bytes: scripts.reduce((sum, file) => sum + file.length, 0),
      gzip: scripts.reduce((sum, file) => sum + gzipSync(file, { level: 9 }).length, 0),
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
console.log(JSON.stringify({ entry: await standalone(), plain: await starter(false), physics: await starter(true) }))
