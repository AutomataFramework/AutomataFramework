import { secondaryRows } from '../../draw/figure.ts'
import { splatRadius, translucent } from '../../figure-draw/splats/split.ts'
import { spriteBatch } from '../../sprites/batch.ts'
import { vintageSprite } from '../../shaders/vintage/figures/sprite.ts'
import { splatPixel } from '../../shaders/splat/constants.ts'
import { figureRows, figureOffset } from '../../shaders/shared/layout.ts'
import { atmosphereOffset } from '../../shaders/vintage/light/layout.ts'
import { origin3D } from '../../figure-draw/render/shared.ts'
import { type Batch, isFigureBatch } from '../../index.ts'
import type { DrawList } from '../../index.ts'
import type { VintageSettings } from '../settings/settings.ts'
import { vintageMesh as mesh3D } from '../../shaders/vintage/figures/figure.ts'
import { vintageSplat as splat3D } from '../../shaders/vintage/figures/splat.ts'
import { figureData3D } from './mesh.ts'
import type { Command3D } from '../scene/scene.ts'

const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
export function figures3D(settings: VintageSettings) {
  return (batch: Batch, frame: DrawList, width: number, height: number, opacity = 1, late = false): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const dither = settings.ditherFades && !late
    const data = figureData3D(batch, frame.projection, root, settings, dither ? 1 : opacity)
    data[atmosphereOffset.ditherFade] = dither ? 1 - opacity : 0
    const cards = spriteBatch.get(batch)
    if (cards) {
      data.set(cards.projection)
      return {
        batch,
        vertices: geometry.vertices,
        data,
        shader: vintageSprite,
        image: batch.picture,
        blend: cards.blend,
      }
    }
    if (!late && batch.joints && opacity === 1 && !splat) data[figureOffset.opacity] = 0
    const bakedRegions = !geometry.live && !!geometry.regions
    const radius = splat ? splatRadius(batch) : 1
    const near = batch.uniforms[figureRows.surface.w]!
    data.set([bakedRegions ? -radius : radius, splatPixel(width), splatPixel(height), near], figureOffset.splatSettings)
    const cloth = isFigureBatch(batch) && !secondaryRows.get(batch.joints) ? settings.cloth?.(batch) : undefined
    return {
      figure: !!batch.joints,
      rows: batch.joints ?? identity,
      shader: splat ? splat3D : mesh3D,
      batch,
      vertices: geometry.vertices,
      data,
      image: batch.picture ?? settings.modelTextures?.[data[figureOffset.owner]!] ?? geometry.texture,
      cloth,
      blend: !!translucent.get(batch)?.order || (!settings.ditherFades && opacity < 1),
    }
  }
}
