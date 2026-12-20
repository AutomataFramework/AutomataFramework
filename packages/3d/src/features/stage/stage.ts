import {
  type Stage,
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
import { type Projected3D, focalLength3D, projection3D, project3D, projectWithDepth3D } from '../camera/camera.ts'
import type { Targets3D } from '../backend/backend.ts'
import { openBackend3D } from '../backend-open/open.ts'
import { loadFigureDraws3D } from '../figures/figures.ts'
import { drawing3D } from '../draw/draw.ts'
import { fadePass3D, listenFromShot3D } from '../frame-hooks/listener.ts'
import { chooseLook3D, cell3D, program3D, type Look3D } from '../look/look.ts'
import { plainLook3D } from '../plain-look/plain.ts'
import { automataLook3D } from '../automata-look/automata.ts'

export type Stage3D = Stage & {
  quality(level: 1 | 2 | 3): void
  quality3D(): 1 | 2 | 3
  project3D(point: Vector3D): Projected3D
  readTargets3D(): Promise<Targets3D>
  rendererName3D(): 'webgpu' | 'webgl2'
  release(): void
}
export function openStage3D({
  looks = [],
  now = () => performance.now(),
}: { looks?: readonly Look3D[]; now?: () => number } = {}) {
  return async function open(options: Parameters<OpenStage>[0]): Promise<Stage3D> {
    const own = context()
    const { parent, manifest } = options
    const { size, grows = 'both' } = manifest
    const [width, height] = size
    const canvas = options.canvas ?? document.createElement('canvas')
    const look = chooseLook3D(manifest.look3D, [automataLook3D, plainLook3D, ...looks])
    canvas.style.imageRendering = look.grid ? 'pixelated' : 'auto'
    const backend = await openBackend3D(canvas)
    const present = backend.createProgram(program3D(look))
    const { begin, drawing, render, load } = provide(own, () => drawing3D(backend))
    await loadFigureDraws3D(backend, options, own)
      .then(load)
      .catch((error: unknown) => {
        backend.release()
        throw error
      })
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
      backend.resize(columns, rows)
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
    return {
      canvas,
      fit,
      rendererName,
      rendererName3D: rendererName,
      readTargets3D: backend.readTargets,
      project3D: (point) => (matrix ? project3D(matrix, view, point) : { ...middle }),
      background: () => drawing.background,
      stats: counter.stats,
      timeUpdate: (ms) => counter.time('updateMs', ms),
      view: () => structuredClone({ ...shown, uncovered: insideView(shown, clearBox) }),
      uncovered(next) {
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
      seen() {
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
        provide(own, () => {
          begin()
          drawFrame(game, state)
          listenFromShot3D(drawing.shot)
        })
        const submitted = now()
        counter.time('drawMs', submitted - start)
        view = shown.view
        focalLength = focalLength3D(height, drawing.shot.fieldOfView)
        matrix = projection3D(drawing.shot, size, view)
        fadePass3D(
          backend,
          render(backend.name === 'webgl2' ? projection3D(drawing.shot, size, view, true) : matrix, counter.count),
        )
        const frame = {
          width: canvas.width,
          height: canvas.height,
          near: drawing.shot.near ?? 0.1,
          far: drawing.shot.far ?? 400,
        }
        const values = look.uniforms?.(frame)
        if (values && values.length > 64) throw new RangeError('A 3D look can supply at most 64 floats.')
        backend.drawLook(present, { ...frame, values })
        counter.time('renderMs', now() - submitted)
        counter.frameDone()
      },
      release() {
        backend.release()
        if (!options.canvas) canvas.remove()
      },
    }
  }
}
