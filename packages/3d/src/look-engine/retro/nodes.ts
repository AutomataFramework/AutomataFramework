import { drawDecals } from '../../decals/draw.ts'
import { usesBakedSky } from '../../render-graph/surfaces/baked-sky.ts'
import { modelHistory } from '../../lens/motion/models.ts'
import { spotPictures } from '../../light/spots/pictures.ts'
import { capsuleBlock } from '../../shadows/capsule/visibility.ts'
import { shadowSource } from '../../shadows/soft/filter.ts'
import { cacheCascades } from '../../shadows/static/cache.ts'
import { probeVolume } from '../../global-light/probes/volume.ts'
import { ownerDraw } from '../../render-graph/order/owners.ts'
import { addSpecularFeatures } from '../../shaders/forward/family.ts'
import { scene as sceneShader, mesh as meshShader, splat, rain, decal, sprite } from '../../shaders/forward/retro.ts'
import { bindReflections, environmentLight } from '../../environment/filter.ts'
import { screenPost, screenSource } from '../../render-graph/passes/post.ts'
import type { View } from '../../render-graph/stages/lighting/lighting.ts'
import { retroAtmosphere } from '../../render-graph/stages/atmosphere/atmosphere.ts'
import { paintFrame } from '../../painted/settings.ts'
import { vertexLightRequested } from '../../draw/vertex-light.ts'
import { sheetBase } from '../../shaders/shared/cloth.ts'
import { lateState } from '../../render-graph/late.ts'
import { paneSides } from '../../surfaces/world.ts'
import { weatherSheets } from '../../weather/sheets.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { splatBlend } from '../../figure-draw/splats/buffers.ts'
import { figureOffset, mapRows } from '../../shaders/shared/layout.ts'
import { retroLightRows } from '../../shaders/retro/light/layout.ts'
import { nativeColour } from '../../render-graph/geometry/read.ts'
import { receivers } from '../../render-graph/shadows/receivers.ts'
import { shadowSettings } from '../../render-graph/shadows/atlas.ts'
import { qualityPresets } from '../../appearance/passes.ts'
import { Scene } from 'three/webgpu'
import { gradientBackdrop } from '../../render-graph/passes/backdrop.ts'
import { setInputs, setOwner, type RenderOwner } from '@automataframework/core/render'
import { environment as sceneEnvironment } from '../grid/grid.ts'
import type { BuiltScene } from '../../draw/list.ts'
import { passes3D, prepareMaterial3D } from '../../retro/figures/order.ts'
import { atmosphereSun, environmentFlag, lighting3D } from '../../retro/light/sun.ts'
import type { RetroSettings } from '../grid/settings.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import { surfaceCache } from '../../render-graph/surfaces/cache.ts'
import type { Command3D } from '../../retro/scene/scene.ts'
import { rain3D } from '../../retro/scene/rain.ts'
import { viewGeometry } from '../../figure-draw/view-mask/index.ts'
import { meshPool, batchStencil, stencilMesh, clipTransform } from '../../figure-draw/render/geometry.ts'
export { gridSettings, retroSun, viewGrid } from '../grid/adapter.ts'
export { retroDefaults } from '../grid/settings.ts'
export const sources = [sprite, sceneShader, decal, meshShader, splat, rain] as const
export function retroStages(
  owner: RenderOwner,
  settings: RetroSettings & { staged?: readonly import('../../light/lamps.ts').LookLamp[] },
  scene: BuiltScene | null,
  passes?: PassSettings,
  orthographic = false,
  gridLines = 0,
  current?: () => FrameLook3D | undefined,
  geometryGrid?: import('../features/grid.ts').GeometryGrid,
  destination?: {
    outputs: string[]
    bindings: Record<string, Float32Array>
    features: string[]
    linear: string[]
    update(frame: import('../../render-graph/types.ts').FrameView3D, sun: Float32Array): Float32Array<ArrayBuffer>
    water: boolean
    finish(
      nodes: RenderNode[],
      late: Scene,
      transparent: Scene,
      fogShader: View['fogShader'],
      shadows: ReturnType<typeof receivers>,
      screen?: RenderNode[],
    ): RenderNode[]
  },
  lightmap?: (mesh: BuiltScene['meshes'][number]) => Command3D['baked'],
): RenderNode[] {
  const decalProjection = passes?.decals ? new Float32Array(16) : undefined
  const volume = probeVolume(owner, passes, settings.lightField, scene)
  const light = environmentLight(owner)
  const { targets, renderer } = owner
  const viewport: [number, number, number, number] = [0, 0, targets.width, targets.height]
  const cache = surfaceCache(owner, false)
  const history = passes && passes.motionBlur !== 'off' ? modelHistory() : undefined
  const meshes = scene?.meshes ?? []
  const environment = sceneEnvironment(meshes, settings)
  const files = scene?.surfaces
  const prepare = passes3D(
    meshes.map((mesh) =>
      prepareMaterial3D(mesh, files?.materials[mesh.material ?? 'stone'], files?.pictures, lightmap?.(mesh), files),
    ),
    settings,
    scene?.opacity,
  )
  const solid = new Scene(),
    clear = new Scene()
  const nodes: RenderNode[] = []
  const setup = shadowSettings(passes ?? { ...qualityPresets.low, sunShadow: 'map' }, orthographic)
  const spots = spotPictures(owner, setup, false)
  const lamps = settings.staged ?? settings.pointLights ?? []
  const shadows = receivers(owner, setup, lamps, nodes, !!destination?.water, cacheCascades)
  const opaque = meshPool(solid)
  const transparent = meshPool(clear)
  const late = new Scene()
  const cards = meshPool(late)
  const weather = weatherSheets(owner, scene?.meshes ?? [], settings, cache, cards)
  const pools = [opaque, transparent, ...shadows.pools, cards]
  targets.add('colour', { format: destination && passes?.hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  targets.add('owner', { format: 'rgba8unorm', history: !!geometryGrid?.snap && passes?.antiAliasing === 'temporal' })
  const clearColour: [number, number, number, number] = [0, 0, 0, 1]
  const screen =
    destination && passes?.post === 'film'
      ? undefined
      : screenPost(
          owner,
          settings,
          passes,
          orthographic,
          gridLines,
          late,
          viewport,
          ...screenSource(passes, destination?.water),
          capsuleBlock(setup.capsuleShadows, shadows.lights),
        )
  const { outputs = ['owner'], features: solidFeatures = [] } = destination ?? {}
  if (passes?.globalLight === 'screen') {
    targets.add('albedo', { format: 'rg16float' })
    outputs.splice(-1, 0, 'albedo')
    solidFeatures.push('SCREEN_ALBEDO')
  }
  const froxel = passes?.fogModel === 'height' && passes.volumetricFog === 'froxel' && owner.gpu.api === 'webgpu'
  const film = passes?.post === 'film'
  const linearSky = film && (passes.hdr || froxel)
  const airPass = retroAtmosphere(
    owner,
    passes && setup,
    linearSky,
    outputs,
    orthographic,
    () =>
      current?.() ?? {
        air: settings.atmosphere,
        seconds: settings.time?.() ?? 0,
        lessMotion: !!settings.lessMotion,
        level: 'medium',
      },
    () => atmosphereSun(settings),
    () => settings.atmosphere.fog,
  )
  const { sky, clouds, fog } = airPass
  const backdrop =
    !sky && (film || clouds) && !orthographic
      ? gradientBackdrop(outputs, film ? (linearSky ? 'linear' : 'display') : 'screen', clouds?.shade)
      : undefined
  const lifecycle: Required<Pick<RenderNode, 'update' | 'destroy'>> = {
    update(frame) {
      const { camera, width, height, photo } = frame
      let { draws } = frame
      geometryGrid?.update(width, height)
      viewport[2] = width
      viewport[3] = height
      vertexLightRequested.delete(draws)
      cache.begin()
      for (const pool of pools) pool.begin()
      const look = current?.()
      const atmosphere = look?.air ?? settings.atmosphere
      volume?.update(atmosphere.lightKey)
      const probe = light(atmosphere.environment)
      const paint = paintFrame(look?.look)
      const time = settings.time?.() ?? 0
      const seconds = settings.time || photo ? time : look?.seconds
      const growth = photo ? look?.still : look?.grown
      const { snow, legacyRain } = weather.update(frame, settings.atmosphere, seconds, growth, settings.lessMotion)
      const lights = lighting3D(settings, camera.target3D, time, shadows.slots, setup.localShadows, spots.update)
      const sun = retroLightRows.sunDirectionStrength
      if (destination) {
        const matrix = destination.update(frame, lights.subarray(sun.x, sun.x + 4))
        draws = { ...draws, projection: matrix }
      }
      decalProjection?.set(draws.projection)
      const air = environment()
      lights[environmentFlag] = Number(!!air)
      const grid = cache.records(air?.offsets, !air?.immutable)
      const views = shadows.update(
        frame,
        lights.subarray(sun.x, sun.x + 4),
        lights.subarray(retroLightRows.sunTintAmbient.x, retroLightRows.sunTintAmbient.x + 4),
        lights.subarray(retroLightRows.sunProjection.x, sun.x),
      )
      airPass.update(camera.position3D, draws.projection, photo, lights, shadows.lights)
      const models = history?.()
      function submit(command: Command3D, after = false) {
        const surface = cache.bind(command, !!passes?.grassBlades)
        const { geometry, source, inputs, id, castsShadow, features = [] } = surface
        if (usesBakedSky(command.bakedSky, !!volume)) features.push('BAKED_SKY')
        spots.bind(source.features, features, inputs)
        const accepts = (flag: string) => source.features.includes(flag) && !features.includes(flag)
        if (camera.projection.type === 'orthographic' && accepts('ORTHOGRAPHIC')) features.push('ORTHOGRAPHIC')
        if (snow && accepts('SNOW')) features.push('SNOW')
        if (clouds && !features.includes('UNLIT') && accepts('CLOUD_SHADOW')) features.push('CLOUD_SHADOW')
        bindReflections(surface, probe, passes?.reflections, settings.lightField, cache.records)
        addSpecularFeatures(features, source, passes)
        if (source === sceneShader) volume?.bind(features, inputs)
        const painted = paint(source.features, features, !!inputs.painted)
        const scattering = !probe && passes?.sky === 'scattering' && !features.includes('PAINTED')
        if (scattering && source !== rain && accepts('SCATTERING_SKY')) features.push('SCATTERING_SKY')
        if (after && source.features.includes('LATE')) features.push('LATE')
        if (geometryGrid) features.push(...geometryGrid.flags(source.features))
        const draw = command.data.slice()
        draw.set(clipTransform(draw, renderer.coordinateSystem))
        if (models && !after && !command.blend && command.shader === (settings.figures?.mesh ?? meshShader)) {
          features.push('MOTION_MODEL')
          models.remember(draw)
        }
        const bindings: Record<string, import('@automataframework/core/render').InputValue> = {
          ...inputs,
          ...destination?.bindings,
          ...(painted && { paintControls: painted }),
          ...geometryGrid?.inputs,
          draw,
          lights,
          environment: grid,
          indirect: inputs.indirect ?? inputs.bakedAtlas ?? grid,
          ...shadows.bindings(),
          ...(sky && { sky: sky.sky }),
        }
        const stencil = command.batch && batchStencil.get(command.batch)
        for (const cull of paneSides(!after && source === sceneShader && draw[mapRows.transmission.x]! > 0)) {
          const shader = shadowSource(fog?.fogShader?.(source) ?? source, shadows.flags)
          const output = after || command.blend ? (destination?.linear ?? []) : solidFeatures
          const choice = { features: ['RETRO', ...shadows.flags, ...features, ...output] }
          const program = owner.programs.program(
            shader,
            choice,
            after
              ? { ...lateState, ...surface.passState }
              : features.includes('SORTED')
                ? splatBlend
                : { cull, ...(command.blend && { blend: 'over' }), ...(stencil && { stencil }), ...surface.passState },
          )
          const valuesForDraw = Object.fromEntries(program.inputs.map(({ name }) => [name, bindings[name]!]))
          const shadowOnly = command.batch?.geometry.shadowOnly
          const visible = viewGeometry(command.batch, geometry)
          if (!shadowOnly && visible) {
            const mesh = (after ? cards : command.blend ? transparent : opaque).add(visible, program.material)
            stencilMesh(mesh, stencil, surface.passOrder)
            if (!after) setOwner(mesh, id)
            setInputs(mesh, valuesForDraw)
            if (!after && !command.blend) ownerDraw(owner, mesh, surface, valuesForDraw, shader, choice)
          }
          const casterVisible = !after && views.length && castsShadow !== false && !command.blend
          if (casterVisible && source.features.includes('DEPTH_ONLY')) {
            const depth = shadows.depth(source, features, shadowOnly === 'front')
            for (const [index, projection] of views.entries()) {
              if (!projection || (index < setup.shadowCascades && settings.shadows === false)) continue
              const caster = shadows.pools[index]!.add(geometry, depth.material)
              caster.renderOrder = 0
              if (setup.staticSunShadow) caster.userData.fixed = !command.batch
              const values = draw.slice()
              values.set(projection)
              if (sheetBase(source) === (settings.figures?.splat ?? splat))
                values[figureOffset.pixelWidth] = values[figureOffset.pixelHeight] = 1.7 / setup.shadowSize
              const depthInputs = Object.fromEntries(depth.inputs.map(({ name }) => [name, bindings[name]!]))
              setInputs(caster, { ...depthInputs, draw: values })
            }
          }
        }
      }
      const pass = prepare(draws, camera, width, height, submit)
      if (legacyRain) submit(rain3D(draws.projection, camera.position3D, settings.lessMotion ? 0 : time))
      pass.drawFaded(draws.faded)
      pass.finish(submit)
      pass.late((command) => submit(command, true))
      models?.finish()
      for (const pool of pools) pool.finish()
      if (orthographic) {
        for (let channel = 0; channel < 3; channel++) clearColour[channel] = draws.solid.background[channel]!
      }
      if (backdrop) {
        backdrop.update(settings.atmosphere)
        solid.add(backdrop.mesh)
      }
      if (sky?.scattering && !orthographic) solid.add(sky.scattering.mesh)
      screen?.update(frame, time)
    },
    destroy() {
      weather.destroy()
      spots.destroy()
      volume?.destroy()
      shadows.destroy()
      for (const pool of pools) pool.destroy()
      backdrop?.material.dispose()
      sky?.destroy()
      nativeColour.delete(owner)
      cache.destroy()
    },
  }
  nodes.push({
    name: 'forward',
    reads: shadows.pools.length ? ['shadow'] : [],
    writes: ['colour', ...outputs, 'depth'],
    build(context) {
      const result = context.scene({
        name: 'forward',
        scene: solid,
        viewport,
        draws: 'solid',
        outputs,
        clear: clearColour,
      })
      if (!destination?.water) context.scene({ name: 'clear', scene: clear, draws: 'clear', viewport })
      return result
    },
  })
  if (decalProjection) drawDecals(owner, nodes, scene, { projection: decalProjection, viewport })
  airPass.insert(nodes)
  const first = nodes.find((node) => !node.when)!
  first.droppedLampPictures = spots.dropped
  const update = first.update
  first.update = (frame) => {
    lifecycle.update(frame)
    update?.(frame)
  }
  nodes.at(-1)!.destroy = lifecycle.destroy
  return destination
    ? destination.finish(nodes, late, clear, froxel ? fog?.fogShader : undefined, shadows, screen?.nodes)
    : [...nodes, ...screen!.nodes]
}
