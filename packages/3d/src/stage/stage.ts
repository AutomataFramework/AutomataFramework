import { loadShards } from './shards/shards.ts'
import { surfaceWeather } from '../look/weather/uniforms.ts'
import { pickViews } from '@automataframework/core'
import { drawnShotFor } from '../cameras/shake.ts'
import { stageView } from './cards/stage.ts'
import { loadMaterials } from '../material-draw/library.ts'
import { cell } from '../look/cell.ts'
import {
  motionLevel,
  type QualityLevel,
  type Stage,
  type View,
  type OpenStage,
  type Rectangle,
  type Shown,
  type Vector3D,
  type Renderer,
  createStats,
  insideView,
  viewOf,
} from '@automataframework/core'
import {
  type Projected,
  focalLength3D,
  matricesForShot,
  type CameraMatrices,
  project,
  projectWithDepth,
} from '../cameras/camera.ts'
import type { Targets } from '../geometry/batches.ts'
import { openView } from './open.ts'
import { batchStore3D } from '../geometry/batches.ts'
import { liveFigures3D } from '../figure-draw/prepare.ts'
import { draws } from '../figure-draw/submit.ts'
import { loadFigureDraws3D } from '../figure-draw/figures.ts'
import { lampAt } from '../motion/motion.ts'
import { commands3D } from '../draw/commands.ts'
import { figureList, frameDraws3D, type FrameDraws } from '../figure-draw/frame.ts'
import { drawing3D } from '../draw/draw.ts'
import type { BuiltScene } from '../draw/list.ts'
import { frameHooks3D, listenFromShot, type FrameHooks } from './frame/listener.ts'
import { selectLook3D } from './pipeline-select/select.ts'
import { loadLooks } from './look/load.ts'
import { plainLook, type LookDefinition, type LookState } from '../look-definition/definition.ts'
import { stageInspection } from './inspect/inspect.ts'
import { stageLook } from './look/look.ts'
import type { FrameView3D, RenderNode, NodeTrace } from '../render-graph/types.ts'
import { look as lookKind, type LookSettings, type LookPreset, type LookChanges } from '../look/appearance-settings.ts'
type ManifestLook = LookChanges & { preset: LookPreset }
type Options = Parameters<OpenStage>[0]
export type StageOptions = Omit<Options, 'manifest'> & {
  manifest: Omit<Options['manifest'], 'look3D'> & { look3D?: string | ManifestLook | undefined }
}
/** Exposes the 3D drawing surface and frame operations. */
export type Stage3D = Omit<Stage, 'view'> & {
  timeUpdate(ms: number): void
  view(): Shown & { uncovered: View }
  look3D(): LookSettings
  setLook3D(change: string | LookChanges): void
  look(name?: string): LookSettings
  /** Set a capture's atmosphere and optional puddle growth. Omit growth for settled rain or dry ground. */
  setWeather(id: string, strength?: number, grown?: number): void
  setLook(change: string | LookChanges): void
  lowered(): readonly import('../look-definition/definition.ts').LoweredPass[]
  trace3D(): readonly NodeTrace[]
  readScreen3D(): Promise<Uint8Array>
  readTargets(): Promise<Targets>
  quality(level: 1 | 2 | 3): void
  quality3D(): 1 | 2 | 3
  /** Install a renderer-owned node before all scene draws. */
  addFigureNode?(
    node: RenderNode,
    lowered: () => readonly import('../look/adapter.ts').LoweredPass[],
  ): {
    owner: import('@automataframework/core').RenderType<'owner'>
    quality(): QualityLevel
    wind(): { direction: number; speed: number }
  }
  project3D(point: Vector3D): Projected
  readTargets3D(): Promise<Targets>
  gpuBytes3D(): number
  rendererName3D(): 'webgpu' | 'webgl2'
  release(): void
}
export type Surface = Stage3D & {
  projection?: import('../cameras/camera.ts').CameraOverride
  views: {
    owner: import('@automataframework/core').RenderType<'owner'>
    planar: Awaited<ReturnType<typeof openView>>['graph']['planar']
    pipelines: ReturnType<typeof selectLook3D>
    list(matrix: CameraMatrices['toPicture'], count: (name: string) => void): FrameView3D['draws']
    tail: RenderNode[]
    filters: readonly import('@automataframework/core').ScreenFilter[]
    now: () => number
  }
  begin(): void
  prepareLights: ReturnType<typeof stageView>['lights']
  present(): void
  shutdown(): void
}
export async function openSurface3D(
  renderer: Renderer,
  options: StageOptions,
  {
    looks = [],
    nodes = [],
    filters = [],
    photoCamera,
    light,
    shaders = [],
    globalUniforms = {},
    look: initial,
    appearance,
    scene = null,
    hooks,
    beforeDraw3D,
    now = renderer.now ?? (() => renderer.milliseconds),
  }: {
    appearance?: import('../look/adapter.ts').Appearance
    look?: string | LookSettings
    beforeDraw3D?(draws: FrameDraws, renderer: Renderer): void
    looks?: readonly LookDefinition[]
    globalUniforms?: Readonly<Record<string, import('@automataframework/core').GlobalUniformType>>
    shaders?: readonly import('@automataframework/core').ShaderModule[]
    filters?: readonly import('@automataframework/core').ScreenFilter[]
    photoCamera?: import('../cameras/drawing/prepare.ts').PhotoCameraProvider
    nodes?: readonly RenderNode[]
    light?: import('../light/field.ts').LightField
    scene?: BuiltScene | null
    hooks?: Partial<FrameHooks>
    now?: () => number
  } = {},
  stage = {} as Surface & { scene?: import('../scene/resolve.ts').ResolvedScene; sceneId?: string },
): Promise<Surface> {
  const own = renderer.shared(commands3D).own
  const shardKey = Symbol.for('@automataframework/3d/shards')
  const shards = await loadShards(renderer, scene, stage)
  const { parent, manifest } = options
  const { look3D: initialLook, ...assets } = manifest
  const { size, grows = 'both' } = assets
  const [width, height] = size
  const canvas = options.canvas ?? document.createElement('canvas')
  const requested = new URLSearchParams(globalThis.location?.search).get('look')
  let selected = initial ?? initialLook
  if (typeof selected === 'object' && 'preset' in selected) {
    selected = lookKind.schema.parse(
      lookKind.fromLegacy!({ format: 1, kind: 'look3D', id: selected.preset, ...selected }),
    )
  }
  const extra = ['plain', 'automata'].filter((name) => !looks.some((item) => item.name === name))
  const available = [...looks, ...extra.map((name) => plainLook(name))]
  const view3D = await openView(canvas, nodes, now, filters, renderer, !!photoCamera)
  const { owner, graph, warm, release: releaseView } = view3D
  const states = new Map<LookDefinition, LookState>()
  const backend = batchStore3D()
  const { begin, drawing, list: batches, load, parts } = drawing3D(renderer, backend)
  const figures = figureList(batches)
  try {
    for (const [name, type] of Object.entries(globalUniforms)) owner.globalUniforms.declare(name, type)
    await loadLooks(states, available, owner, graph.controls, light, scene, options.read, assets, parts, stage.sceneId)
    const definitions = await loadMaterials(
      owner,
      { manifest: assets, read: options.read },
      shaders as readonly import('@automataframework/core/render').ShaderSource[],
    )
    await load(await loadFigureDraws3D(backend, { ...options, manifest: assets }, own), definitions)
    const lighting = [...new Set(available.flatMap((item) => states.get(item)?.sources ?? []))]
    if (lighting.length) surfaceWeather(owner)()
    await warm(
      owner,
      renderer,
      lighting,
      shaders as readonly import('@automataframework/core/render').ShaderSource[],
      drawing.shading,
      drawing.sprites.map((sprite) => ({
        ...sprite,
        shading: sprite.shading ?? (sprite.material ? (definitions?.get(sprite.material)?.shading ?? 'lit') : 'unlit'),
      })),
    )
  } catch (error) {
    releaseView()
    throw error
  }
  const pipelines = selectLook3D(available, states, requested || selected || 'automata', appearance, owner.gpu, looks)
  const inspection = stageInspection(owner, graph, backend, pipelines)
  const { activeLevel, controls } = stageLook(stage, available, pipelines, drawing, inspection.lowered, sync, () =>
    fit(...box),
  )
  let prior = ''
  function sync() {
    const desired = activeLevel()
    const key = pipelines.current() + desired
    const state = pipelines.state()
    if (prior !== key) {
      state?.activate?.(desired, owner.gpu.api === 'webgpu', now)
      prior = key
    }
    const level = state?.activeQuality?.() ?? desired
    pipelines.frame(level, !!motionLevel(renderer))
    graph.sync(pipelines, level)
  }
  sync()
  const passes = frameHooks3D(hooks)
  own.parts.set(shardKey, shards)
  const live = liveFigures3D(own, backend, draws(own))
  const counter = createStats(now)
  if (!options.canvas) {
    canvas.style.position = 'absolute'
    parent.append(canvas)
  }
  canvas.style.touchAction = 'none'
  let shown: Shown
  let cap = Infinity
  let ratio = 1
  let box: Parameters<Stage['fit']>
  let clearBox: Rectangle | undefined
  function fit(across: number, down: number, keep?: Rectangle) {
    box = [across, down, keep]
    const area = { width: across, height: down }
    shown = viewOf({ size, grows, box: area, keep: keep ?? { ...area, left: 0, top: 0 }, wholeSteps: false })
    const at = shown.canvas
    const device = globalThis.devicePixelRatio || 1
    const grid = pipelines.current() === 'automata'
    ratio = grid
      ? device / cell(shown.scale * height * device)
      : Math.min(pipelines.pixelRatio(activeLevel()) ?? cap, device)
    const pixels = grid ? Math.ceil : Math.round
    const columns = Math.max(1, pixels(at.width * ratio))
    const rows = Math.max(1, pixels(at.height * ratio))
    sync()
    graph.controls.resize(columns, rows)
    if (grid) {
      at.width = columns / ratio
      at.height = rows / ratio
      shown.view.right = shown.view.left + at.width / shown.scale
      shown.view.bottom = shown.view.top + at.height / shown.scale
    }
    if (!canvas.style.imageRendering) canvas.style.imageRendering = grid ? 'pixelated' : 'auto'
    if (!options.canvas) Object.assign(canvas.style, { left: at.left + 'px', top: at.top + 'px' })
    Object.assign(canvas.style, { width: at.width + 'px', height: at.height + 'px' })
  }
  fit(width, height)
  let view = shown!.view
  let matrix: CameraMatrices | undefined
  let focalLength = 0
  const middle = { x: width / 2, y: height / 2, visible: false }
  let start = 0
  let released = false
  const cards = stageView(renderer, pipelines)
  const list: Surface['views']['list'] = (...args) => Object.assign(figures(...args), { scene: cards.scene() })
  Object.assign(stage, {
    ...inspection,
    ...controls,
    canvas,
    views: { owner, list, pipelines, planar: graph.planar, tail: graph.tail, filters, now },
    fit,
    shakesItself: () => true,
    project3D: (point) => (matrix ? project(matrix, view, point) : { ...middle }),
    background: () => drawing.background,
    stats: counter.stats,
    timeUpdate: (ms) => counter.time('updateMs', ms),
    view: () => structuredClone({ ...shown, uncovered: insideView(shown, clearBox) }),
    setUncoveredArea(next) {
      clearBox = next && { ...next }
    },
    resolution: () => shown.scale * ratio,
    limitPixelRatio(next) {
      cap = next
      fit(...box)
    },
    visibleArea() {
      const { origin, canvas: at, scale } = shown
      const across = canvas.width / at.width,
        down = canvas.height / at.height
      return {
        left: (origin[0] - at.left) * across,
        top: (origin[1] - at.top) * down,
        width: width * scale * across,
        height: height * scale * down,
      }
    },
    toPage: (place) => {
      const projected = 'z' in place && matrix ? projectWithDepth(matrix, view, place) : undefined
      const point = projected ?? ('z' in place ? middle : { x: place.x, y: place.y, visible: true })
      const { x, y, visible } = point
      const at = parent.getBoundingClientRect()
      return {
        x: at.left + shown.origin[0] + x * shown.scale,
        y: at.top + shown.origin[1] + y * shown.scale,
        visible,
        ...(projected?.visible && {
          pixelsPerUnit:
            (focalLength * shown.scale) / (matrix?.projection.type === 'orthographic' ? 1 : projected.distance),
        }),
      }
    },
    pointAt(x, y) {
      const at = canvas.getBoundingClientRect()
      return [
        (x - at.left + shown.canvas.left - shown.origin[0]) / shown.scale,
        (y - at.top + shown.canvas.top - shown.origin[1]) / shown.scale,
      ]
    },
    begin() {
      start = now()
      pipelines.clock.advance(renderer.milliseconds / 1000)
      pipelines.state()?.begin?.()
      sync()
      begin()
    },
    prepareLights(simulation, room) {
      pipelines.state()?.prepareLights?.((lamp) => lampAt(renderer, lamp))
      cards.lights(simulation, room)
    },
    present() {
      listenFromShot(renderer, drawing.shot)
      const submitted = now()
      counter.time('drawMs', submitted - start)
      view = shown.view
      const card = cards.prepare()
      const override = card ?? stage.projection?.(drawing.shot, size, view)
      const shot = override?.shot ?? drawing.shot
      cards.stageLights(shot.target3D)
      const drawnShot = drawnShotFor(renderer, shot, size, {
        view,
        card: card !== undefined,
        photo: drawing.rig?.photo !== undefined,
      })
      const camera = matricesForShot(drawnShot, size, view)
      matrix =
        override && drawnShot === shot
          ? { ...camera, toPicture: override.matrix, projection: override.projection }
          : camera
      const lens = matrix.projection
      focalLength = lens.type === 'orthographic' ? height / lens.height : focalLength3D(height, lens.fieldOfView)
      const frame = list(matrix.toPicture, counter.count)
      beforeDraw3D?.(frameDraws3D(own, frame, drawnShot), renderer)
      live.flush()
      pipelines.state()?.contacts?.(drawing.contactPools)
      const pick = graph.draw(frame, drawnShot, passes, override?.projection, cards.compose, drawing.rig?.photo)
      if (pick) {
        const picks = pickViews(renderer)
        picks.canvas = canvas
        picks.main.view = pick
      }
      canvas.style.imageRendering = pipelines.current() === 'automata' ? 'pixelated' : 'auto'
      counter.time('renderMs', now() - submitted)
      counter.frameDone()
      cards.finish?.()
    },
    shutdown() {
      graph.shutdown()
      owner.targets.forget()
      for (const state of new Set(states.values())) state.shutdown?.()
    },
    release() {
      if (released) return
      released = true
      own.parts.delete(shardKey)
      live.close()
      graph.controls.close()
      for (const node of [...graph.head, ...nodes]) node.destroy?.()
      for (const state of new Set(states.values())) state.destroy?.()
      releaseView()
      if (!options.canvas) canvas.remove()
    },
  } satisfies Surface)
  return stage
}
