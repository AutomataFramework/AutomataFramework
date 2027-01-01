import { beginDeformation } from '../figure-draw/deform/deformers.ts'
import { photoActions, resolvePhotoRig } from '../camera-rig/photo.ts'
import type { CameraRig } from '../camera-content/requests.ts'
import type { PhotoCamera } from '../cameras/photo/photo.ts'
import { swayState } from '../cameras/sway/state.ts'
import { drawnRig, prepareRig } from '../cameras/drawing/prepare.ts'
import type { CameraQuery } from '../cameras/drawing/frame.ts'
import { cameraState3D, cameraDirector3D, cameraBlendTicks3D } from '../camera-rig/rig.ts'
import { path3D } from '../camera-content/path.ts'
import { sprite3D } from '../scene/sprite-entity.ts'
import { attachedTo3D, heldSocket3D, followSockets3D } from '../figure-content/sockets.ts'
import { rig } from '../rig/rig.ts'
import { enablePoses } from '../figure-draw/preview.ts'
import { pose, clips } from '../rig/pose.ts'
import {
  picking,
  clipPictures2D,
  stepClips2D,
  coreKinds,
  sceneActions,
  sceneLighting,
  feelParticles,
  particlesAt3D,
  createAssetServer,
  loadAssetBundle,
  group,
  gameTick,
  rendererShared,
  stageCards2D,
  type ContentKind,
  type Module,
  type Renderer,
  type RendererKey,
  type SimulationView,
  type ShaderModule,
} from '@automataframework/core'
import { commands3D, drawScene, drawBox, queue } from '../draw/commands.ts'
import { camerasKind } from '../camera-content/settings.ts'
import { beginClips3D, stepClips3D } from '../animation/animation.ts'
import { motionKinds3D } from '../figure-content/motion.ts'
import { figureKinds } from '../figure-content/schema.ts'
import { effectKinds } from '../effects/schema.ts'
import { builtScene } from '../light/built-scene.ts'
import { sceneFiles3D } from '../scene-loading/load.ts'
import { cameraComponents } from '../cameras/targets.ts'
import { prefabKind, prop, blueprint, material } from '../scene/schema-entry.ts'
import { sectorsKinds } from '../scene/sectors/sectors.ts'
import type { ResolvedScene } from '../scene/resolve.ts'
import { loadEnvironments } from '../scene-loading/environment.ts'
import { readAppearance } from '../look/read.ts'
import { look as lookKind, atmosphere } from '../look/appearance-settings.ts'
import { scene3D } from './scene.ts'
import { sceneSubjects3D } from './subjects.ts'
import { definitionOf, type LookDefinition } from '../look-definition/definition.ts'
import { faceFromRig } from '../stage/frame/listener.ts'
import type { Surface, Stage3D } from '../stage/stage.ts'
import type { FrameDraws } from '../figure-draw/frame.ts'

/** Configures 3D rendering and scene integration. */
export type ModuleOptions3D<Source extends ShaderModule = ShaderModule> = {
  looks: readonly LookDefinition[]
  filters?: readonly import('@automataframework/core').ScreenFilter[]
  nodes?: readonly import('../render-graph/types.ts').RenderNode[]
  globalUniforms?: Readonly<Record<string, import('@automataframework/core').GlobalUniformType>>
  shaders?: readonly Source[]
  scene?: string
  look?: string
  cameraQuery3D?: CameraQuery
  /** Supply the open photo while its request wins, using the frame clock in milliseconds. */
  photoCamera?(rig: CameraRig, milliseconds: number): PhotoCamera | undefined
  beforeDraw3D?(draws: FrameDraws, renderer: Renderer): void
}
/** Names the rendering stage used for 3D draws. */
export type Render = Stage3D
type Opened = Surface & { scene?: ResolvedScene }
/** The renderer key for accessing the 3D stage and its active look. */
export const render: RendererKey<Render> = rendererShared<Render>('render3D', {
  create: () => ({}) as Render,
  shutdown: (stage) => (stage as Partial<Opened>).shutdown?.(),
  stop: (stage) => stage.release?.(),
})

/**
 * Sets a named shader uniform shared across draws.
 * @param renderer - Renderer for the current view.
 * @param name - Uniform name.
 * @param value - Shader input to store.
 */
export function setGlobalUniform(renderer: Renderer, name: string, value: number | readonly number[]) {
  const stage = renderer.shared(render) as Opened
  stage.views.owner.globalUniforms.set(name, value)
}

const kinds: readonly ContentKind[] = Object.freeze([
  figureKinds.figure3D,
  ...Object.values(motionKinds3D),
  scene3D,
  prefabKind({ components: cameraComponents }),
  prop,
  blueprint,
  material,
  lookKind,
  atmosphere,
  effectKinds.effects3D,
  coreKinds.emitter,
  camerasKind,
  path3D,
  ...Object.entries(sectorsKinds).map(([name, schema]) => ({ name, schema, format: 1, path: 'content' })),
])

type Reader = NonNullable<Renderer['read']>
type Manifest = NonNullable<Renderer['manifest']>
async function readScene(manifest: Manifest, read: Reader, id: string) {
  const assets = createAssetServer({
    manifest,
    read: async (path) => new Uint8Array(await (await read(path)).arrayBuffer()),
  })
  try {
    if (manifest.content.some((entry) => entry.id === id && entry.kind === 'scene3D')) {
      // The stage loads the renderer's model list once and prepares its GPU resources.
      const { content } = await loadAssetBundle(assets, id, async (files) => ({
        content: await sceneFiles3D(files, id),
      }))
      return { content }
    }
    const { built, light } = await loadAssetBundle(assets, id, (files) => builtScene(files, id))
    return { built, light }
  } finally {
    assets.destroy()
  }
}

/**
 * Opacity by owner for custom draws that bypass automatic scene submission.
 * @param renderer - Renderer for the current view.
 */
export function drawnCameraFades(renderer: Renderer): Readonly<Record<string, number>> {
  const drawing = renderer.shared(commands3D)
  return drawing.rig?.shot === drawing.shot ? drawing.rig.fades : {}
}

type Subjects = ReturnType<typeof sceneSubjects3D>
function begin(simulation: SimulationView, renderer: Renderer, options: ModuleOptions3D, subjects?: Subjects) {
  const stage = renderer.shared(render) as Opened
  stage.begin()
  faceFromRig(simulation, renderer)
  const weather = simulation.shared(sceneLighting).weather
  if (weather) stage.views.pipelines.setWeather(weather.id, weather.strength)
  for (const { file, time, impact } of feelParticles(renderer)) {
    const origin = impact.position3D
    if (!origin) continue
    for (const { position3D, size, colour } of particlesAt3D(file, time))
      drawBox(renderer, {
        material: file.material,
        color: colour,
        scale3D: { x: size, y: size, z: size },
        position3D: { x: origin.x + position3D.x, y: origin.y + position3D.y, z: origin.z + position3D.z },
      })
  }
  const scene = subjects?.movedScene(simulation) ?? stage.scene
  const drawing = renderer.shared(commands3D)
  const prepared = prepareRig(simulation, renderer, scene, options.cameraQuery3D, options.photoCamera)
  drawing.rig = prepared
  if (prepared) drawing.shot = prepared.shot
  if (stage.scene && scene) drawScene(renderer, scene, prepared && { fade: prepared.fades })
  drawEntities3D(simulation, renderer)
}

export function drawEntities3D(
  simulation: SimulationView | import('@automataframework/core').Simulation,
  renderer: Renderer,
) {
  for (const entity of simulation.query(sprite3D)) {
    const sprite = entity.get(sprite3D)!
    for (const picture of clipPictures2D(simulation, entity, sprite.picture, renderer))
      queue(renderer, { picture, sprite: { ...sprite }, entity }, sprite)
  }
}

/** Register the 3D stage and the looks a player can switch between.
 * @param options - Looks, scene and render graph settings.
 * @example `module3D({ looks: [plainLook()] })`
 */
export function module3D<Source extends ShaderModule = ShaderModule>(
  options: ModuleOptions3D<Source>,
): Module & { readonly shaders: readonly Source[] } {
  const shaders = options.shaders ?? []
  const names = shaders.map((source) => source.name)
  const subjects = options.scene === undefined ? undefined : sceneSubjects3D(options.scene)
  return {
    name: '3d',
    camera3D: { ...cameraDirector3D, blendTicks: cameraBlendTicks3D },
    after: ['2d'],
    shaders,
    offers: { shaders: names },
    build(engine) {
      if (!options.looks.length) throw Error('Give module3D at least one look.')
      engine
        .kinds(
          ...kinds,
          coreKinds.clip2D,
          coreKinds.animation2D,
          coreKinds.palette,
          coreKinds.pipelines,
          coreKinds.shader,
        )
        .traits(sprite3D, rig, pose, clips, attachedTo3D, heldSocket3D)
        .actions(...sceneActions, ...photoActions)
        .shared(
          picking,
          sceneLighting,
          render,
          commands3D,
          cameraState3D,
          drawnRig,
          swayState,
          ...(subjects?.keys ?? []),
        )
        .subjects(...(subjects ? [subjects.finder] : []))
        .systems({
          onTick: [
            group('resolve photo camera', [resolvePhotoRig], { phase: 'late' }),
            group('begin clips 3D', [beginClips3D], { phase: 'input' }),
            ...(subjects ? [group('gameplay 3D', [subjects.tick], { phase: 'late' as const })] : []),
            group(
              'step clips 3D',
              [
                (simulation) => {
                  if (!simulation.plan.moduleNames.includes('2d')) stepClips2D(simulation)
                },
                stepClips3D,
              ],
              { phase: 'late' },
            ),
            group('follow sockets 3D', [followSockets3D], { phase: 'late', after: ['step clips 3D'] }),
          ],
          onPrepare: [
            group(
              'begin 3D',
              [
                (simulation, renderer) => {
                  beginDeformation(engine, renderer, gameTick(simulation), simulation)
                  begin(simulation, renderer, options, subjects)
                },
              ],
              {
                before: ['*'],
              },
            ),
            group(
              'place lights 3D',
              [
                (simulation, renderer) => {
                  const stage = renderer.shared(render) as Opened
                  stage.prepareLights(simulation, subjects?.movedScene(simulation) ?? stage.scene)
                },
              ],
              { after: ['*'] },
            ),
          ],
          onDraw: [
            group('present 3D', [(renderer) => (renderer.shared(render) as Opened).present()], { after: ['*'] }),
          ],
        })
    },
    async openRenderer(renderer) {
      if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) enablePoses(renderer)
      const { manifest, read, parent } = renderer
      const cards = renderer.plan.moduleNames.includes('2d') ? renderer.shared(stageCards2D) : undefined
      const canvas = cards?.stage?.canvas ?? renderer.canvas
      if (!manifest || !read) throw Error('Opening module3D needs a manifest and a file reader.')
      const drawing = renderer.shared(commands3D)
      const stage = renderer.shared(render) as Opened
      const { openSurface3D } = await import('../stage/stage.ts')
      const room = options.scene ? await readScene(manifest, read, options.scene) : undefined
      if (room?.content) {
        Object.assign(stage, { scene: room.content, sceneId: options.scene })
        for (const item of room.content.objects) {
          const sprite = item.components?.sprite3D as import('@automataframework/core').QuadOptions | undefined
          if (sprite) drawing.sprites.push(sprite)
          const finish = item.components
            ?.material3D as import('../effects/lighting.ts').EffectComponents3D['material3D']
          if (finish?.shading) drawing.shading.add(finish.shading)
        }
      }
      const scene = room?.built ?? options.looks.map(definitionOf).find((item) => item?.scene)?.scene
      const appearance = await readAppearance(manifest, read)
      const filters = await Promise.all(
        [...(options.filters ?? []), ...(cards?.filters ?? [])].map((filter) =>
          filter.open ? filter.open(manifest, read) : filter,
        ),
      )
      const look = options.look ?? manifest.look3D ?? options.looks[0]!.name
      await openSurface3D(
        renderer,
        { parent, manifest, read, pixelArt: false, ...(canvas && { canvas }) },
        {
          ...options,
          shaders: [...(options.shaders ?? []), ...(cards?.shaders ?? [])],
          filters,
          ...(room?.light && { light: room.light }),
          scene: scene ?? null,
          look,
          appearance,
        },
        stage,
      )
      await loadEnvironments(stage, appearance.atmospheres, manifest, read)
      const { installViews } = await import('../views/view.ts')
      installViews(stage, renderer)
      if (cards?.stage) {
        const { fit, limitPixelRatio } = cards.stage
        Object.assign(cards.stage, {
          looks: stage.looks,
          stats: stage.stats,
          fit(...box: Parameters<typeof fit>) {
            fit(...box)
            stage.fit(...box)
          },
          limitPixelRatio(cap: number) {
            limitPixelRatio(cap)
            stage.limitPixelRatio(cap)
          },
        })
      }
      renderer.setStage?.(cards?.stage ?? stage, stage.timeUpdate)
    },
  }
}
