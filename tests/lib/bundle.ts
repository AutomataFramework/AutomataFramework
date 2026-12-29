// Bundles a browser entry in Node, for the browser tests. CI's browser job runs in Playwright's own image, which has
// Node but no bun, so this uses rolldown (vite's own bundler) rather than `bun build`.
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { type Plugin, rolldown } from 'rolldown'

const packages = fileURLToPath(new URL('../../packages/', import.meta.url))

// `@automataframework/<name>` (and `core/browser`) reach each package's own source, as the root tsconfig's paths do.
const ownSource: Plugin = {
  name: 'own-source',
  // Inline the stock assets in single-script fixtures. Vite resolves these URLs in games.
  transform(code, id) {
    if (!id.replaceAll('\\', '/').endsWith('/3d/src/look/stock.ts')) return
    const folder = packages + '3d/presets/textures/'
    const pictures = Object.fromEntries(
      readdirSync(folder)
        .filter((name) => name.endsWith('.png'))
        .map((name) => [name, 'data:image/png;base64,' + readFileSync(folder + name, 'base64')]),
    )
    return code.replace(
      /new URL\(`.*?presets\/textures\/.*?import\.meta\.url\)/,
      'new URL((' + JSON.stringify(pictures) + ')[path])',
    )
  },
  resolveId(id) {
    if (id === '@automataframework/art/pixels') return `${packages}art/src/pixel-cleanup/index.ts`
    if (id === '@automataframework/2d/light') return `${packages}2d/src/light/index.ts`
    const extension = /^@automataframework\/extensions\/(.+)$/.exec(id)
    if (extension) return `${packages}extensions/src/entries/${extension[1]}.ts`
    const own =
      /^@automataframework\/([^/]+)(?:\/(browser|render|bake|pictures|shaders|scene|vintage|modern|kit|draw|kinds))?$/.exec(
        id,
      )
    return own ? `${packages}${own[1]}/src/${own[2] ?? 'index'}.ts` : null
  },
}

/** `entry` and everything it imports, as one ES module. With `outDir`, also written there as `main.js`. */
export async function bundle(entry: string, outDir?: string, plugins: Plugin[] = []): Promise<string> {
  const build = await rolldown({
    input: entry,
    platform: 'browser',
    plugins: [ownSource, ...plugins],
    logLevel: 'silent',
  })
  const options = { format: 'esm', codeSplitting: false, entryFileNames: 'main.js' } as const
  const { output } =
    outDir === undefined ? await build.generate(options) : await build.write({ ...options, dir: outDir })
  await build.close()
  return output[0].code
}
