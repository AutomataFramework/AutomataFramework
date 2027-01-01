import { depthLayers, staticCasters } from '../building.ts'
import type { Scene } from 'three/webgpu'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import type { RenderNode, ScenePass } from '../types.ts'
import { attachment } from '../../geometry/attachment.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { resolution } from './matrices.ts'

export function shadowSettings(passes: PassSettings, parallel: boolean): PassSettings {
  const sunShadow = passes.shadowCascades ? passes.sunShadow : 'off'
  const shadowCascades = sunShadow === 'off' ? 0 : sunShadow === 'map' || parallel ? 1 : passes.shadowCascades
  return {
    ...passes,
    sunShadow,
    shadowCascades,
    ...(sunShadow !== 'cascades' && {
      shadowSize: resolution,
      shadowTaps: passes.softShadows ? passes.shadowTaps : (9 as const),
      shadowReach: 8,
    }),
  }
}

const unshadowed = attachment<ShaderSource, ShaderSource>()
export function shadowSource(source: ShaderSource, flags: readonly string[]) {
  if (!flags.includes('NO_SHADOWS')) return source
  const cached = unshadowed.get(source)
  if (cached) return cached
  const variant = {
    ...source,
    name: source.name + ' unshadowed',
    get inputs() {
      return source.inputs.filter(({ name }) => name !== 'shadow' && name !== 'shadows')
    },
  }
  unshadowed.set(source, variant)
  return variant
}

export function shadowFlags(settings: PassSettings, views: number, retro = false) {
  if (!views) return ['NO_SHADOWS']
  const { sunShadow, shadowCascades } = settings
  if (retro && sunShadow === 'map' && views === 1 && !settings.softShadows) return []
  const flags = retro ? ['SHADOW_ATLAS'] : []
  if (settings.softShadows && shadowCascades) flags.push('SOFT_SUN')
  if (sunShadow === 'map') flags.push('SUN_MAP')
  else if (!shadowCascades) flags.push('SUN_OFF')
  return flags
}

/** Keep full resolution when the stack of cascades and local-light tiles exceeds one column. */
export function shadowAtlas(width: number, layers: number, limit: number) {
  const rows = Math.max(1, Math.floor(limit / width))
  const columns = Math.max(1, Math.ceil(layers / rows))
  return { columns, size: { width: width * columns, height: width * Math.max(1, Math.ceil(layers / columns)) } }
}
type Tile = { scene: Scene; update?(): void; destroy?(): void }
export function shadowNodes(
  owner: RenderOwner,
  nodes: RenderNode[],
  settings: PassSettings,
  local: number,
  target: string,
  build: (matrix: number) => Tile,
  scale = 1,
  cache?: (scene: Scene, layer: number, width: number) => void,
) {
  const { targets } = owner
  const { shadowCascades } = settings
  const width = settings.shadowSize * scale
  const layers = shadowCascades + Math.ceil(local / 4)
  if (!layers) return
  const { columns, size } = shadowAtlas(width, layers, owner.gpu.limits.maxTextureSize)
  targets.add(target, { format: 'depth24plus', size })
  for (let layer = 0; layer < layers; layer++) {
    const cascade = layer < shadowCascades
    const name = cascade
      ? settings.sunShadow === 'map'
        ? 'shadow'
        : 'shadow-cascade-' + (layer + 1)
      : 'shadow-local-' + (layer - shadowCascades + 1)
    const previous = nodes.at(-1)
    const first = (layer - shadowCascades) * 4
    const views = cascade ? 1 : 6 * Math.min(4, local - first)
    const tile = cascade ? width : width / 8
    const tiles: Tile[] = []
    const passes = Array.from({ length: views }, (_, index): ScenePass => {
      const matrix = cascade ? layer : shadowCascades + first * 6 + index
      const tileScene = build(matrix)
      if (cascade && settings.staticSunShadow) cache?.(tileScene.scene, layer, width)
      tiles.push(tileScene)
      return {
        name,
        draws: 'shadow-casters',
        scene: tileScene.scene,
        colour: null,
        depth: target,
        viewport: [
          (layer % columns) * width + (index % 6) * tile,
          Math.floor(layer / columns) * width + Math.floor(index / 6) * tile,
          tile,
          tile,
        ],
        ...(layer === 0 && index === 0 && { clear: [0, 0, 0, 0] }),
      }
    })
    const cacheLayer = depthLayers.get(tiles[0]!.scene)
    nodes.push({
      name,
      reads: [],
      writes: [target],
      update: () => {
        for (const surface of tiles) surface.update?.()
      },
      destroy() {
        cacheLayer?.destroy()
        for (const surface of tiles) surface.destroy?.()
      },
      after: previous ? [previous.name] : [],
      build: (context) => passes.map((pass) => context.scene(pass)).at(-1)!,
    })
    if (cacheLayer) staticCasters.set(nodes.at(-1)!, () => cacheLayer.staticCasters)
  }
}
