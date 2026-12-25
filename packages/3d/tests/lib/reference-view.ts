import { referenceBackend3D } from './reference-backend.ts'
import type { FrameTargets3D, DrawList3D, Shot3D } from '../../src/draw/list.ts'
import type { selectLook3D } from '../../src/stage/pipelines/selection.ts'
import type { FrameHooks3D } from '../../src/stage/listener.ts'
export async function openView(canvas: HTMLCanvasElement) {
  const raster = referenceBackend3D()
  let selection: ReturnType<typeof selectLook3D>
  const targets: FrameTargets3D = {
    width: 1,
    height: 1,
    colour: 'rgba8unorm',
    owner: 'rgba8unorm',
    depth: 'depth24plus',
    read: raster.readTargets,
    drawFaded: raster.drawFaded,
  }
  const controls = {
    targets: () => targets,
    bytes: raster.bytes,
    close() {},
    resize(width: number, height: number) {
      canvas.width = targets.width = width
      canvas.height = targets.height = height
      raster.resize(width, height)
    },
  }
  return {
    warm: async () => {},
    owner: { gpu: { api: 'webgpu' }, programs: { seen: () => [] }, targets: { forget() {} } },
    release() {},
    graph: {
      shutdown() {},
      controls,
      read: raster.readTargets,
      readScreen: raster.readFrame,
      trace: () => [],
      sync(looks: ReturnType<typeof selectLook3D>) {
        selection = looks
      },
      draw(draws: DrawList3D, shot: Shot3D, hooks: FrameHooks3D) {
        selection.state()?.observe?.({
          width: canvas.width,
          height: canvas.height,
          draws,
          quality: 'medium',
          photo: false,
          fading: false,
          tick: 0,
          tickProgress: 0,
          milliseconds: 0,
          camera: { ...shot, near: 0.1, far: 400, projection: { type: 'perspective', fieldOfView: 50 } },
        })
        raster.drawSurfaces(draws.solid)
        hooks.postSolid(targets, draws)
        hooks.beforePresent(targets)
      },
    },
  }
}
