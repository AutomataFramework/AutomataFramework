import { link } from './family.ts'
import { buildPhysicalMesh } from '../physical/figures/figure.ts'
import { buildPhysicalSplat } from '../physical/figures/splat.ts'
import { buildPhysicalSprite } from '../physical/figures/sprite.ts'
import { buildPhysicalScene, buildPhysicalPond } from '../physical/forward/scene.ts'

link('PHYSICAL', {
  mesh: buildPhysicalMesh,
  splat: buildPhysicalSplat,
  sprite: buildPhysicalSprite,
  scene: buildPhysicalScene,
  pond: buildPhysicalPond,
})
export { mesh, splat, sprite, scene, pond } from './family.ts'
