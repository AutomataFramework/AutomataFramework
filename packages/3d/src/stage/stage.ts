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
import { type Projected3D, focalLength3D, projection3D, project3D, projectWithDepth3D } from '../cameras/camera.ts'
import type { Targets3D } from '../gpu/backend.ts'
import { openBackend3D } from './open.ts'
import { liveFigures3D } from '../figure-draw/prepare.ts'
import { draws } from '../figure-draw/submit.ts'
import { loadFigureDraws3D } from '../figure-draw/figures.ts'
import { lampAt } from '../motion/motion.ts'
import { commands3D } from '../draw/commands.ts'
import { frameDraws3D, type FrameDraws3D } from './frame.ts'
import { drawing3D } from '../draw/draw.ts'
import type { BuiltScene3D } from '../draw/list.ts'
import { frameHooks3D, listenFromShot3D, type FrameHooks3D } from './listener.ts'
import { cell3D, type Look3D } from '../look/look.ts'
import { selectPipeline3D, type FramePipeline3D } from './pipeline.ts'
import { plainLook3D } from '../look/plain.ts'
import { automataLook3D } from '../look/automata.ts'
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
  readTargets(): Promise<Targets3D>
  quality(level: 1 | 2 | 3): void
  quality3D(): 1 | 2 | 3
  project3D(point: Vector3D): Projected3D
  readTargets3D(): Promise<Targets3D>
  gpuBytes3D(): number
  rendererName3D(): 'webgpu' | 'webgl2'
  release(): void
}
export type Surface3D = Stage3D & { begin(): void; prepareLights(): void; present(): void; shutdown(): void }
export async function openSurface3D(
  renderer: Renderer,
  options: StageOptions,
  {
    looks = [],
    look: initial,
    appearance,
    scene = null,
    hooks,
    beforeDraw3D,
    now = renderer.now ?? (() => renderer.milliseconds),
  }: {
    appearance?: import('./adapter.ts').Appearance3D
    look?: string | LookSettings3D
    beforeDraw3D?(draws: FrameDraws3D, renderer: Renderer): void
    looks?: readonly (Look3D | FramePipeline3D)[]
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
  const pipelines = selectPipeline3D([...looks, automataLook3D, plainLook3D], requested || selected, appearance)
  await Promise.all(looks.map((look) => 'prepare' in look && look.prepare?.(scene)))
  const backend = await openBackend3D(canvas)
  const { begin, drawing, list, load } = drawing3D(renderer, backend)
  let ultra = false
  let automatic: QualityLevel | undefined
  const activeLevel = (): QualityLevel =>
    ultra ? 'ultra' : (automatic ?? (drawing.quality === 1 ? 'low' : drawing.quality === 2 ? 'medium' : 'high'))
  const sync = () => pipelines.frame(activeLevel(), !!motionLevel(renderer))
  sync()
  const passes = frameHooks3D(hooks)
  let look = await loadFigureDraws3D(backend, { ...options, manifest: assets }, own)
    .then(load)
    .then(() => pipelines.activate(backend, scene, drawing.quality))
    .catch((error: unknown) => {
      backend.release()
      throw error
    })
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
    ratio = look.grid
      ? device / cell3D(shown.scale * height * device, look.grid)
      : Math.min(pipelines.pixelRatio(activeLevel()) ?? cap, device)
    const pixels = look.grid ? Math.ceil : Math.round
    const columns = Math.max(1, pixels(at.width * ratio))
    const rows = Math.max(1, pixels(at.height * ratio))
    canvas.style.imageRendering = look.grid ? 'pixelated' : 'auto'
    look.resize(columns, rows)
    if (look.grid) {
      at.width = columns / ratio
      at.height = rows / ratio
      shown.view.right = shown.view.left + at.width / shown.scale
      shown.view.bottom = shown.view.top + at.height / shown.scale
    }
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
  let matrix: ReturnType<typeof projection3D> | undefined
  let focalLength = 0
  const middle = { x: width / 2, y: height / 2, visible: false }
  const rendererName = () => backend.name
  let start = 0
  Object.assign(stage, {
    canvas,
    fit,
    rendererName,
    rendererName3D: rendererName,
    gpuBytes3D: () => backend.gpuBytes(),
    looks: {
      names: () => [...new Set([...looks, automataLook3D, plainLook3D].map((entry) => entry.name))],
      current: pipelines.current,
      choose: (name) => {
        if (name !== pipelines.current()) stage.look(name)
      },
      qualities: () => ['low', 'medium', 'high'],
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
    readTargets: () => look.targets().read(),
    look3D: pipelines.look3D,
    setLook3D(change) {
      const before = pipelines.look3D()
      pipelines.setLook3D(change)
      const after = pipelines.look3D()
      if (
        before.gridLines !== after.gridLines ||
        before.passes[activeLevel()].pixelRatio !== after.passes[activeLevel()].pixelRatio
      )
        fit(...box)
    },
    shakesItself: () => !!look.suppressShake?.(),
    readTargets3D: () => look.targets().read(),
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
        automatic = undefined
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
        ...(projected?.visible && { pixelsPerUnit: (focalLength * shown.scale) / projected.distance }),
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
      if (pipelines.pending(drawing.quality)) {
        automatic = undefined
        sync()
        look = pipelines.activate(backend, scene, drawing.quality)
        fit(...box)
      } else
        refreshLevel(() => {
          automatic = look.activeQuality?.()
        })
      begin()
    },
    prepareLights() {
      look.prepareLights?.((lamp) => lampAt(renderer, lamp))
    },
    present() {
      listenFromShot3D(renderer, drawing.shot)
      const submitted = now()
      counter.time('drawMs', submitted - start)
      view = shown.view
      focalLength = focalLength3D(height, drawing.shot.fieldOfView)
      matrix = projection3D(drawing.shot, size, view)
      const projection = backend.name === 'webgl2' ? projection3D(drawing.shot, size, view, true) : matrix
      const frame = list(projection, counter.count)
      beforeDraw3D?.(frameDraws3D(own, frame, drawing.shot), renderer)
      live.flush()
      look.contacts?.(drawing.contactPools)
      look.draw(frame, drawing.shot, passes)
      counter.time('renderMs', now() - submitted)
      counter.frameDone()
    },
    shutdown() {
      look.shutdown?.()
    },
    release() {
      live.close()
      pipelines.close()
      backend.release()
      if (!options.canvas) canvas.remove()
    },
  } satisfies Surface3D)
  return stage
}
