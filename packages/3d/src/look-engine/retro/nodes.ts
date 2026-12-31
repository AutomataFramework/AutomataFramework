import { cloudMap } from '../../clouds/shadow.ts'
import { vertexLightMode } from '../../look/later/notes.ts'
import { vertexLightRequested } from '../../draw/vertex-light.ts'
import { vertexGrid } from '../../pixel-grid/filter.ts'
import { sheetBase } from '../../shaders/shared/cloth.ts'
import { lateCards, lateState } from '../../render-graph/late.ts'
import { paneSides } from '../../surfaces/world.ts'
import { surfaceWeather } from '../../look/weather/uniforms.ts'
import type { FrameLook3D } from '../../look/adapter.ts'
import { finishScreen } from '../../render-graph/finish.ts'
import { modernOcclusion } from '../../shaders/occlusion/horizons.ts'
import { filmLength, filmOffset } from '../../shaders/physical/frame/layout.ts'
import type { PassSettings } from '../../appearance/types.ts'
import { vintageSprite } from '../../shaders/retro/figures/sprite.ts'
import { splatBlend } from '../../figure-draw/splats/buffers.ts'
import { figureOffset, mapRows } from '../../shaders/shared/layout.ts'
import { vintageLightRows } from '../../shaders/retro/light/layout.ts'
import { screenOffset } from '../../shaders/retro/screen/layout.ts'
import { vintageScene, vintageDecal } from '../../shaders/retro/scene/scene.ts'
import { vintageMesh } from '../../shaders/retro/figures/figure.ts'
import { vintageSplat } from '../../shaders/retro/figures/splat.ts'
import { vintageRain } from '../../shaders/retro/scene/rain.ts'
import { nativeColour, nativeScreen } from '../../render-graph/geometry/read.ts'
import { Scene } from 'three/webgpu'
import { screenPass, setInputs, setOwner, type RenderOwner } from '@automataframework/core/render'
import { environment as sceneEnvironment } from '../grid/grid.ts'
import type { BuiltScene } from '../../draw/list.ts'
import { passes3D, prepareMaterial3D } from '../../retro/figures/order.ts'
import { screenData3D, gridOffset3D } from '../../retro/screen/screen.ts'
import { environmentFlag, lighting3D, resolution } from '../../retro/light/sun.ts'
import type { VintageSettings } from '../grid/settings.ts'
import { retroScreen, vintageScreen } from '../../shaders/retro/screen/screen.ts'
import { screenNode } from '../../render-graph/passes/screen.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import { surfaceCache } from '../../render-graph/geometry/surfaces.ts'
import type { Command3D } from '../../retro/scene/scene.ts'
import { rain3D } from '../../retro/scene/rain.ts'
import { viewGeometry } from '../../figure-draw/view-mask/index.ts'
import { meshPool, batchStencil, stencilMesh, clipTransform } from '../../figure-draw/render/geometry.ts'

export const sources = [vintageSprite, vintageScene, vintageDecal, vintageMesh, vintageSplat, vintageRain] as const

export function vintageNodes(
  owner: RenderOwner,
  settings: VintageSettings,
  scene: BuiltScene | null,
  passes?: PassSettings,
  orthographic = false,
  gridLines = 0,
  current?: () => FrameLook3D | undefined,
  filters: import('../../appearance/types.ts').LookSettings['filters'] = [],
): RenderNode[] {
  const pixelGrid = vertexGrid(filters)
  const clouds = passes && passes.clouds !== 'off' ? cloudMap(owner) : undefined
  const weather = surfaceWeather(owner)
  const { targets, renderer } = owner
  const viewport: [number, number, number, number] = [0, 0, targets.width, targets.height]
  const screenSize = nativeScreen.get(owner) ? targets : renderer.domElement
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
  targets.add('colour', { format: 'rgba8unorm', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  targets.add('owner', { format: 'rgba8unorm' })
  targets.add('screen', {
    format: 'rgba8unorm',
    size: { width: screenSize.width, height: screenSize.height },
  })
  const clearColour: [number, number, number, number] = [0, 0, 0, 1]
  const features = settings.grade?.deband ? ['DEBAND'] : []
  // Fixed and scaled grids need the same one-sided depth normals at their edges.
  const gridFeatures = gridLines ? ['LINE_DISTANCE'] : []
  const scaled = passes?.lineDistance ? gridFeatures : []
  features.push(...scaled)
  const screen = new Float32Array(36)
  const ambient = passes?.ambientOcclusion ?? 'off'
  const film = new Float32Array(filmLength * 4)
  const scale = ambient === 'half' ? 0.5 : 1
  const gridSizes = gridLines && (settings.edges || ambient !== 'off') ? new Float32Array(4) : undefined
  const sizes = gridSizes ? { grid: gridSizes } : {}
  const picture = settings.edges || ambient !== 'off' ? 'finished' : 'colour'
  const finish: RenderNode[] = []
  if (ambient !== 'off') {
    targets.add('occlusion', { format: 'rgba8unorm', scale, filter: 'linear' })
    finish.push(
      screenNode({
        name: 'ambient-occlusion',
        source: modernOcclusion,
        output: 'occlusion',
        inputs: { depth: 'depth', film, ...sizes },
        choice: { features: orthographic ? ['ORTHOGRAPHIC', ...gridFeatures] : gridFeatures },
      }),
    )
  }
  if (picture === 'finished') {
    targets.add('finished', { format: 'rgba8unorm', filter: 'linear' })
    finish.push(
      screenNode(
        finishScreen(
          'colour',
          film,
          settings.edges,
          passes?.outlineSeams,
          ambient !== 'off',
          scaled.length ? gridSizes : undefined,
        ),
      ),
    )
  }
  nativeColour.set(owner, async (phase) => {
    const { width, height } = targets
    const output = owner.renderTexture('native Vintage', { width, height, colour: 'rgba8unorm' })
    const pass = screenPass(renderer)
    const values = screen.slice()
    values[screenOffset.bloomMode] = -1
    values.set([width, height], screenOffset.outputSize)
    try {
      pass.draw(owner.programs.program(vintageScreen, { features }), output.target, {
        picture: targets.get(phase === 'postSolid' ? 'colour' : picture),
        owners: targets.get('owner'),
        settings: values.subarray(0, screenOffset.film),
        film: values.subarray(screenOffset.film),
      })
      return await owner.read(output.texture)
    } finally {
      pass.destroy()
      output.destroy()
    }
  })
  const shadow: RenderNode = {
    name: 'shadow',
    reads: [],
    writes: ['shadow'],
    update({ draws, camera, width, height, photo }) {
      pixelGrid?.set([width, height])
      viewport[2] = width
      viewport[3] = height
      if (finish.length) {
        const { x, y, z } = camera.position3D
        gridSizes?.set([width, height, Math.round(width * scale), Math.round(height * scale)])
        film.set([x, y, z], filmOffset.eye)
        film.set(draws.projection, filmOffset.projection)
      }
      vertexLightRequested.delete(draws)
      cache.begin()
      for (const pool of pools) pool.begin()
      const look = current?.()
      const time = settings.time?.() ?? 0
      weather(
        settings.atmosphere,
        settings.time || photo ? time : look?.seconds,
        photo ? look?.still : look?.grown,
        settings.lessMotion,
      )
      const lights = lighting3D(settings, camera.target3D, time)
      const sun = vintageLightRows.sunDirectionStrength
      clouds?.update(
        settings.atmosphere,
        { x: lights[sun.x]!, y: lights[sun.y]!, z: lights[sun.z]! },
        settings.lessMotion || photo ? 0 : (look?.seconds ?? time),
      )
      const air = environment()
      lights[environmentFlag] = Number(!!air)
      const grid = cache.records(air?.offsets, !air?.immutable)
      const view = lights.slice(vintageLightRows.sunProjection.x, vintageLightRows.sunDirectionStrength.x)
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
        const mode = vertexLightMode(look?.look)
        if (source.features.includes('VERTEX_LAMPS') && !surfaceFeatures.includes('UNLIT')) {
          if (mode === 'lamps' || mode === 'both') surfaceFeatures.push('VERTEX_LAMPS')
          if ((mode === 'painted' || mode === 'both') && inputs.painted) surfaceFeatures.push('PAINTED_LIGHT')
        }
        if (after && source.features.includes('LATE')) surfaceFeatures.push('LATE')
        if (pixelGrid && source.features.includes('PIXEL_GRID')) surfaceFeatures.push('PIXEL_GRID')
        const draw = command.data.slice()
        draw.set(clipTransform(draw, renderer.coordinateSystem))
        const bindings: Record<string, import('@automataframework/core/render').InputValue> = {
          ...inputs,
          ...(pixelGrid && { pixelGrid }),
          draw,
          lights,
          environment: grid,
          shadow: targets.get('shadow'),
        }
        const stencil = command.batch && batchStencil.get(command.batch)
        for (const cull of paneSides(!after && source === vintageScene && draw[mapRows.transmission.x]! > 0)) {
          const program = owner.programs.program(
            source,
            { features: surfaceFeatures },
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
            if (sheetBase(source) === vintageSplat)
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
      const stage = camera.projection.type === 'orthographic'
      const offset = gridOffset3D(draws.projection, width, height)
      const data = screenData3D(settings, time, [screenSize.width, screenSize.height, ...offset], stage)
      for (let channel = 0; channel < 3; channel++) clearColour[channel] = stage ? draws.solid.background[channel]! : 0
      screen.set(data.subarray(0, 36))
      screen[screenOffset.gridWidth] = width
      screen[screenOffset.gridHeight] = height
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
      clouds?.destroy()
      nativeColour.delete(owner)
      cache.destroy()
    },
  }
  return [
    shadow,
    {
      name: 'forward',
      reads: ['shadow'],
      writes: ['colour', 'owner', 'depth'],
      build(context) {
        const result = context.scene({
          name: 'forward',
          scene: solid,
          viewport,
          draws: 'solid',
          outputs: ['owner'],
          clear: clearColour,
        })
        context.scene({ name: 'clear', scene: clear, draws: 'clear', viewport })
        return result
      },
    },
    ...finish,
    lateCards(finish.at(-1)?.name ?? 'forward', picture, late, undefined, viewport),
    screenNode({
      name: 'screen',
      source: passes?.bloomKeys ? retroScreen(passes.bloomKeys) : vintageScreen,
      choice: { features },
      output: 'screen',
      inputs: {
        picture,
        owners: 'owner',
        settings: screen.subarray(0, screenOffset.film),
        film: screen.subarray(screenOffset.film),
      },
    }),
  ]
}
