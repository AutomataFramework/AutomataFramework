import type { RenderType } from '@automataframework/core'
import { lookPresets } from '../../look/appearance-settings.ts'
import type { LookFeatures } from '../features/features.ts'
import type { GraphContext } from '../state/state.ts'

export function lookNodes(owner: RenderType<'owner'>, features: LookFeatures, context: GraphContext) {
  const { appearance, scene, orthographic, current, secondary } = context
  // The two stage sets fuse sky, fog and clouds into different passes. Keep their recorded order.
  const passes = {
    ...context.passes,
    sky: features.sky,
    clouds: features.clouds,
    volumetricFog: features.fog === 'froxel' ? ('froxel' as const) : ('off' as const),
    localShadows: features.localShadows,
    contactShadows: features.contactShadows,
    refraction: features.water,
    ambientOcclusion: features.ambientOcclusion,
    antiAliasing: features.antiAliasing,
    bloom: features.bloom,
  }
  if ('physicalStages' in context.stages)
    return context.stages.physicalStages(
      owner,
      passes,
      context.physical,
      scene,
      false,
      context.assets,
      orthographic,
      features.edges,
      current,
    )

  const { vertexSnap, affineWarp } = features
  const pixelGrid =
    !secondary && (vertexSnap || affineWarp) ? new Float32Array([0, 0, vertexSnap, affineWarp]) : undefined
  return context.stages.retroStages(
    owner,
    context.retro,
    scene,
    passes,
    orthographic,
    appearance.gridLines === undefined && !secondary ? lookPresets.vintage.gridLines : features.pixelGrid,
    current,
    pixelGrid,
  )
}
