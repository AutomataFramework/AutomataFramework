import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { globSync, readFileSync } from 'node:fs'
const forbidden =
  /\/(?:pixi\.js|@pixi|gpu(?:-webgpu|-webgl2)?|webgpu|webgl2|surfaces)(?:[/.]|$)|\/3d\/dist\/(?:stage\/(?:open|stage|pipeline)|(?:modern|vintage)\/.*\/(?:pipeline|look|gl|gpu))\.js/i
registerHooks({
  resolve(id, context, next) {
    if (!id.startsWith('@automataframework/')) return next(id, context)
    const [, name, ...subpath] = id.split('/')
    const root = resolve('packages', name)
    const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
    const entry = manifest.exports[['.', ...subpath].join('/')]
    return next(pathToFileURL(resolve(root, entry.import)).href, context)
  },
  load(url, context, next) {
    if (forbidden.test(url)) throw Error('Game imported graphics code from ' + url)
    return next(url, context)
  },
})
const games = [
  'packages/create-automata/template-3d/src/game.ts',
  'packages/sample-3d/src/game.ts',
  ...globSync('packages/examples-3d/*/src/{game,room,play,course}.ts'),
]
await Promise.all(games.map((file) => import(pathToFileURL(resolve(file)).href)))
const { module3D, plainLook3D } = await import('@automataframework/3d')
module3D({ looks: [plainLook3D()] })
