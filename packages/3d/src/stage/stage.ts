import { pickViews } from '@automataframework/core'
import { stageView } from './cards/stage.ts'
import { loadMaterials } from '../material-draw/library.ts'
import { cell3D } from '../look/cell.ts'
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
  type Projected3D,
  focalLength3D,
  matricesForShot,
  type CameraMatrices3D,
  project3D,
  projectWithDepth3D,
} from '../cameras/camera.ts'
import type { Targets3D } from '../geometry/batches.ts'
import { openView } from './open.ts'
import { batchStore3D } from '../geometry/batches.ts'

import { liveFigures3D } from '../figure-draw/prepare.ts'
import { draws } from '../figure-draw/submit.ts'
import { loadFigureDraws3D } from '../figure-draw/figures.ts'
import { lampAt } from '../motion/motion.ts'
import { commands3D } from '../draw/commands.ts'
import { frameDraws3D, type FrameDraws3D } from '../figure-draw/frame.ts'
import { drawing3D } from '../draw/draw.ts'
import type { BuiltScene3D } from '../draw/list.ts'
import { frameHooks3D, listenFromShot3D, type FrameHooks3D } from './listener.ts'
import { selectLook3D } from './pipelines/select.ts'
import { definitionOf, plainLook3D, type LookDefinition3D, type LookState } from '../look-definition/definition.ts'
import type { RenderNode3D, NodeTrace3D } from '../render-graph/types.ts'
import {
  look3D as lookKind,
  type LookSettings3D,
  type LookPreset3D,
  type LookChanges3D,
} from '../look/appearance-settings.ts'
type ManifestLook = LookChanges3D & { preset: LookPreset3D }
type Options = Parameters<OpenStage>[0]
export type StageOptions = Omit<Options, 'manifest'> & {
  manifest: Omit<Options['manifest'], 'look3D'> & { look3D?: string | ManifestLook | undefined }
}
export type Stage3D = Omit<Stage, 'view'> & {
  timeUpdate(ms: number): void
  view(): Shown & { uncovered: View }
  look3D(): LookSettings3D
  setLook3D(change: string | LookChanges3D): void
  look(name?: string): LookSettings3D
  setWeather(id: string, strength?: number): void
  setLook(change: string | LookChanges3D): void
  lowered(): readonly import('../look-definition/definition.ts').LoweredPass3D[]
  trace3D(): readonly NodeTrace3D[]
  readScreen3D(): Promise<Uint8Array>
  readTargets(): Promise<Targets3D>
  quality(level: 1 | 2 | 3): void
  quality3D(): 1 | 2 | 3
  project3D(point: Vector3D): Projected3D
  readTargets3D(): Promise<Targets3D>
  gpuBytes3D(): number
  rendererName3D(): 'webgpu' | 'webgl2'
  release(): void
}
export type Surface3D = Stage3D & {
  projection?: import('../cameras/camera.ts').CameraOverride
  views: {
    owner: import('@automataframework/core').RenderType<'owner'>
    pipelines: ReturnType<typeof selectLook3D>
    list(matrix: CameraMatrices3D['toPicture'], count: (name: string) => void): import('../draw/list.ts').DrawList3D
    tail: RenderNode3D[]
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
    appearance?: import('../look/adapter.ts').Appearance3D
    look?: string | LookSettings3D
    beforeDraw3D?(draws: FrameDraws3D, renderer: Renderer): void
    looks?: readonly LookDefinition3D[]
    globalUniforms?: Readonly<Record<string, import('@automataframework/core').GlobalUniformType>>
    shaders?: readonly import('@automataframework/core').ShaderModule[]
    filters?: readonly import('@automataframework/core').ScreenFilter[]
    nodes?: readonly RenderNode3D[]
    light?: import('../light/field.ts').LightField3D
    scene?: BuiltScene3D | null
    hooks?: Partial<FrameHooks3D>
    now?: () => number
  } = {},
  stage = {} as Surface3D,
): Promise<Surface3D> {
  const own = renderer.shared(commands3D).own
  const { parent, manifest } = options
  const { look3D, ...assets } = manifest
  const { size, grows = 'both' } = assets
  const [width, height] = size
  const canvas = options.canvas ?? document.createElement('canvas')
  const requested = new URLSearchParams(globalThis.location?.search).get('look')
  let selected = initial ?? look3D
  if (typeof selected === 'object' && 'preset' in selected) {
    selected = lookKind.schema.parse(
      lookKind.fromLegacy!({ format: 1, kind: 'look3D', id: selected.preset, ...selected }),
    )
  }
  const available = [
    ...looks,
    ...['plain', 'automata']
      .filter((name) => !looks.some((item) => item.name === name))
      .map((name) => plainLook3D(name)),
  ]
  const {
    owner,
    graph,
    warm,
    release: releaseView,
  } = await openView(canvas, nodes, now, filters, () => motionLevel(renderer))
  const states = new Map<LookDefinition3D, LookState>()
  const backend = batchStore3D()
  const { begin, drawing, list, load } = drawing3D(renderer, backend)
  try {
    for (const [name, type] of Object.entries(globalUniforms)) owner.globalUniforms.declare(name, type)
    await Promise.all(
      available.map(async (look) => {
        const state = await definitionOf(look)?.load(owner, graph.controls, scene)
        if (!state) return
        states.set(look, state)
        if (light) await state.environment?.(light)
        await state.prepare?.(scene)
      }),
    )
    const definitions = await loadMaterials(
      owner,
      { manifest: assets, read: options.read },
      shaders as readonly import('@automataframework/core/render').ShaderSource[],
    )
    await load(await loadFigureDraws3D(backend, { ...options, manifest: assets }, own), definitions)
    await warm(
      owner,
      renderer,
      available.flatMap((item) => states.get(item)?.sources ?? []),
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
  let ultra = false
  const activeLevel = (): QualityLevel =>
    ultra ? 'ultra' : drawing.quality === 1 ? 'low' : drawing.quality === 2 ? 'medium' : 'high'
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
      ? device / cell3D(shown.scale * height * device)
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
  function refreshLevel(change: () => void) {
    const before = pipelines.pixelRatio(activeLevel())
    change()
    sync()
    if (before !== pipelines.pixelRatio(activeLevel())) fit(...box)
  }
  fit(width, height)
  let view = shown!.view
  let matrix: CameraMatrices3D | undefined
  let focalLength = 0
  const middle = { x: width / 2, y: height / 2, visible: false }
  const rendererName = () => owner.gpu.api
  let start = 0
  let released = false
  const cards = stageView(renderer, pipelines)
  const lowered = () => [
    ...pipelines.lowered(),
    ...graph.trace().flatMap(({ node, reason }) => (reason ? [{ pass: node, from: true, to: false, reason }] : [])),
  ]
  Object.assign(stage, {
    lowered,
    canvas,
    views: { owner, list, pipelines, tail: graph.tail, filters, now },
    fit,
    rendererName,
    pipelines: owner.programs.seen,
    rendererName3D: rendererName,
    gpuBytes3D: () => graph.controls.bytes() + backend.bytes(),
    looks: {
      names: () => [...new Set(available.map((entry) => entry.name))],
      current: pipelines.current,
      choose: (name) => {
        if (name !== pipelines.current()) stage.look(name)
      },
      qualities: pipelines.qualities,
      lowered: () => lowered().map((entry) => Object.assign({ setting: entry.pass }, entry)),
      setQuality: (level) => {
        stage.quality(level === 'low' ? 1 : level === 'medium' ? 2 : 3)
        if (level === 'ultra')
          refreshLevel(() => {
            ultra = true
          })
      },
    },
    look(name) {
      if (name !== undefined) stage.setLook(name)
      return pipelines.look3D()
    },
    setWeather: (id, strength = 1) => pipelines.setWeather(id, strength),
    setLook(change) {
      stage.setLook3D(change)
    },
    readTargets: graph.read,
    trace3D: graph.trace,
    readScreen3D: graph.readScreen,
    look3D: pipelines.look3D,
    setLook3D(change) {
      const wasGrid = pipelines.current() === 'automata'
      const before = pipelines.look3D()
      pipelines.setLook3D(change)
      sync()
      const after = pipelines.look3D()
      if (
        wasGrid !== (pipelines.current() === 'automata') ||
        before.gridLines !== after.gridLines ||
        before.passes[activeLevel()].pixelRatio !== after.passes[activeLevel()].pixelRatio
      )
        fit(...box)
    },
    shakesItself: () => !!motionLevel(renderer) || drawing.rig?.shot === drawing.shot,
    readTargets3D: graph.read,
    project3D: (point) => (matrix ? project3D(matrix, view, point) : { ...middle }),
    background: () => drawing.background,
    stats: counter.stats,
    timeUpdate: (ms) => counter.time('updateMs', ms),
    view: () => structuredClone({ ...shown, uncovered: insideView(shown, clearBox) }),
    setUncoveredArea(next) {
      clearBox = next && { ...next }
    },
    resolution: () => shown.scale * ratio,
    quality(level) {
      refreshLevel(() => {
        ultra = false
        drawing.quality = level
      })
    },
    quality3D: () => drawing.quality,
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
      const projected = 'z' in place && matrix ? projectWithDepth3D(matrix, view, place) : undefined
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
      pipelines.state()?.begin?.()
      sync()
      begin()
    },
    prepareLights(simulation, room) {
      pipelines.state()?.prepareLights?.((lamp) => lampAt(renderer, lamp))
      cards.lights(simulation, room)
    },
    present() {
      listenFromShot3D(renderer, drawing.shot)
      const submitted = now()
      counter.time('drawMs', submitted - start)
      view = shown.view
      const override = cards.prepare() ?? stage.projection?.(drawing.shot, size, view)
      const shot = override?.shot ?? drawing.shot
      const camera = matricesForShot(shot, size, view)
      matrix = override ? { ...camera, toPicture: override.matrix, projection: override.projection } : camera
      const lens = matrix.projection
      focalLength = lens.type === 'orthographic' ? height / lens.height : focalLength3D(height, lens.fieldOfView)
      const frame = list(matrix.toPicture, counter.count)
      beforeDraw3D?.(frameDraws3D(own, frame, shot), renderer)
      live.flush()
      pipelines.state()?.contacts?.(drawing.contactPools)
      const pick = graph.draw(frame, shot, passes, override?.projection, cards.compose)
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
      for (const state of states.values()) state.shutdown?.()
    },
    release() {
      if (released) return
      released = true
      live.close()
      graph.controls.close()
      for (const node of nodes) node.destroy?.()
      for (const state of states.values()) state.destroy?.()
      releaseView()
      if (!options.canvas) canvas.remove()
    },
  } satisfies Surface3D)
  return stage
}
