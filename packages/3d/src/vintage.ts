import { openPixelFilter } from './pixel-grid/filter.ts'
export { pixelFilter, pixelSettings } from './pixel-grid/filter.ts'
export { vintageLowPixel, vintageHighPixel } from './pixel-grid/presets.ts'
import type { Vector3D } from '@automataframework/core'
import type { SplatLod3D } from './figure-draw/render/shared.ts'
import type { Atmosphere, BuiltScene } from './scene.ts'
import type { ContactPool, LightField, TextureSource } from './index.ts'
import { retroDefaults, type PointLight, type Sun } from './look-engine/grid/settings.ts'
export { nativeGrid, type ContactPool, type Sun, type PointLight } from './look-engine/grid/settings.ts'
export { surfaceMaterials as vintageMaterials, surfaceMaterial as vintageMaterial } from './materials/stock.ts'
import { definePreset, type LookDefinition } from './look-definition/definition.ts'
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
  const { scene, ready, ...retro } = options
  return definePreset('vintage', scene, async (_, built, owner) => {
    const { lookState } = await import('./look-engine/state/state.ts')
    const { lookNodes: build } = await import('./look-engine/graph/graph.ts')
    const stages = await import('./look-engine/retro/nodes.ts')
    const state = lookState({ owner, built, stages, build, retro, filter: await openPixelFilter() })
    ready?.({ update: (changes) => void state.update({ retro: changes }) })
    return state
  })
}
