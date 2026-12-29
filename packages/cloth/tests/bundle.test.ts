import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { rolldown } from 'rolldown'

async function bundle(enabled: boolean) {
  const root = join(import.meta.dir, '../../..')
  const game = await rolldown({
    input: join(root, 'packages/create-automata/template-3d/src/main.ts'),
    platform: 'browser',
    logLevel: 'silent',
    tsconfig: join(root, 'tsconfig.json'),
    external: [/\.svelte$/, /\.css\?inline$/, /@mori2003\/jsimgui/, /shell\/fonts\//],
    plugins: [
      {
        name: 'install cloth',
        transform(source, id) {
          if (enabled && id.replaceAll('\\', '/').endsWith('/template-3d/src/game.ts'))
            return "import cloth from '@automataframework/cloth'\n" + source.replace('modules: [', 'modules: [cloth,')
        },
      },
    ],
  })
  try {
    const { output } = await game.generate({ format: 'esm', minify: true })
    const chunks = output.filter((item) => item.type === 'chunk')
    const inputs = chunks.flatMap((chunk) =>
      Object.entries(chunk.modules)
        .filter(([, value]) => value.renderedLength > 0)
        .map(([path]) => path.replaceAll('\\', '/')),
    )
    return {
      size: chunks.reduce((total, chunk) => total + Buffer.byteLength(chunk.code), 0),
      core: inputs.filter((name) => name.endsWith('/three.core.js')).length,
      pixiv: inputs.filter((name) => name.includes('@pixiv/')).length,
      renderer: inputs.filter((name) => name.endsWith('/three.module.js')).length,
      diagnostics: chunks.some((chunk) => chunk.code.includes('THREE.WebGLRenderer:')),
    }
  } finally {
    await game.close()
  }
}
test('3D starter strips springbone and shares one Three core without WebGLRenderer', async () => {
  const without = await bundle(false),
    withCloth = await bundle(true)
  console.log({ without, withCloth, added: withCloth.size - without.size })
  expect(without.pixiv).toBe(0)
  expect(withCloth.pixiv).toBeGreaterThan(0)
  expect(withCloth.core).toBe(1)
  expect(withCloth.renderer).toBe(0)
  expect(withCloth.diagnostics).toBe(false)
}, 30000)
