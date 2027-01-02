import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { globSync, readFileSync } from 'node:fs'

const paths = JSON.parse(readFileSync('tsconfig.json', 'utf8')).compilerOptions.paths
const prefixes = Object.keys(paths)
  .filter((alias) => alias.endsWith('*'))
  .map((alias) => alias.slice(0, -1))
  .toSorted((first, second) => second.length - first.length)

function sourcePath(id) {
  if (paths[id]) return paths[id][0]
  const prefix = prefixes.find((candidate) => id.startsWith(candidate))
  if (!prefix) throw Error('Missing source mapping for ' + id)
  return paths[prefix + '*'][0].replace('*', id.slice(prefix.length))
}

const forbidden =
  /\/(?:pixi\.js|@pixi|three|gpu(?:-webgpu|-webgl2)?|webgpu|webgl2|surfaces)(?:[/.]|$)|\/core\/(?:src|dist)\/render[/.]|\/3d\/(?:src|dist)\/(?:shaders\/|stage\/(?:open|stage|pipeline)|(?:look-engine|physical|retro|film|pixel-grid|sky|water)\/(?:.*\/)?(?:pipeline|look|gl|gpu))\.[jt]s/i
registerHooks({
  resolve(id, context, next) {
    if (!id.startsWith('@automataframework/')) return next(id, context)
    return next(pathToFileURL(sourcePath(id)).href, context)
  },
  load(url, context, next) {
    if (forbidden.test(url)) throw Error('Game imported graphics code from ' + url)
    if (/\/packages\/[^/]+\/dist\//i.test(url)) throw Error('Game imported build output from ' + url)
    return next(url, context)
  },
})
const lookImports = registerHooks({
  load(url, context, next) {
    if (
      /\/3d\/(?:src|dist)\/(?:shaders|look-engine\/(?:state|graph|retro|physical)|retro|physical|painted|film|render-graph\/stages)\//.test(
        url,
      )
    )
      throw Error('Look imported rendering code from ' + url)
    return next(url, context)
  },
})
const { pixelFilter, createLook, vintage, modern, extendLook } = await import('@automataframework/3d/look')
lookImports.deregister()

const games = [
  'packages/cloth/index.ts',
  'tests/fixtures/external-extension/index.ts',
  'packages/create-automata/template/src/game.ts',
  'packages/create-automata/template-3d/src/game.ts',
  'packages/sample-3d/src/game.ts',
  ...globSync('packages/examples-3d/*/src/{game,room,play,course}.ts'),
]
await Promise.all(games.map((file) => import(pathToFileURL(resolve(file)).href)))
const { lightModule2D } = await import('@automataframework/2d/light')
lightModule2D()
const { module3D, plainLook, extendLook: derive } = await import('@automataframework/3d')
module3D({
  looks: [
    derive(plainLook(), { name: 'simple' }),
    extendLook(createLook(vintage), {
      name: 'sample',
      figure() {
        throw Error('Figure shaders should only load when opening a render owner.')
      },
    }),
    createLook(modern),
  ],
  filters: [pixelFilter()],
})
