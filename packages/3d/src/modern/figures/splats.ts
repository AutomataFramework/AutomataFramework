import { splatRadius, translucent } from '../../figure-draw/splats/split.ts'
import { spriteBatch } from '../../sprites/batch.ts'
import { modernSprite } from '../../shaders/modern/figures/sprite.ts'
import { splatPixel } from '../../shaders/splat/constants.ts'
import { figureRows, figureOffset } from '../../shaders/shared/layout.ts'
import { splatOffset } from '../../shaders/modern/figures/layout.ts'
import { origin3D, splatLod3D } from '../../figure-draw/render/shared.ts'
import { type Batch, isFigureBatch, derived } from '../../index.ts'
import { srgbToLinear, length3D } from '@automataframework/core'
import type { DrawList, TextureSource } from '../../index.ts'
import type { ModernSettings } from '../materials/settings.ts'
import { modernMesh as mesh3D } from '../../shaders/modern/figures/figure.ts'
import { modernSplat as splat3D } from '../../shaders/modern/figures/splat.ts'
import { figureData3D } from './mesh.ts'
import type { Command3D } from '../pbr/vertices.ts'
const channels = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * srgbToLinear(i / 255)))
const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
export function figures3D(settings: ModernSettings, bindProbes = settings.bindProbes) {
  const textures = new WeakMap<TextureSource, TextureSource>()
  function albedo(source?: TextureSource) {
    if (!source) return
    if (!textures.has(source)) {
      const bytes = source.bytes.map((value, i) => (i % 4 === 3 ? value : channels[value]!))
      textures.set(source, derived(source, { ...source, bytes }))
    }
    return textures.get(source)
  }
  return (batch: Batch, frame: DrawList, width: number, height: number, opacity = 1): Command3D => {
    const { geometry } = batch
    const splat = (geometry.program ?? frame.solid.program).pass === 'splat'
    const root = origin3D(frame.projection, batch)
    const data = figureData3D(batch, frame.projection, root, settings, opacity, bindProbes)

    const cards = spriteBatch.get(batch)
    if (cards) {
      data.set(cards.projection)
      return {
        batch,
        vertices: geometry.vertices,
        data,
        shader: modernSprite,
        image: albedo(batch.picture),
        blend: cards.blend,
      }
    }
    if (splat && !batch.joints) {
      data[splatOffset.sky] = settings.splatSky ?? 0
      data[splatOffset.transmission] = 0.8 * data[splatOffset.sky]!
    }
    const matrix = frame.projection
    const depth = matrix[3]! * root.x + matrix[7]! * root.y + matrix[11]! * root.z + matrix[15]!
    const pixels = ((height * length3D({ x: matrix[1]!, y: matrix[5]!, z: matrix[9]! })) / Math.max(0.01, depth)) * 0.8
    const bakedRegions = !geometry.live && !!geometry.regions
    const { keepRatio, scale } = splat
      ? splatLod3D(pixels, geometry.vertices.length / 16, settings.splatLod, bakedRegions)
      : { keepRatio: 1, scale: 1 }
    const near = batch.uniforms[figureRows.surface.w]!
    const radius = splat ? scale * splatRadius(batch) : scale
    data.set([bakedRegions ? -radius : radius, splatPixel(width), splatPixel(height), near], figureOffset.splatSettings)
    if (splat) data[figureRows.surface.w] = keepRatio
    const cloth = isFigureBatch(batch) ? settings.cloth?.(batch) : undefined
    return {
      figure: !!batch.joints,
      rows: batch.joints ?? identity,
      shader: splat ? splat3D : mesh3D,
      batch,
      vertices: geometry.vertices,
      data,
      image: albedo(batch.picture ?? settings.modelTextures?.[data[figureOffset.owner]!] ?? geometry.texture),
      cloth,
      blend: !!translucent.get(batch)?.order || opacity < 1,
    }
  }
}
