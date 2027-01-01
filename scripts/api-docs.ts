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
      entry === '@automataframework/3d' && title === 'Material'
        ? '\nOn a built surface, set `maps.height` to an image asset ID and `parallax` to `{ scale: 0.04, steps: 16 }`. White is the surface and black is the deepest point. Scale must be positive and at most one metre. Choose 1 to 64 whole steps. A `maps.detail` image multiplies the colour around neutral grey and fades with distance. Its `detailSize` is the width of one repeat in metres, defaulting to one. Physical, retro and painted lighting use the mesh UVs and plain tiling unless you choose `projection: "triplanar"` or `tiling: "broken"`.\n'
        : entry === '@automataframework/3d' && title === 'PassSettings'
          ? '\nSet `grassBlades` to enable sector foliage. All presets default to 0. Low, Medium, High and Ultra allow 2,000, 10,000, 40,000 and 200,000 instances across the scene. On a sector, set `components.foliage3D` to `{ model: "grass", density: 40, seed: 7, sway: 0.5 }`. The built-in blade is used when no mesh asset named `grass` is listed. Other names select a model mesh. The model origin sits on the floor. Density ranges from 0 to 64 per square metre. Sway ranges from 0 to 1 and defaults to 0.5. Wind follows `atmosphere3D.wind`. Less motion keeps plants still. Foliage has no collision geometry.\n\nReflections default to `off`. Medium accepts `probes`. High and Ultra also accept `screen` and `planar`. Choose one mode. Screen reflections trace at half resolution on surfaces smoother than 0.6 roughness. Misses retain the filtered environment or sky. WebGL2 uses smaller depth passes and lowers screen reflections to off without float targets. Probes and planar currently keep environment lighting and report an omitted pass.\n\nEach mesh draws its base material first. Set `materialPasses` above zero to follow `nextPass` links in order. Low allows one extra draw, Medium two, and High and Ultra three. All presets default to zero. Each link shares the same 16 instance numbers. For an outline, link to an unlit material with `faces: "back"` and `grow: 0.03`. Growth moves vertices along their world normals by up to 0.25 metres. Shadows and picking use the original mesh. To show a silhouette behind a wall, set `depth` to `{ test: "farther", write: false }`.\n\nCopy both files of a material recipe from `presets/materials` into your game and list them as `material3D` content. Use `outline-hull` for a visible outline, `outline-through-wall` for a stencil-masked silhouette or `x-ray` for a flat hidden surface. For `hit-flash`, pass `instanceUniforms: { 0: 1 }` to `drawFigure`. For `rim-highlight`, use slot 1. A mesh `overlay` takes its colour from the material and accepts `blend: "add"`, `fresnel: true` and a `strengthSlot` from 0 through 15. An unset instance value gives zero strength. Omitting the slot gives full strength.\n\nAll presets use `bilinear` lightmap filtering. Set `lightmapFilter` to `bicubic` at Medium or above to smooth magnified RGBM lightmaps on WebGPU and WebGL2 without rebaking. Physical lighting samples region maps directly. Retro and painted lighting keep their vertex lighting by default. Pass `bakedMeshes` to compare both filters on a surface without painted vertex light.\n\nSet `detailLevels: true` to select prepared meshes within one pixel of projected error. All tiers default to off. Import static models with `asset prepare --levels 1` through `--levels 3` or set `import.levels` in the asset settings. Changes blend over eight frames.\n\nSet `gpuCulling: true` at Medium or higher to test rigid mesh instances against the frustum and issue indirect draws. All presets leave it off. A stable perspective view can reject fully hidden instances using the previous depth pyramid. The first frame, camera cuts, resized views, orthographic cameras and secondary views keep all candidates. Without compute or indirect instance support, the renderer uses CPU frustum and sector culling with direct draws.\n\nClouds default to `off`. Medium permits `layer`. High and Ultra also permit `volume`, which falls back to `layer` on WebGL2. Set `atmosphere3D.clouds` to control cover, base and thickness in metres, density and shadow strength. Retro, painted and physical lighting draw clouds and their shadows with either post pass. All presets use a gradient sky. Medium and higher tiers can set `sky` to `scattering`. Choose `distance` or `height` for `fogModel`. With height fog, `volumetricFog: "froxel"` uses the sun and local lights on WebGPU. WebGL2 uses analytic height fog. Set `fogVolumes` to enable local `fogVolume3D` components. The tier limits are 2, 4, 8 and 16. Analytic fog keeps at most four. The trace lists omitted IDs farthest first. Boxes use half extents, spheres use radius x and cones extend from the tip along local -Y to radius x at height y. Use uniform scale on spheres and cones. A zero-density replacement clears the fog inside its boundary.\n\nAll tiers default to `globalLight: "baked"`. Set `globalLight` to `probes` on High or Ultra to sample a baked light field at each pixel. Sky visibility and surface normals limit light leaking through walls. Ultra also supports `screen` for colour reflected from visible surfaces. Screen lighting requires WebGPU with `rg11b10ufloat-renderable`. Other devices fall back to `probes`.\n\nFrom Medium quality, enable `specularAntiAliasing` to widen highlights on bumpy surfaces. All presets leave it off. With it enabled, `specularOcclusion` also uses baked sky visibility and bent normals for environment reflections on WebGPU and WebGL2. Painted lighting applies the filter to glass and wet surfaces.\n'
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
