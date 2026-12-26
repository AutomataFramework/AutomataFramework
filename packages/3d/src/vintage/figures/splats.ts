import { spriteBatch } from '../../sprites/batch.ts'
import { vintageSprite } from '../../shaders/vintage/figures/sprite.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import { atmosphereOffset } from '../../shaders/vintage/light/layout.ts'
import { origin3D, splatLod3D } from '../../figure-draw/render/shared.ts'
import { type Batch3D, isFigureBatch3D } from '../../index.ts'
import { length3D } from '@automataframework/core'
import type { DrawList3D } from '../../index.ts'
import type { VintageSettings3D } from '../settings/settings.ts'
import { vintageMesh as mesh3D } from '../../shaders/vintage/figures/figure.ts'
import { vintageSplat as splat3D } from '../../shaders/vintage/figures/splat.ts'
import { figureData3D } from './mesh.ts'
import type { Command3D } from '../scene/scene.ts'

const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
export function figures3D(settings: VintageSettings3D) {
  return (batch: Batch3D, frame: DrawList3D, width: number, height: number, opacity = 1): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const data = figureData3D(batch, frame.projection, root, settings, settings.ditherFades ? 1 : opacity)
    data[atmosphereOffset.ditherFade] = settings.ditherFades ? 1 - opacity : 0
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
    if (batch.joints && opacity === 1 && !splat) data[figureOffset.opacity] = 0
    const matrix = frame.projection
    const depth = matrix[3]! * root.x + matrix[7]! * root.y + matrix[11]! * root.z + matrix[15]!
    const pixels = ((height * length3D({ x: matrix[1]!, y: matrix[5]!, z: matrix[9]! })) / Math.max(0.01, depth)) * 0.8
    const bakedRegions = !geometry.live && !!geometry.regions
    const { keepRatio, scale } = splat
      ? splatLod3D(pixels, geometry.vertices.length / 16, settings.splatLod, bakedRegions)
      : { keepRatio: 1, scale: 1 }
    data.set([bakedRegions ? -scale : scale, 1.5 / width, 1.5 / height, keepRatio], figureOffset.splatSettings)
    const cloth = isFigureBatch3D(batch) ? settings.cloth?.(batch) : undefined
    return {
      figure: !!batch.joints,
      rows: batch.joints ?? identity,
      shader: splat ? splat3D : mesh3D,
      batch,
      vertices: geometry.vertices,
      data,
      image: batch.picture ?? settings.modelTextures?.[data[figureOffset.owner]!] ?? geometry.texture,
      cloth,
      blend: !settings.ditherFades && opacity < 1,
    }
  }
}
