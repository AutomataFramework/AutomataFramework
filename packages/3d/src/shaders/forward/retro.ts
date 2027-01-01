import { link } from './family.ts'
import { buildRetroMesh } from '../retro/figures/figure.ts'
import { buildRetroSplat } from '../retro/figures/splat.ts'
import { buildRetroSprite } from '../retro/figures/sprite.ts'
import { buildRetroScene, buildRetroDecal } from '../retro/scene/scene.ts'
import { buildRetroRain } from '../retro/scene/rain.ts'

link('RETRO', {
  mesh: buildRetroMesh,
  splat: buildRetroSplat,
  sprite: buildRetroSprite,
  scene: buildRetroScene,
  // Retro water uses the ordinary textured scene mesh.
  pond: buildRetroScene,
  decal: buildRetroDecal,
  rain: buildRetroRain,
})
export { mesh, splat, sprite, scene, decal, rain } from './family.ts'
