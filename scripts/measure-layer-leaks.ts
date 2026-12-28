// Run after pnpm build. The bake times in docs/superpowers/audits/a-17d.md are milliseconds.
// buildPair() in scripts/figure-example.ts produces packages/examples-3d/figure/public/built/.
// Example: node scripts/measure-layer-leaks.ts packages/examples-3d/figure/public/built/keeper.glb 14515
import { readFileSync } from 'node:fs'
import { reportPicture } from '../packages/3d/src/check-poses/limits.ts'
import { findLayerLeaks } from '../packages/3d/src/layer-leaks/find.ts'

const [, , file, time] = process.argv
const bake = Number(time)
if (!file?.endsWith('.glb') || !(bake > 0 && Number.isFinite(bake)))
  throw Error('Pass a mesh GLB and its A-01 bake time in milliseconds.')

const mesh = readFileSync(file)
const splats = readFileSync(file.slice(0, -4) + '.splat.glb')
const picture = reportPicture(bake, (width) => {
  const start = performance.now()
  const leaks = findLayerLeaks(mesh, splats, { width, height: 2 * width })
  const milliseconds = performance.now() - start
  console.log(width, 2 * width, milliseconds, leaks.length)
  return milliseconds
})
console.log(picture)
