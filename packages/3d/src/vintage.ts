import { fitLater } from './appearance/later/passes.ts'
import { openPixelFilter } from './pixel-grid/filter.ts'
export { pixelFilter, pixelSettings } from './pixel-grid/filter.ts'
export { vintageLowPixel, vintageHighPixel } from './pixel-grid/presets.ts'
import { lookPresets } from './look/appearance-settings.ts'
import type { Vector3D } from '@automataframework/core'
import type { SplatLod3D } from './figure-draw/render/shared.ts'
import type { Atmosphere, BuiltScene } from './scene.ts'
import type { ContactPool, LightField, TextureSource } from './index.ts'
import { retroDefaults, type PointLight, type Sun } from './look-engine/grid/settings.ts'
export { nativeGrid, type ContactPool, type Sun, type PointLight } from './look-engine/grid/settings.ts'
export { surfaceMaterials as vintageMaterials, surfaceMaterial as vintageMaterial } from './materials/stock.ts'
import { defineLook3D, type LookDefinition } from './look-definition/definition.ts'
import type { adapter3D } from './look-engine/grid/adapter.ts'
/** Configures the vintage renderer's lights and display. */
export type VintageSettings = {
  doors?: () => readonly { min3D: Vector3D; max3D: Vector3D }[]
  sectors?: readonly {
    use: 'interior' | 'roofed' | 'outside'
    loop2D: readonly (readonly [number, number])[]
    ceiling: number
  }[]
  grade?: import('@automataframework/core').GradeSettings
  textureFilter?: 'nearest' | 'bilinear'
  /** Replace alpha blending of camera fades with ordered coverage in colour, depth and owner. */
  ditherFades?: boolean
  opacity?: (owner: number) => number
  modelTextures?: Readonly<Record<number, TextureSource>>
  pointLights?: readonly PointLight[]
  contactPools?: readonly ContactPool[]
  shadows?: boolean
  sun?: Sun | undefined
  time?: () => number
  lessMotion?: boolean
  gridLines?: number
  lightKey?: string | { from: string; to: string; mix: number }
  atmosphere: Atmosphere
  edges: boolean
  bloom: boolean
  splatLod: SplatLod3D
  lightField?: LightField | undefined
  textures?: Readonly<Record<string, TextureSource>>
}
/** Provides the initial vintage rendering settings. */
export const vintageDefaults: VintageSettings = retroDefaults

type Options = NonNullable<Parameters<typeof adapter3D>[0]>
/** Exposes controls for vintage rendering. */
export type VintageControls = { update(changes: Options): void }
/** Create the vintage 3D look with its own materials and lighting.
 * @param options - Rendering settings, optional built scene and callback for live controls.
 * @example `vintageLook()`
 */
export function vintageLook(
  options: Options & { scene?: BuiltScene; ready?(controls: VintageControls): void } = {},
): LookDefinition {
  const { scene, ready, ...settings } = options
  return defineLook3D(
    'vintage',
    lookPresets.vintage,
    scene,
    async (_, built) => {
      const { adapter3D } = await import('./look-engine/grid/adapter.ts')
      const { retroStages, sources } = await import('./look-engine/retro/nodes.ts')
      const { stockSceneFiles } = await import('./look/stock.ts')
      const { stockPalette } = await import('./look/palette.ts')
      const filters = [await openPixelFilter()]
      let palette: ReturnType<typeof stockPalette>
      let sceneFiles = built
      const state = adapter3D(settings)
      ready?.({ update: state.update })
      return {
        ...state,
        sources,
        filters,
        async prepare(current, read, manifest) {
          if (manifest) {
            palette ??= stockPalette(manifest)
            if (palette) filters[1] = await palette
          }
          sceneFiles = await stockSceneFiles(current, read, settings.textures)
        },
        nodes: (owner, look, passes, orthographic) =>
          retroStages(
            owner,
            state.settings,
            sceneFiles,
            passes,
            orthographic,
            look.gridLines ?? lookPresets.vintage.gridLines,
            state.current,
            look.filters,
          ),
        secondaryNodes(owner, current, orthographic, active) {
          const frame = current()
          const view = active ? state.settings : state.forView(frame)
          return retroStages(owner, view, sceneFiles, frame.passes, orthographic, frame.look.gridLines, current)
        },
        environment: (lightField) => state.update({ lightField }),
      }
    },
    fitLater,
  )
}
