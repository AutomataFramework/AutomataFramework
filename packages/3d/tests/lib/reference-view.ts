import { frameView, type graphView } from '../../src/stage/frame/view.ts'
import { referenceBackend3D } from './reference-backend.ts'
import type { FrameTargets } from '../../src/draw/list.ts'
import type { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
export async function openView(canvas: HTMLCanvasElement) {
  const raster = referenceBackend3D()
  let selection: ReturnType<typeof selectLook3D>
  const targets: FrameTargets = {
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
      head: [],
      shutdown() {},
      controls,
      read: raster.readTargets,
      readScreen: raster.readFrame,
      trace: () => [],
      sync(looks: ReturnType<typeof selectLook3D>) {
        selection = looks
      },
      draw(...[draws, shot, hooks, projection, , photo]: Parameters<ReturnType<typeof graphView>['draw']>) {
        const size = { width: canvas.width, height: canvas.height, lines: 0 }
        selection.state()?.observe?.(frameView(size, draws, shot, 'medium', 0, 0, projection, !!photo))
        raster.drawSurfaces(draws.solid)
        hooks.postSolid(targets, draws)
        hooks.beforePresent(targets)
      },
    },
  }
}
