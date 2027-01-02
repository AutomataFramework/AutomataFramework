import { drawDecals } from '../../decals/draw.ts'
import { bakedSkyColours } from '../../render-graph/surfaces/baked-sky.ts'
import { lampBindings } from '../../physical/lights/area/bindings.ts'
import { shadowSource } from '../../shadows/soft/filter.ts'
import { probeVolume } from '../../global-light/probes/volume.ts'
import { vertexLightRequested } from '../../draw/vertex-light.ts'
import * as forward from '../../shaders/forward/physical.ts'
import { bindReflections, environmentLight } from '../../environment/filter.ts'
import { environmentSky } from '../../clouds/environment.ts'
import { orderedCards } from '../../render-graph/order/pass.ts'
import { lateState } from '../../render-graph/late.ts'
import { paneSides } from '../../surfaces/world.ts'
import { weatherSheets } from '../../weather/sheets.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import { figureOffset, floatsPerRow } from '../../shaders/shared/layout.ts'
import { cascadeOffset, drawView, filmLength, filmOffset } from '../../shaders/physical/frame/layout.ts'
import { materialOffset } from '../../shaders/physical/lighting/layout.ts'
import { sceneOffset } from '../../shaders/physical/forward/layout.ts'
import { Scene } from 'three/webgpu'
import { setInputs, type RenderOwner } from '@automataframework/core/render'
import { surfaceCache, clearState, type Surface } from '../../render-graph/surfaces/cache.ts'
import { forwardOutputs, linearForward } from '../../render-graph/passes/forward.ts'
import { filmStages } from '../../render-graph/stages/nodes.ts'
import type { BuiltScene, PassSettings } from '../../index.ts'
import type { PhysicalSettings } from '../surface/settings.ts'
import { viewGeometry } from '../../figure-draw/view-mask/index.ts'
import { meshPool, stencilMesh, clipTransform } from '../../figure-draw/render/geometry.ts'
import { figures3D } from '../../physical/figures/splats.ts'
import { cameraFrame3D } from '../surface/frame.ts'
import { lights3D } from '../../physical/lights/lights.ts'
import { shadowFlags, shadowSettings } from '../../render-graph/shadows/atlas.ts'
import { depthView, sunMatrix3D } from '../../render-graph/shadows/matrices.ts'
import { pointView3D } from '../../physical/lights/matrices.ts'
import { poseHistory3D, rememberSurface, surfaceKindsChanged } from '../../physical/vertices/history.ts'
import { intersects3D } from '../../physical/lights/bounds.ts'
import { skyClear3D, sunlight3D } from '../../sky/gradient/sky.ts'
import { sceneCommands3D, updatePond3D } from '../../physical/surface/scene.ts'
import { bicubicLightmap } from '../baked-light/filter.ts'
import { neutral3D } from '../baked-light/atlas.ts'
import { fogProbes, probeBinding3D, irradianceVolume } from '../baked-light/field.ts'
import type { Command3D } from '../../physical/vertices/vertices.ts'

export { filmFromLook } from '../surface/grade.ts'
export { regionLightmaps } from '../baked-light/atlas.ts'
export const sources = [forward.sprite, forward.scene, forward.mesh, forward.splat, forward.pond] as const

// Geometry and uploaded materials belong to the scene. A change in resolution replaces only the view targets.
export function physicalAssets(
  owner: RenderOwner,
  passes: PassSettings,
  settings: PhysicalSettings,
  scene: BuiltScene | null,
) {
  const field = settings.lightField && irradianceVolume(settings.lightField, passes.lightFieldCoefficients)
  const probe = settings.bindProbes ?? probeBinding3D(field)
  const build = (perPixel: boolean): Command3D[] =>
    sceneCommands3D(scene?.meshes ?? [], settings, neutral3D, !passes.refraction, scene?.surfaces, perPixel)
  const meshes = build(false)
  let visible: Command3D[] | undefined
  const surfaces = (perPixel: boolean) =>
    perPixel && scene?.meshes.some((mesh) => mesh.probePivot3D) ? (visible ??= build(true)) : meshes
  const cache = surfaceCache(owner, true, scene?.surfaces)
  return { cache, figure: figures3D(settings, probe), surfaces, probe, field: settings.bindProbes ? undefined : field }
}

export function physicalStages(
  owner: RenderOwner,
  passes: PassSettings,
  settings: PhysicalSettings,
  scene: BuiltScene | null,
  library = false,
  assets?: ReturnType<typeof physicalAssets>,
  orthographic = false,
  edges = false,
  current?: () => FrameLook3D | undefined,
  screen?: Parameters<typeof filmStages>[2]['screen'],
  geometryGrid?: import('../features/grid.ts').GeometryGrid,
  figures: import('../../render-graph/look.ts').FigureShaders = forward,
  outline?: import('../../appearance/types.ts').LookSettings['outline'],
) {
  const volume = probeVolume(owner, passes, settings.lightField, scene)
  const ultra = passes.lights >= 256 || passes.shadowCascades >= 4
  const high = passes.lights >= 64 || passes.shadowCascades >= 3
  const tier = current?.()?.level ?? (ultra ? 'ultra' : high ? 'high' : 'medium')
  const linearSky = passes.hdr || (!screen && passes.volumetricFog === 'froxel')
  passes = shadowSettings(passes, orthographic)
  const { width, height } = owner.targets
  const { cache, figure, surfaces: commands, probe, field } = assets ?? physicalAssets(owner, passes, settings, scene)
  const meshes = commands(!!volume)
  const { hdr, shadowCascades, antiAliasing, ambientOcclusion } = passes
  const lighting = lights3D(passes, settings)
  const extra = linearForward(passes)
  const { sky, scattering, refreshSky, destroy } = environmentSky(
    owner,
    passes,
    linearSky,
    forwardOutputs(passes, extra),
    () => sunlight3D(settings.sun),
    current,
  )
  const shadowFeatures = shadowFlags(passes, shadowCascades + lighting.slots.length)
  refreshSky?.(lighting.sun)
  const camera = cameraFrame3D(settings, passes, width, height)
  const history = poseHistory3D()
  let previous: Float32Array | undefined
  let previousSurfaces = new Map<number, number>()
  let currentSurfaces = antiAliasing === 'temporal' ? new Map<number, number>() : undefined
  const film = new Float32Array(filmLength * floatsPerRow)
  const shadowViews = Array.from({ length: shadowCascades + lighting.slots.length * 6 }, () => new Float32Array(16))
  const environment = environmentLight(owner)
  let cover: 'snow' | 'wet' | undefined
  let imageLight: ReturnType<typeof environment>
  const lamps = lampBindings(owner, passes, settings)
  const bakedSky = bakedSkyColours()
  function bind(command: Command3D) {
    if (command.shader === forward.splat) command.shader = figures.splat
    else if (command.shader === forward.mesh) command.shader = figures.mesh
    const surface = cache.bind(command, !!passes.grassBlades, passes.materialLobes)
    const { inputs, features } = surface
    if (current) bakedSky.bind(surface, command.bakedSky, !!volume)
    if (cover) weather.bindShelter(surface, cover === 'snow')
    if (features) lamps.bind(surface.source.features, features, inputs)
    if (command.shader === forward.scene) volume?.bind(features!, inputs)
    bindReflections(surface, imageLight, passes.reflections, settings.lightField, cache.records)
    if (geometryGrid) features?.push(...geometryGrid.flags(surface.source.features))
    if (command.shader === forward.scene && bicubicLightmap(command.atlas, passes)) features?.push('BICUBIC_LIGHTMAP')
    if (command.shader === forward.scene && geometryGrid?.ditherFades) features?.push('DITHER_FADES')
    if (command.shader === forward.scene && geometryGrid?.blendFades) features?.push('BLEND_FADES')
    Object.assign(inputs, {
      ...geometryGrid?.inputs,
      sky,
      atlas: cache.lightmap(command.atlas),
      grid: cache.picture(),
      previousAO: cache.picture(),
    })
    return surface
  }
  const opaque = meshes.filter((command) => !command.blend)
  const built: Surface[] = []
  const surfaces: Surface[] = []
  const transparent = new Scene()
  const pool = meshPool(transparent)
  const late = new Scene()
  const cards = meshPool(late)
  const weather = weatherSheets(owner, scene?.meshes ?? [], settings, cache, cards)
  const clear: [number, number, number, number] = [0, 0, 0, 1]
  const view: Parameters<typeof filmStages>[2] = {
    probe,
    screen,
    snapped: !!geometryGrid?.snap,
    samples: passes.volumetricFog === 'froxel' && owner.gpu.api === 'webgpu' ? fogProbes(field) : undefined,
    tier,
    fog: () => current?.()?.air.fog ?? settings.film?.fog,
    film,
    scattering,
    lights: lighting.data,
    shadowViews,
    surfaces,
    transparent,
    late,
    clear,
    dynamic: true,
    edges,
    outline,
    figures,
    orthographic,
    deband: !!settings.film?.grade?.deband,
    casters(index, layer) {
      const command = opaque[index]
      if (!command) return true
      if (!command.data[sceneOffset.opacity]) return false
      if (command.decal || command.data[materialOffset.emission] || command.data[sceneOffset.pond]) return false
      const light = lighting.slots[Math.floor((layer - shadowCascades) / 6)]
      return !light || intersects3D(command, light)
    },
  }
  const nodes = filmStages(owner, passes, view, library)
  if (passes.decals) drawDecals(owner, nodes, scene, { film })
  const accumulated = antiAliasing === 'temporal' ? 'resolved' : ambientOcclusion !== 'off' ? 'ambient' : undefined
  const first = nodes.find((node) => !node.when)!
  first.droppedLampPictures = lamps.dropped
  const { update: refresh, destroy: close } = first
  first.update = (frame) => {
    const { draws, camera: shot } = frame
    vertexLightRequested.delete(draws)
    const { projection, data: values } = camera(draws.projection, shot.position3D, shot.physical)
    geometryGrid?.update(frame.width, frame.height)
    film.set(values)
    const look = current?.()
    if (look) bakedSky.update(look.air)
    const next = environment(look?.air.environment)
    cards.begin()
    const seconds = settings.film?.time ?? (frame.photo ? 0 : look?.seconds)
    const growth = frame.photo ? look?.still : look?.grown
    const { snow, wet } = weather.update(frame, look?.air, seconds, growth, look?.lessMotion)
    const active = snow ? 'snow' : wet ? 'wet' : undefined
    if (lamps.update() || next !== imageLight || active !== cover) {
      cover = active
      imageLight = next
      built.length = 0
    }
    // A new run can reuse the graph after the owner has discarded its previous pictures.
    if (accumulated && !owner.targets.previous(accumulated)) {
      film[filmOffset.hasPreviousFrame] = 0
      previousSurfaces.clear()
    }
    Object.assign(clear, orthographic ? draws.solid.background : skyClear3D(values, linearSky))
    const cascades = lighting.update(shot.position3D, refreshSky, orthographic ? shot : undefined, width / height)
    if (passes.sunShadow === 'map') {
      const matrix = sunMatrix3D(lighting.sun, shot.target3D, settings.sun?.shadowRadius ?? 8)
      lighting.data.set(matrix, cascadeOffset(0))
      cascades[0] = depthView(matrix)
    }
    shadowViews.forEach((matrix, index) => {
      const slot = index - shadowCascades
      const shadow = cascades[index] ?? pointView3D(lighting.slots[Math.floor(slot / 6)]!, slot % 6)
      matrix.set(clipTransform(shadow, owner.renderer.coordinateSystem))
    })
    currentSurfaces?.clear()
    const remember = history()
    cache.begin()
    pool.begin()
    surfaces.length = 0
    const transform = clipTransform(projection, owner.renderer.coordinateSystem)
    function submit(command: Command3D, prepared?: Surface, after = false, faded = false) {
      const { data, shader } = command
      if (currentSurfaces && (shader === forward.mesh || shader === forward.splat))
        rememberSurface(currentSurfaces, data, shader === forward.mesh)
      data.set(transform)
      if (command.atlas && data[sceneOffset.pond]) updatePond3D(data, film)
      data.set([shot.position3D.x, shot.position3D.y, shot.position3D.z], drawView.x)
      data.set(previous ?? (geometryGrid?.snap ? projection : draws.projection), figureOffset.previousClip)
      if (!after && command.rows && (extra || passes.motionBlur !== 'off'))
        command.prior = remember(data, command.rows, command.batch?.geometry)
      const surface = prepared ?? bind(command)
      if (faded && geometryGrid?.ditherFades) {
        surface.features?.push('DITHER_FADES')
        if (shader !== forward.sprite) command.blend = !!surface.features?.includes('SORTED')
      }
      const { inputs, geometry, source } = surface
      const visible = viewGeometry(command.batch, geometry)
      const fading = geometryGrid?.blendFades && shader === forward.scene && data[sceneOffset.opacity]! < 1
      if (!after && !command.blend && !fading) {
        surfaces.push(
          visible === geometry
            ? surface
            : visible
              ? { ...surface, geometry: visible, shadowGeometry: geometry }
              : { ...surface, shadowOnly: 'both' },
        )
        return
      }
      if (!visible) return
      const linear = after ? hdr : extra
      for (const cull of paneSides(!after && source === forward.scene)) {
        const program = owner.programs.program(
          shadowSource(view.fogShader?.(source) ?? source, shadowFeatures),
          {
            features: [
              'PHYSICAL',
              ...shadowFeatures,
              ...(orthographic ? ['ORTHOGRAPHIC'] : []),
              ...(linear ? ['HDR'] : settings.film?.grade?.deband ? ['DEBAND'] : []),
              ...(surface.features ?? []),
              ...(scattering?.clouds && !surface.features?.includes('UNLIT') && source.features.includes('CLOUD_SHADOW')
                ? ['CLOUD_SHADOW']
                : []),
              ...(after && source.features.includes('LATE') ? ['LATE'] : []),
            ],
            parameters: { lights: passes.lights },
          },
          { ...(after ? lateState : { ...clearState(surface), cull }), ...surface.passState },
        )
        const mesh = (after ? cards : pool).add(visible, program.material)
        stencilMesh(mesh, surface.stencil, surface.passOrder)
        const bindings: Record<string, import('@automataframework/core/render').InputValue> = {
          ...inputs,
          lights: lighting.data,
          film,
          ...(shadowViews.length && { shadows: owner.targets.get('shadows') }),
          ...(passes.clusteredLights && owner.gpu.api === 'webgpu' && { grid: owner.targets.get('grid') }),
        }
        setInputs(mesh, Object.fromEntries(program.inputs.map(({ name }) => [name, bindings[name]!])))
      }
    }
    scene?.meshes.forEach(({ owner: id }, i) => (meshes[i]!.data[sceneOffset.opacity] = scene.opacity?.(id) ?? 1))
    volume?.update(current?.()?.air.lightKey)
    for (const [index, mesh] of meshes.entries()) submit(mesh, (built[index] ??= bind(mesh)))
    for (const batch of draws.solid.draws) submit(figure(batch, draws, width, height))
    for (const group of draws.faded)
      for (const batch of group.draws) submit(figure(batch, draws, width, height, group.weight), undefined, false, true)
    if (draws.late)
      for (const batch of orderedCards(draws.late, shot.position3D))
        submit(figure(batch, draws, width, height, batch.opacity), undefined, true)
    cards.finish()
    pool.finish()
    if (currentSurfaces) {
      if (surfaceKindsChanged(previousSurfaces, currentSurfaces)) film[filmOffset.hasPreviousFrame] = 0
      ;[previousSurfaces, currentSurfaces] = [currentSurfaces, previousSurfaces]
    }
    previous = geometryGrid?.snap ? projection : draws.projection.slice()
    refresh?.(frame)
  }
  first.destroy = () => {
    volume?.destroy()
    previousSurfaces.clear()
    currentSurfaces?.clear()
    weather.destroy()
    cards.destroy()
    pool.destroy()
    lamps.destroy()
    close?.()
    destroy()
    if (!assets) cache.destroy()
  }
  return nodes
}
