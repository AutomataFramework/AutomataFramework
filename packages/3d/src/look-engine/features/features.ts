import type { RenderType } from '@automataframework/core'
import { pixelSchema } from '../../appearance/pixel.ts'
import type { LookSettings, PassSettings } from '../../appearance/types.ts'

/** Rendering features selected for a look and quality level. */
export type LookFeatures = {
  shading: 'retro' | 'physical' | 'painted'
  encode: 'display' | 'linear'
  sky: 'gradient' | 'scattering'
  fog: 'distance' | 'height' | 'froxel'
  clouds: 'off' | 'layer' | 'volume'
  sunShadow: 'off' | 'map' | 'cascades'
  localShadows: number
  contactShadows: 0 | 4 | 8 | 16
  water: boolean
  pixelGrid: number
  vertexSnap: number
  affineWarp: number
  palette: boolean
  ditherFades: boolean
  post: 'screen' | 'film'
  bloom: number
  antiAliasing: PassSettings['antiAliasing']
  ambientOcclusion: 'off' | 'half' | 'full'
  edges: boolean
}

/**
 * Resolves rendering features for the current frame.
 * @param look - Appearance settings.
 * @param passes - Active quality settings.
 * @param gpu - Optional device capabilities.
 */
export function lookFeatures(look: LookSettings, passes: PassSettings, gpu?: RenderType<'gpu'>): LookFeatures {
  const physical = look.lighting === 'physical'
  const film = passes.post === 'film'
  const entry = look.filters.find(({ name, on }) => on && name === 'pixel')
  const pixel = entry && pixelSchema.parse(entry.settings)
  return {
    shading: physical ? 'physical' : look.lighting === 'painted' ? 'painted' : 'retro',
    encode: film && passes.hdr ? 'linear' : 'display',
    sky: passes.sky,
    fog: passes.fogModel === 'height' && passes.volumetricFog === 'froxel' ? 'froxel' : passes.fogModel,
    clouds: gpu?.api === 'webgl2' && passes.clouds === 'volume' ? 'layer' : passes.clouds,
    sunShadow: passes.sunShadow,
    localShadows: passes.localShadows,
    contactShadows: film ? passes.contactShadows : 0,
    water: passes.refraction,
    pixelGrid: look.gridLines ?? 0,
    vertexSnap: look.vertexSnap ?? Number(pixel?.snap ?? false),
    affineWarp: look.affineWarp ?? pixel?.warp ?? 0,
    palette: look.textures === 'palette',
    ditherFades: look.ditherFades ?? false,
    post: passes.post,
    bloom: passes.bloom,
    antiAliasing: film || passes.antiAliasing === 'edges' ? passes.antiAliasing : 'off',
    ambientOcclusion: passes.ambientOcclusion,
    edges: look.edges,
  }
}
