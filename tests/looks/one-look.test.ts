import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { build } from '../../packages/shell/tests/lib/starter-server.ts'
import { singleLook } from '../../packages/shell/src/files/look.ts'
import { rendererFolders } from '../lib/renderer-folders.ts'

const shaders = { vintage: 'function sceneProgram(', modern: 'function studioLobe(' }

async function gameBundle(look: string, definition: string, probe = false) {
  // Resolve through the example game's installed package exports, including the built shaders.
  const input = resolve('packages/examples-3d/game.ts').replaceAll('\\', '/')
  const path = look === 'vintageLowPixel as low' ? '@game/look' : '@automataframework/3d/look'
  const entry =
    look === 'plain'
      ? "import { plainLook } from '@automataframework/3d'"
      : 'import { createLook as make, ' + look + " } from '" + path + "'"
  const game = await build({
    configFile: false,
    resolve: { alias: { '@game/look': '@automataframework/3d/look' } },
    logLevel: 'error',
    build: {
      write: false,
      minify: false,
      rolldownOptions: { input, tsconfig: false, preserveEntrySignatures: 'strict', output: { codeSplitting: !probe } },
    },
    plugins: [
      singleLook(),
      {
        name: 'single-look',
        resolveId: (id) => (id === input ? input : null),
        load(id) {
          if (id !== input) return
          if (probe)
            return `${entry}
            export { definitionOf } from '../3d/dist/look-definition/definition.js'
            export { selectLook3D } from '../3d/dist/stage/pipeline-select/select.js'
            export const look = ${definition}`
          return `import {module3D} from '@automataframework/3d'\n${entry}\nexport const renderer = module3D({ looks: [${definition}] })`
        },
      },
    ],
  })
  if (!('output' in game)) throw Error('Expected a single game build')
  return game.output.filter((item) => item.type === 'chunk')
}

for (const [preset, supported, stripped] of [
  ['vintage', ['retro', 'painted'], 'physical'],
  ['modern', ['physical'], 'retro'],
] as const) {
  test(
    preset + ' falls back when the game requests a stripped lighting',
    async () => {
      const [chunk] = await gameBundle(preset, 'make(' + preset + ')', true)
      const url = URL.createObjectURL(new Blob([chunk!.code], { type: 'text/javascript' }))
      const { look, definitionOf, selectLook3D } = await import(url).finally(() => URL.revokeObjectURL(url))
      const record = definitionOf(look)
      const state = await record.load({}, {}, null)
      const selection = selectLook3D([look], new Map([[look, state]]), preset)
      selection.setLook3D({ lighting: stripped })
      expect(record.lightings).toEqual(supported)
      expect(state.lighting).toBe(look.lighting)
      expect(selection.lowered()).toMatchObject([{ pass: 'lighting', from: stripped, to: look.lighting }])
    },
    30000,
  )
}

test('RST-45 single-look games never bundle the other renderer', async () => {
  await Promise.all(
    (
      [
        ['plain', 'plainLook()', 'plain'],
        ['modern', 'make(modern)', 'modern'],
        ['', 'make()', 'modern'],
        ['vintage', 'make(vintage)', 'vintage'],
        ['vintageLowPixel as low', 'make(low)', 'vintage'],
        ['vintageHighPixel', 'make(vintageHighPixel)', 'vintage'],
        ['vintage, modern', 'make(vintage), make(modern)', 'both'],
        ['vintage', 'make({ ...vintage, lighting: window.lighting })', 'both'],
      ] as const
    ).map(async ([imports, definition, look]) => {
      const chunks = await gameBundle(imports, definition)
      const files = chunks.flatMap((chunk) =>
        Object.entries(chunk.modules)
          .filter(([, module]) => module.renderedLength > 0)
          .map(([path]) => path.replaceAll('\\', '/')),
      )
      const code = chunks.map((chunk) => chunk.code).join('\n')
      expect(files.some((file) => file.includes('/3d/dist/'))).toBe(true)
      for (const folder of rendererFolders.shared)
        expect(
          files.some((file) => file.includes('/3d/dist/' + folder + '/')),
          look + ' includes ' + folder,
        ).toBe(look !== 'plain')
      for (const name of ['modern', 'vintage'] as const) {
        const folders = [...rendererFolders[name], name === 'vintage' ? 'shaders/retro' : 'shaders/physical']
        const shader = shaders[name]
        const modules = files.filter((file) => folders.some((folder) => file.includes('/3d/dist/' + folder + '/')))
        expect(modules.length > 0, look + ' includes ' + name).toBe(look === name || look === 'both')
        expect(code.includes(shader), look + ' includes ' + shader).toBe(look === name || look === 'both')
      }
      for (const chunk of chunks)
        for (const [path, module] of Object.entries(chunk.modules)) {
          if (/\/(?:core|3d)\/dist\/(?:editor\/|module\/(?:editor|overlay)\.js)/.test(path.replaceAll('\\', '/')))
            expect(module.renderedLength, path).toBe(0)
        }
      expect(code).not.toContain('editor-overlay')
      if (look === 'plain') expect(files.filter((file) => file.includes('grade-shaders'))).toEqual([])
    }),
  )
}, 60000)
