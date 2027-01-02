import { sectorMeshes } from '../../built-scene/height.ts'
import { visibilityNodes } from '../../visibility/indirect/draw.ts'
import { retroLightmaps } from '../baked-light/filter.ts'
import { waterStage } from '../../render-graph/stages/water.ts'
import { shadowSettings } from '../../render-graph/shadows/atlas.ts'
import type { receivers } from '../../render-graph/shadows/receivers.ts'
import { linearForward, needsDestination } from '../../render-graph/passes/forward.ts'
import { screenPost } from '../../render-graph/passes/post.ts'
import { filmFromLook } from '../surface/grade.ts'
import { cameraFrame3D, type FrameEffects3D } from '../surface/frame.ts'
import { filmMeter, postStages } from '../../render-graph/stages/post.ts'
import { filmLength, filmOffset } from '../../shaders/shared/layout.ts'
import type { FrameView3D, RenderNode } from '../../render-graph/types.ts'
import type { Scene } from 'three/webgpu'
import type { PassSettings } from '../../appearance/types.ts'
import type { RenderType } from '@automataframework/core'
import { lookPresets } from '../../look/appearance-settings.ts'
import { geometryGrid } from '../features/grid.ts'
import type { LookFeatures } from '../features/features.ts'
import type { View } from '../../render-graph/stages/lighting/lighting.ts'
import type { GraphContext } from '../state/state.ts'

export function lookNodes(owner: RenderType<'owner'>, features: LookFeatures, context: GraphContext) {
  let nodes = stages(owner, features, context)
  if (context.passes.gpuCulling && !context.secondary && !context.orthographic) nodes = visibilityNodes(owner, nodes)
  if (context.scene && !context.secondary) sectorMeshes.set(nodes, context.scene.meshes)
  return nodes
}
function stages(owner: RenderType<'owner'>, features: LookFeatures, context: GraphContext) {
  const { appearance, scene, orthographic, current, secondary } = context
  const passes = {
    ...context.passes,
    post: features.post,
    hdr: features.encode === 'linear',
    sky: features.sky,
    clouds: features.clouds,
    volumetricFog: features.fog === 'froxel' ? ('froxel' as const) : ('off' as const),
    sunShadow: features.sunShadow,
    localShadows: features.localShadows,
    contactShadows: features.contactShadows,
    refraction: features.water,
    ambientOcclusion: features.ambientOcclusion,
    antiAliasing: features.antiAliasing,
    bloom: features.post === 'film' && !context.passes.hdr ? 0 : features.bloom,
    exposure: features.post === 'film' && !context.passes.hdr ? ('areas' as const) : context.passes.exposure,
  }
  const grid = geometryGrid(features, appearance, secondary)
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
      features.post === 'screen'
        ? (nodes, image, late) => {
            const frame = current()!
            const post = {
              atmosphere: frame.air,
              grade: frame.grade,
              lessMotion: frame.lessMotion,
              bloom: passes.bloom > 0,
              edges: features.edges,
            }
            const last = nodes.at(-1)!.name,
              lines = features.pixelGrid
            const screen = screenPost(owner, post, passes, orthographic, lines, late, undefined, image, last)
            const first = screen.nodes.find((node) => !node.when)!
            const refresh = first.update
            first.update = (view) => {
              const next = current()!
              Object.assign(post, { atmosphere: next.air, grade: next.grade, lessMotion: next.lessMotion })
              screen.update(view, context.physical.film?.time ?? next.seconds)
              refresh?.(view)
            }
            nodes.push(...screen.nodes)
          }
        : undefined,
      grid,
    )

  return context.stages.retroStages(
    owner,
    context.retro,
    scene,
    passes,
    orthographic,
    appearance.gridLines === undefined && !secondary ? lookPresets.vintage.gridLines : features.pixelGrid,
    current,
    grid,
    needsDestination(passes)
      ? retroDestination(owner, shadowSettings(passes, orthographic), context, grid.snap)
      : undefined,
    retroLightmaps(context.retro, passes),
  )
}

function retroDestination(owner: RenderType<'owner'>, passes: PassSettings, context: GraphContext, snapped: boolean) {
  const { targets } = owner
  const { current, appearance, orthographic } = context
  const direct = passes.contactShadows || passes.capsuleShadows
  if (passes.post === 'screen') passes = { ...passes, ambientOcclusion: 'off' }
  const temporal = passes.antiAliasing === 'temporal'
  const linear = linearForward(passes) ? ['FILM_LINEAR'] : []
  const features = [...linear]
  const outputs: string[] = []
  if (temporal || passes.motionBlur !== 'off') {
    features.push('FILM_VELOCITY')
    outputs.push('velocity')
    targets.add('velocity', { format: 'rg16float' })
  }
  if (passes.reflections === 'screen' || direct > 0 || passes.ambientOcclusion !== 'off') {
    features.push('FILM_NORMAL')
    if (passes.reflections === 'screen') features.push('REFLECTIVE')
    if (direct) features.push('SUN_SHARE')
    outputs.push('normal')
    targets.add('normal', { format: direct ? 'rgba16float' : 'rgba8unorm' })
  }
  outputs.push('owner')
  const film = new Float32Array(filmLength * 4)
  const lights = new Float32Array(4)
  const effects: FrameEffects3D = {}
  const camera = cameraFrame3D(effects, passes, targets.width, targets.height, !!filmMeter(owner, passes))
  const bindings = { currentView: new Float32Array(16), priorView: new Float32Array(16) }
  return {
    water: passes.refraction,
    outputs,
    features,
    linear,
    bindings,
    update({ draws, camera: shot }: FrameView3D, sun: Float32Array) {
      const frame = current()!
      effects.water = context.retro.water
      effects.film = { ...filmFromLook(frame), time: context.retro.time?.() ?? frame.seconds }
      const { projection, data } = camera(draws.projection, shot.position3D, shot.physical)
      film.set(data)
      if (temporal && !targets.previous('resolved')) film[filmOffset.hasPreviousFrame] = 0
      const view = snapped ? projection : draws.projection
      bindings.priorView.set(film[filmOffset.hasPreviousFrame] ? bindings.currentView : view)
      bindings.currentView.set(view)
      lights.set(sun)
      return projection
    },
    finish(
      nodes: RenderNode[],
      late: Scene,
      transparent: Scene,
      fogShader: View['fogShader'],
      shadows: ReturnType<typeof receivers>,
      presentation?: RenderNode[],
    ) {
      const shared = { film, lights: shadows.lights, ...(fogShader && { fogShader }) }
      return postStages(
        owner,
        passes,
        {
          ...shared,
          retro: true,
          tier: current()?.level ?? 'medium',
          linear: linearForward(passes),
          sun: lights,
          snapped,
          water: waterStage(nodes, passes, { ...shared, transparent, sky: shadows.sky }),
          ...(presentation && { screen: () => nodes.push(...presentation) }),
          late,
          dynamic: true,
          orthographic,
          edges: appearance.edges,
          deband: !!current()?.grade.deband,
        },
        nodes,
      )
    },
  }
}
