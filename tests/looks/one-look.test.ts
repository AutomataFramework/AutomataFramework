import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { rolldown } from 'rolldown'
import { rendererFolders } from '../lib/renderer-folders.ts'

const shaders = { vintage: 'function sceneProgram(', modern: 'function studioLobe(' }

async function gameBundle(look: string) {
  // Resolve through the example game's installed package exports, including the built shaders.
  const input = resolve('packages/examples-3d/game.ts')
  const entry = '@automataframework/3d' + (look === 'plain' ? '' : '/' + look)
  const game = await rolldown({
    input,
    platform: 'browser',
    tsconfig: false,
    plugins: [
      {
        name: 'single-look',
        resolveId: (id) => (id === input ? input : null),
        load: (id) =>
          id === input
            ? `import {module3D} from '@automataframework/3d'\nimport { ${look}Look } from '${entry}'\nexport const renderer = module3D({ looks: [${look}Look()] })`
            : null,
      },
    ],
  })
  try {
    const { output } = await game.generate({ format: 'esm' })
    return output.filter((item) => item.type === 'chunk')
  } finally {
    await game.close()
  }
}

test('RST-45 single-look games never bundle the other renderer', async () => {
  await Promise.all(
    ['plain', 'modern', 'vintage'].map(async (look) => {
      const chunks = await gameBundle(look)
      const files = chunks.flatMap((chunk) => chunk.moduleIds.map((path) => path.replaceAll('\\', '/')))
      const code = chunks.map((chunk) => chunk.code).join('\n')
      expect(files.some((file) => file.includes('/3d/dist/'))).toBe(true)
      for (const name of ['modern', 'vintage'] as const) {
        const folders = rendererFolders[name]
        const shader = shaders[name]
        const modules = files.filter(
          (file) =>
            folders.some((folder) => file.includes('/3d/dist/' + folder + '/')) ||
            file.endsWith('/3d/dist/' + name + '.js'),
        )
        expect(modules.length > 0, look + ' includes ' + name).toBe(look === name)
        expect(code.includes(shader), look + ' includes ' + shader).toBe(look === name)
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
})
