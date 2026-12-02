import { createStats } from '@automataframework/2d'
import { type Controls, type Level, type OpenStage, type Stage, context, provide } from '@automataframework/core'
import { cameraStats } from '../camera/camera.ts'
import { missingControls } from '../camera/controls.ts'
import { readGestures } from '../camera/gestures.ts'
import { readGlb } from '../gltf/gltf.ts'
import { beginFrame, live, present, rendererName, setResolution, startRenderer } from '../renderer/renderer.ts'

const fitScale = (boxWidth: number, boxHeight: number, width: number, height: number): number => {
  const fit = Math.min(boxWidth / width, boxHeight / height)
  return fit > 0 ? fit : 1
}

/** Every `.glb` the game's levels list as props, read into shapes, or the first mistake in plain words. */
async function loadModels(files: Record<string, unknown>, read: (path: string) => Promise<Blob>) {
  const levels = Object.values(files).filter((file): file is Level => (file as Level | null)?.kind === 'level3d')
  const paths = [...new Set(levels.flatMap((level) => level.props.map((prop) => prop.model)))]
  const shapes = await Promise.all(
    paths.map(async (path) => {
      const data = await read(path).then(
        (blob) => blob.arrayBuffer(),
        () => {
          throw new Error(`${path} is not there. Put it in the game's folder, or take the prop out of the level.`)
        },
      )
      const model = readGlb(path, data)
      if (!model.ok) throw new Error(model.problems.map((p) => `${p.message} ${p.fix}`).join(' '))
      return [path, model.value] as const
    }),
  )
  return shapes
}

/**
 * The 3D stage (Strategy, for the shell's `stage` and `run3d`): PixiJS with a depth buffer at the size
 * `automata.json` says, the level's models loaded, the camera's own gestures read from the canvas, and at most `cap`
 * frames a second (30 or 60; the graphics setting will choose it).
 */
export function stage3d(options: { cap?: 30 | 60; now?: () => number } = {}): OpenStage {
  const cap = options.cap ?? 60
  const now = options.now ?? (() => performance.now())
  return async (open): Promise<Stage> => {
    const own = context()
    const files = open.files ?? {}
    const missing = missingControls(files['controls'] as Controls | undefined)
    if (missing) throw new Error(missing)
    const [width, height] = open.manifest.size
    const canvas = open.canvas ?? Object.assign(document.createElement('canvas'), { width, height })
    if (!open.canvas) open.parent.append(canvas)
    canvas.style.touchAction = 'none'
    await startRenderer({ canvas, width, height }, own)
    const models = await loadModels(files, open.read)
    provide(own, () => {
      for (const [path, shape] of models) live().models.set(path, shape)
    })
    const stats = createStats(now)
    // Frames come as fast as the screen asks; a capped one skips any that come sooner than its share of a second.
    const gap = 1000 / cap
    let last = -Infinity
    return {
      canvas,
      fit(boxWidth, boxHeight) {
        const scale = fitScale(boxWidth, boxHeight, width, height)
        canvas.style.width = `${width * scale}px`
        canvas.style.height = `${height * scale}px`
        provide(own, () => setResolution(scale * (globalThis.devicePixelRatio || 1)))
      },
      draw(game, state) {
        const time = now()
        // A little give, so a 60 a second screen is not cut to 30 by a frame that comes a hair early.
        if (time - last < gap - 2) return
        last = Math.max(time, last + gap)
        provide(own, () => {
          const begun = now()
          beginFrame()
          game.draw?.(state)
          const drawn = now()
          stats.time('drawMs', drawn - begun)
          present()
          stats.time('renderMs', now() - drawn)
          stats.frameDone()
        })
      },
      pointAt(x, y) {
        const box = canvas.getBoundingClientRect()
        return [((x - box.left) * width) / box.width, ((y - box.top) * height) / box.height]
      },
      timeUpdate: (ms) => stats.time('updateMs', ms),
      stats: () =>
        provide(own, () => {
          const camera = cameraStats()
          return { ...stats.stats(), renderer: rendererName(), cap, camera: camera?.mode ?? null, view: camera }
        }),
      connect: (touch) => readGestures(canvas, touch),
    }
  }
}

/** The 3D stage at 60 frames a second. */
export const openStage3d: OpenStage = stage3d()
