import {
  type Stage,
  type View,
  type OpenStage,
  type Rectangle,
  type Shown,
  type Vector3D,
  context,
  provide,
  drawFrame,
  createStats,
  insideView,
  viewOf,
} from '@automataframework/core'
import { type Projected3D, focalLength3D, projection3D, project3D, projectWithDepth3D } from '../cameras/camera.ts'
import type { Targets3D } from '../gpu/backend.ts'
import { openBackend3D } from './open.ts'
import { liveFigures3D } from '../figure-draw/prepare.ts'
import { draws, loadFigureDraws3D } from '../figure-draw/figures.ts'
import { drawing3D } from '../draw/draw.ts'
import type { BuiltScene3D } from '../draw/list.ts'
import { frameHooks3D, listenFromShot3D, type FrameHooks3D } from './listener.ts'
import { cell3D, type Look3D } from '../look/look.ts'
import { pipelineSwitch3D, type FramePipeline3D } from './pipeline.ts'
import { plainLook3D } from '../look/plain.ts'
import { automataLook3D } from '../look/automata.ts'
import {
  lookSettings3D,
  type LookSettings3D,
  type LookPreset3D,
  type LookChanges3D,
} from '../look/appearance-settings.ts'
type ManifestLook = LookChanges3D & { preset: LookPreset3D }
type Options = Parameters<OpenStage>[0]
type StageOptions = Omit<Options, 'manifest'> & {
  manifest: Omit<Options['manifest'], 'look3D'> & { look3D?: string | ManifestLook | undefined }
}
export type Stage3D = Omit<Awaited<ReturnType<OpenStage>>, 'view'> & {
  view(): Shown & { uncovered: View }
  look3D(): LookSettings3D
  setLook3D(change: LookPreset3D | LookChanges3D): void
  look(name: string): void
  quality(level: 1 | 2 | 3): void
  quality3D(): 1 | 2 | 3
  project3D(point: Vector3D): Projected3D
  readTargets3D(): Promise<Targets3D>
  gpuBytes3D(): number
  rendererName3D(): 'webgpu' | 'webgl2'
  release(): void
}
export function openStage3D({
  looks = [],
  look: initial,
  scene = null,
  hooks,
  now = () => performance.now(),
}: {
  look?: LookPreset3D | LookSettings3D
  looks?: readonly (Look3D | FramePipeline3D)[]
  scene?: BuiltScene3D | null
  hooks?: Partial<FrameHooks3D>
  now?: () => number
} = {}) {
  return async function open(options: StageOptions): Promise<Stage3D> {
    const own = context()
    const { parent, manifest } = options
    const { look3D, ...assets } = manifest
    const { size, grows = 'both' } = assets
    const [width, height] = size
    const canvas = options.canvas ?? document.createElement('canvas')
    const requested = new URLSearchParams(globalThis.location?.search).get('look')
    let selected = initial ?? look3D
    if (typeof selected === 'object' && 'preset' in selected) {
      const { preset, ...changes } = selected
      selected = lookSettings3D(preset, changes)
    }
    const pipelines = pipelineSwitch3D([...looks, automataLook3D, plainLook3D], requested || selected)
    await Promise.all(looks.map((look) => 'prepare' in look && look.prepare?.(scene)))
    const backend = await openBackend3D(canvas)
    const { begin, drawing, list, load } = provide(own, () => drawing3D(backend))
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
      ratio = look.grid ? device / cell3D(shown.scale * height * device, look.grid) : Math.min(cap, device)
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
    fit(width, height)
    let view = shown!.view
    let matrix: ReturnType<typeof projection3D> | undefined
    let focalLength = 0
    const middle = { x: width / 2, y: height / 2, visible: false }
    const rendererName = () => backend.name
    const stage: Stage3D = {
      canvas,
      fit,
      rendererName,
      rendererName3D: rendererName,
      gpuBytes3D: () => backend.gpuBytes(),
      looks: {
        names: () => [...new Set([...looks, automataLook3D, plainLook3D].map((entry) => entry.name))],
        current: pipelines.current,
        choose: (name) => stage.look(name),
        qualities: () => ['low', 'medium', 'high'],
        setQuality: (level) => stage.quality(level === 'low' ? 1 : level === 'medium' ? 2 : 3),
      },
      look: pipelines.look,
      look3D: pipelines.look3D,
      setLook3D: pipelines.setLook3D,
      shakesItself: () => provide(own, () => !!look.suppressShake?.()),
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
        drawing.quality = level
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
      draw(game, state) {
        const start = now()
        if (pipelines.pending(drawing.quality)) {
          look = pipelines.activate(backend, scene, drawing.quality)
          fit(...box)
        }
        provide(own, () => {
          begin()
          drawFrame(game, state)
          live.flush()
          listenFromShot3D(drawing.shot)
        })
        const submitted = now()
        counter.time('drawMs', submitted - start)
        view = shown.view
        focalLength = focalLength3D(height, drawing.shot.fieldOfView)
        matrix = projection3D(drawing.shot, size, view)
        const projection = backend.name === 'webgl2' ? projection3D(drawing.shot, size, view, true) : matrix
        provide(own, () => look.draw(list(projection, counter.count), drawing.shot, passes))
        counter.time('renderMs', now() - submitted)
        counter.frameDone()
      },
      release() {
        live.close()
        pipelines.close()
        backend.release()
        if (!options.canvas) canvas.remove()
      },
    }
    return stage
  }
}
