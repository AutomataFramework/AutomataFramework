import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { publicApi } from './characterization/inventory.ts'

const pages = new Map<string, string>()
for (const [entry, signatures] of Object.entries(publicApi('declarations'))) {
  const name = entry.replace('@automataframework/', '').split('/')[0]!
  const header =
    pages.get(name) ??
    '# ' + name + '\n\nGenerated from the public declarations by `node scripts/api-docs.ts` after `pnpm build`.\n'
  const rows = signatures.map((signature) => {
    const split = signature.indexOf(': ')
    if (split < 0) return '\nExports `' + signature + '`.\n'
    const title = signature.slice(0, split)
    const declaration = signature.slice(split + 2).trim()
    const note =
      entry === '@automataframework/3d' && title === 'PassSettings'
        ? '\nClouds default to `off`. Medium permits `layer`. High and Ultra also permit `volume`, which falls back to `layer` on WebGL2. Set `atmosphere3D.clouds` to control cover, base and thickness in metres, density and shadow strength. Retro, painted and physical lighting draw clouds and their shadows with either post pass. All presets use a gradient sky. Medium and higher tiers can set `sky` to `scattering`. Choose `distance` or `height` for `fogModel`. With height fog, `volumetricFog: "froxel"` uses the sun and local lights on WebGPU. WebGL2 uses analytic height fog.\n\nFrom Medium quality, enable `specularAntiAliasing` to widen highlights on bumpy surfaces. All presets leave it off. With it enabled, `specularOcclusion` also uses baked sky visibility and bent normals for environment reflections on WebGPU and WebGL2. Painted lighting applies the filter to glass and wet surfaces.\n'
        : ''
    return '\n### `' + title + '`\n\n```typescript\n' + declaration + '\n```\n' + note
  })
  pages.set(name, header + '\n## `' + entry + '`\n' + rows.join(''))
}
const folder = 'docs/api'
if (process.argv.includes('--check')) {
  const extra = readdirSync(folder).filter((file) => !pages.has(file.replace(/\.md$/, '')))
  if (extra.length) throw Error('Unexpected API pages: ' + extra.join(', '))
  for (const [name, page] of pages) {
    if (readFileSync(folder + '/' + name + '.md', 'utf8').replaceAll('\r\n', '\n') !== page)
      throw Error('Rebuild and run node scripts/api-docs.ts for ' + name)
  }
} else {
  mkdirSync(folder, { recursive: true })
  for (const [name, page] of pages) writeFileSync(folder + '/' + name + '.md', page)
}
