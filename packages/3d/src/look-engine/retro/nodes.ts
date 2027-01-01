import { scene as sceneShader, mesh as meshShader, splat, rain, decal, sprite } from '../../shaders/forward/retro.ts'
import { screenPost } from '../../render-graph/passes/post.ts'
import type { View } from '../../render-graph/stages/lighting/lighting.ts'
import { retroAtmosphere } from '../../render-graph/stages/atmosphere.ts'
import { paintFrame } from '../../painted/settings.ts'
import { vertexLightRequested } from '../../draw/vertex-light.ts'
import { sheetBase } from '../../shaders/shared/cloth.ts'
import { lateState } from '../../render-graph/late.ts'
import { paneSides } from '../../surfaces/world.ts'
import { surfaceWeather } from '../../look/weather/uniforms.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { splatBlend } from '../../figure-draw/splats/buffers.ts'
import { figureOffset, mapRows, filmOffset } from '../../shaders/shared/layout.ts'
import { retroLightRows } from '../../shaders/retro/light/layout.ts'
import { nativeColour } from '../../render-graph/geometry/read.ts'
import { Scene } from 'three/webgpu'
import { gradientBackdrop } from '../../render-graph/passes/backdrop.ts'
import { setInputs, setOwner, type RenderOwner } from '@automataframework/core/render'
import { environment as sceneEnvironment } from '../grid/grid.ts'
import type { BuiltScene } from '../../draw/list.ts'
import { passes3D, prepareMaterial3D } from '../../retro/figures/order.ts'
import { environmentFlag, lighting3D, resolution } from '../../retro/light/sun.ts'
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
  settings: RetroSettings,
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
    finish(nodes: RenderNode[], late: Scene, fogShader: View['fogShader']): RenderNode[]
  },
): RenderNode[] {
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
    clear = new Scene(),
    casters = new Scene()
  const opaque = meshPool(solid)
  const transparent = meshPool(clear)
  const shadows = meshPool(casters)
  const late = new Scene()
  const cards = meshPool(late)
  const pools = [opaque, transparent, shadows, cards]
  const size = { width: resolution, height: resolution }
  targets.add('shadow', { format: 'depth24plus', size })
  targets.add('colour', { format: destination && passes?.hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  targets.add('owner', { format: 'rgba8unorm', history: !!geometryGrid?.snap && passes?.antiAliasing === 'temporal' })
  const clearColour: [number, number, number, number] = [0, 0, 0, 1]
  const screen = destination ? undefined : screenPost(owner, settings, passes, orthographic, gridLines, late, viewport)
  const outputs = destination?.outputs ?? ['owner']
  const froxel = passes?.fogModel === 'height' && passes.volumetricFog === 'froxel' && owner.gpu.api === 'webgpu'
  const linearSky = !!destination && (!!passes?.hdr || froxel)
  const airPass = retroAtmosphere(
    owner,
    passes,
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
    () => {
      const sun = settings.sun ?? settings.atmosphere.sun
      if (sun && 'type' in sun) return { ...sun, direction: sun.direction3D }
      return (
        sun && {
          direction: sun.direction3D,
          linearColour: sun.colour,
          lux: sun.lux ?? sun.strength * 100000,
          ambient: settings.atmosphere.ambientStrength,
        }
      )
    },
    () => settings.atmosphere.fog,
  )
  const { sky, clouds, fog } = airPass
  let hadFrame = false
  const backdrop =
    !sky && (destination || clouds) && !orthographic
      ? gradientBackdrop(outputs, destination ? (linearSky ? 'linear' : 'display') : 'screen', clouds?.shade)
      : undefined
  const shadow: RenderNode = {
    name: 'shadow',
    reads: [],
    writes: ['shadow'],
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
      const lights = lighting3D(settings, camera.target3D, time)
      const sun = retroLightRows.sunDirectionStrength
      if (destination) {
        const matrix = destination.update(frame, lights.subarray(sun.x, sun.x + 4))
        draws = { ...draws, projection: matrix }
      }
      if (fog && airPass.grid) {
        const { x, y, z } = camera.position3D
        fog.lights.set(lights)
        fog.film.set(draws.projection, filmOffset.projection)
        fog.film.set([x, y, z], filmOffset.eye)
        fog.film[filmOffset.hasPreviousFrame] = photo ? 0 : Number(hadFrame)
        hadFrame = !photo
      }
      const air = environment()
      lights[environmentFlag] = Number(!!air)
      const grid = cache.records(air?.offsets, !air?.immutable)
      const view = lights.slice(retroLightRows.sunProjection.x, retroLightRows.sunDirectionStrength.x)
      for (const index of [2, 6, 10, 14]) view[index] = (view[index]! + view[index + 1]!) * 0.5
      const projection = clipTransform(view, renderer.coordinateSystem)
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
        if (
          passes?.sky === 'scattering' &&
          !surfaceFeatures.includes('PAINTED') &&
          source !== rain &&
          source.features.includes('SCATTERING_SKY')
        )
          surfaceFeatures.push('SCATTERING_SKY')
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
          shadow: targets.get('shadow'),
          ...(sky && { sky: sky.sky }),
        }
        const stencil = command.batch && batchStencil.get(command.batch)
        for (const cull of paneSides(!after && source === sceneShader && draw[mapRows.transmission.x]! > 0)) {
          const program = owner.programs.program(
            fog?.fogShader?.(source) ?? source,
            {
              features: [
                'RETRO',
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
            settings.shadows !== false &&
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
                  ...surfaceFeatures.filter(
                    (feature) => feature === 'INSTANCES' || feature === 'LINEAR' || feature === 'ORTHOGRAPHIC',
                  ),
                ],
              },
              shadowOnly === 'front' ? { cull: 'back' } : {},
            )
            const caster = shadows.add(geometry, depth.material)
            // Shadow casters keep the depth sort used by the recorded Vintage pass.
            caster.renderOrder = 0
            const values = draw.slice()
            values.set(projection)
            if (sheetBase(source) === splat)
              values[figureOffset.pixelWidth] = values[figureOffset.pixelHeight] = 1.7 / resolution
            const depthInputs = Object.fromEntries(depth.inputs.map(({ name }) => [name, bindings[name]!]))
            setInputs(caster, { ...depthInputs, draw: values })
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
      if (backdrop) {
        backdrop.update(settings.atmosphere)
        solid.add(backdrop.mesh)
      }
      if (sky?.scattering && !orthographic) solid.add(sky.scattering.mesh)
      screen?.update(frame, time)
    },
    build: (context) =>
      context.scene({
        name: 'shadow',
        scene: casters,
        draws: 'shadow-casters',
        colour: null,
        depth: 'shadow',
        clear: [0, 0, 0, 0],
      }),
    destroy() {
      for (const pool of pools) pool.destroy()
      backdrop?.material.dispose()
      sky?.sky.destroy()
      nativeColour.delete(owner)
      cache.destroy()
    },
  }
  const nodes: RenderNode[] = [
    shadow,
    {
      name: 'forward',
      reads: ['shadow'],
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
        context.scene({ name: 'clear', scene: clear, draws: 'clear', viewport })
        return result
      },
    },
  ]
  airPass.insert(nodes)
  return destination
    ? destination.finish(nodes, late, froxel ? fog?.fogShader : undefined)
    : [...nodes, ...screen!.nodes]
}
