import { inspectionSplats3D } from '../splat-surface/inspect.ts'
import type { Stage3D } from './stage.ts'
import { framePipeline3D, type FramePipeline3D } from '../frame-pipeline/pipeline.ts'
import { plainLook3D } from '../plain-look/plain.ts'

type View = { station: string; look: string }
type Scene = {
  stations(id?: string): View[]
  select(view: View): void
  draw(background: boolean): void
  owners: string[]
  figure: string
  lights: number
}

export function inspection3D() {
  const plain = framePipeline3D(plainLook3D)
  let batches: ReturnType<typeof inspectionSplats3D>
  let triangles = 0,
    drawCalls = 0,
    near = 0,
    far = 0
  const pipeline: FramePipeline3D = {
    ...plain,
    name: 'inspection',
    open(backend, scene, tier) {
      batches = inspectionSplats3D(backend)
      plain.open(batches.graphics, scene, tier)
    },
    close() {
      batches?.close()
      plain.close()
    },
    draw(frame, shot, hooks) {
      near = shot.near ?? 0.1
      far = shot.far ?? 400
      drawCalls = frame.solid.draws.length
      triangles = 0
      for (const { geometry } of frame.solid.draws) {
        const splat = geometry.program?.pass === 'splat'
        triangles += geometry.vertices.length / (splat ? 16 / 2 : 11 * 3)
      }
      plain.draw(frame, shot, hooks)
    },
  }
  function connect(stage: Stage3D, scene: Scene) {
    return {
      stations(id?: string) {
        stage.look(pipeline.name)
        stage.limitPixelRatio(1)
        return scene.stations(id)
      },
      async render(view: View & { offset: number; layers: boolean }) {
        scene.select(view)
        const { width, height } = stage.canvas
        stage.fit(width, height, { left: view.offset, top: 0, width, height })
        if (view.layers) scene.draw(true)
        const background = view.layers ? await batches.graphics.readFrame() : undefined
        scene.draw(false)
        const image = { width, height, pixels: await batches.graphics.readFrame() }
        if (!background) return image
        const { owner, depth } = await stage.readTargets3D()
        const linear = Uint8Array.from(depth, (d) => Math.round((255 * near * d) / (far - d * (far - near))))
        const { owners, figure, lights } = scene
        return {
          ...image,
          layers: {
            owners,
            figure,
            lights,
            ownerIds: Uint8Array.from(owner),
            depth: linear,
            background,
            drawCalls,
            triangles,
          },
        }
      },
    }
  }
  return { pipeline, connect }
}
