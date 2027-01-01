import { scene as sceneShader, mesh as meshShader, splat, rain, decal, sprite } from '../../shaders/forward/retro.ts'
import { screenPost } from '../../render-graph/passes/post.ts'
import { cloudMap } from '../../clouds/shadow.ts'
import { paintFrame } from '../../painted/settings.ts'
import { vertexLightRequested } from '../../draw/vertex-light.ts'
import { sheetBase } from '../../shaders/shared/cloth.ts'
import { lateState } from '../../render-graph/late.ts'
import { paneSides } from '../../surfaces/world.ts'
import { surfaceWeather } from '../../look/weather/uniforms.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { splatBlend } from '../../figure-draw/splats/buffers.ts'
import { figureOffset, mapRows } from '../../shaders/shared/layout.ts'
import { retroLightRows } from '../../shaders/retro/light/layout.ts'
import { nativeColour } from '../../render-graph/geometry/read.ts'
import { receivers } from '../../render-graph/shadows/receivers.ts'
import { shadowSettings, shadowSource } from '../../render-graph/shadows/atlas.ts'
import { qualityPresets } from '../../appearance/passes.ts'
import { Scene } from 'three/webgpu'
import { filmSky } from '../../render-graph/passes/backdrop.ts'
import { setInputs, setOwner, type RenderOwner } from '@automataframework/core/render'
import { environment as sceneEnvironment } from '../grid/grid.ts'
import type { BuiltScene } from '../../draw/list.ts'
import { passes3D, prepareMaterial3D } from '../../retro/figures/order.ts'
import { environmentFlag, lighting3D } from '../../retro/light/sun.ts'
import type { RetroSettings } from '../grid/settings.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import { surfaceCache } from '../../render-graph/geometry/surfaces.ts'
import type { Command3D } from '../../retro/scene/scene.ts'
import { rain3D } from '../../retro/scene/rain.ts'
import { viewGeometry } from '../../figure-draw/view-mask/index.ts'
import { meshPool, batchStencil, stencilMesh, clipTransform } from '../../figure-draw/render/geometry.ts'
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
      shadows: ReturnType<typeof receivers>,
      screen?: RenderNode[],
    ): RenderNode[]
  },
): RenderNode[] {
  const clouds = passes && passes.clouds !== 'off' ? cloudMap(owner) : undefined
  const weather = surfaceWeather(owner)
  const { targets, renderer } = owner
  const viewport: [number, number, number, number] = [0, 0, targets.width, targets.height]
  const cache = surfaceCache(owner, false)
  const meshes = scene?.meshes ?? []
  const environment = sceneEnvironment(meshes, settings)
  const files = scene?.surfaces
  const prepare = passes3D(
    meshes.map((mesh) => prepareMaterial3D(mesh, files?.materials[mesh.material ?? 'stone'], files?.pictures)),
    settings,
  )
  const solid = new Scene(),
    clear = new Scene()
  const nodes: RenderNode[] = []
  const setup = shadowSettings(passes ?? { ...qualityPresets.low, sunShadow: 'map' }, orthographic)
  const shadows = receivers(owner, setup, settings.staged ?? settings.pointLights ?? [], nodes, !!destination?.water)
  const opaque = meshPool(solid)
  const transparent = meshPool(clear)
  const late = new Scene()
  const cards = meshPool(late)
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
          destination?.water ? 'water' : 'colour',
          destination?.water ? 'clear-and-water' : 'forward',
        )
  const outputs = destination?.outputs ?? ['owner']
  const sky = destination && passes?.post === 'film' && !orthographic ? filmSky(outputs, !!passes?.hdr) : undefined
  const lifecycle: Pick<RenderNode, 'update' | 'destroy'> = {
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
      const paint = paintFrame(look?.look)
      const time = settings.time?.() ?? 0
      weather(
        settings.atmosphere,
        settings.time || photo ? time : look?.seconds,
        photo ? look?.still : look?.grown,
        settings.lessMotion,
      )
      const lights = lighting3D(settings, camera.target3D, time, shadows.slots, setup.localShadows)
      const sun = retroLightRows.sunDirectionStrength
      if (destination) {
        const matrix = destination.update(frame, lights.subarray(sun.x, sun.x + 4))
        draws = { ...draws, projection: matrix }
      }
      clouds?.update(
        settings.atmosphere,
        { x: lights[sun.x]!, y: lights[sun.y]!, z: lights[sun.z]! },
        settings.lessMotion || photo ? 0 : (look?.seconds ?? time),
      )
      const air = environment()
      lights[environmentFlag] = Number(!!air)
      const grid = cache.records(air?.offsets, !air?.immutable)
      const views = shadows.update(
        frame,
        lights.subarray(sun.x, sun.x + 4),
        lights.subarray(retroLightRows.sunTintAmbient.x, retroLightRows.sunTintAmbient.x + 4),
        lights.subarray(retroLightRows.sunProjection.x, sun.x),
      )
      function submit(command: Command3D, after = false) {
        const { geometry, source, inputs, id, castsShadow, features: surfaceFeatures = [] } = cache.bind(command)
        if (
          camera.projection.type === 'orthographic' &&
          source.features.includes('ORTHOGRAPHIC') &&
          !surfaceFeatures.includes('ORTHOGRAPHIC')
        )
          surfaceFeatures.push('ORTHOGRAPHIC')
        if (
          clouds &&
          !surfaceFeatures.includes('UNLIT') &&
          source.features.includes('CLOUD_SHADOW') &&
          !surfaceFeatures.includes('CLOUD_SHADOW')
        )
          surfaceFeatures.push('CLOUD_SHADOW')
        const painted = paint(source.features, surfaceFeatures, !!inputs.painted)
        if (after && source.features.includes('LATE')) surfaceFeatures.push('LATE')
        if (geometryGrid) surfaceFeatures.push(...geometryGrid.flags(source.features))
        const draw = command.data.slice()
        draw.set(clipTransform(draw, renderer.coordinateSystem))
        const bindings: Record<string, import('@automataframework/core/render').InputValue> = {
          ...inputs,
          ...destination?.bindings,
          ...(painted && { paintControls: painted }),
          ...geometryGrid?.inputs,
          draw,
          lights,
          environment: grid,
          ...shadows.bindings(),
        }
        const stencil = command.batch && batchStencil.get(command.batch)
        for (const cull of paneSides(!after && source === sceneShader && draw[mapRows.transmission.x]! > 0)) {
          const program = owner.programs.program(
            shadowSource(source, shadows.flags),
            {
              features: [
                'RETRO',
                ...shadows.flags,
                ...surfaceFeatures,
                ...(destination ? (after || command.blend ? destination.linear : destination.features) : []),
              ],
            },
            after
              ? lateState
              : surfaceFeatures.includes('SORTED')
                ? splatBlend
                : { cull, ...(command.blend && { blend: 'over' }), ...(stencil && { stencil }) },
          )
          const valuesForDraw = Object.fromEntries(program.inputs.map(({ name }) => [name, bindings[name]!]))
          const shadowOnly = command.batch?.geometry.shadowOnly
          const visible = viewGeometry(command.batch, geometry)
          if (!shadowOnly && visible) {
            const mesh = (after ? cards : command.blend ? transparent : opaque).add(visible, program.material)
            stencilMesh(mesh, stencil)
            if (!after) setOwner(mesh, id)
            setInputs(mesh, valuesForDraw)
          }
          if (
            !after &&
            views.length &&
            castsShadow !== false &&
            !command.blend &&
            source.features.includes('DEPTH_ONLY')
          ) {
            const depth = owner.programs.program(
              source,
              {
                features: [
                  'RETRO',
                  'DEPTH_ONLY',
                  ...shadows.flags.filter((flag) => flag === 'SHADOW_ATLAS'),
                  ...surfaceFeatures.filter(
                    (feature) => feature === 'INSTANCES' || feature === 'LINEAR' || feature === 'ORTHOGRAPHIC',
                  ),
                ],
              },
              shadowOnly === 'front' ? { cull: 'back' } : {},
            )
            for (const [index, projection] of views.entries()) {
              if (!projection || (index < setup.shadowCascades && settings.shadows === false)) continue
              const caster = shadows.pools[index]!.add(geometry, depth.material)
              caster.renderOrder = 0
              const values = draw.slice()
              values.set(projection)
              if (sheetBase(source) === splat)
                values[figureOffset.pixelWidth] = values[figureOffset.pixelHeight] = 1.7 / setup.shadowSize
              const depthInputs = Object.fromEntries(depth.inputs.map(({ name }) => [name, bindings[name]!]))
              setInputs(caster, { ...depthInputs, draw: values })
            }
          }
        }
      }
      const pass = prepare(draws, camera, width, height, submit)
      if (settings.atmosphere.rain > 0)
        submit(rain3D(draws.projection, camera.position3D, settings.lessMotion ? 0 : time))
      pass.drawFaded(draws.faded)
      pass.finish(submit)
      pass.late((command) => submit(command, true))
      for (const pool of pools) pool.finish()
      if (orthographic) {
        for (let channel = 0; channel < 3; channel++) clearColour[channel] = draws.solid.background[channel]!
      }
      if (sky) {
        sky.update(settings.atmosphere)
        solid.add(sky.mesh)
      }
      screen?.update(frame, time)
    },
    destroy() {
      shadows.destroy()
      for (const pool of pools) pool.destroy()
      sky?.material.dispose()
      clouds?.destroy()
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
  Object.assign(nodes[0]!, lifecycle)
  return destination ? destination.finish(nodes, late, clear, shadows, screen?.nodes) : [...nodes, ...screen!.nodes]
}
