import { openRenderOwner, stopRenderOwner } from '@automataframework/core/render'
import { vintageNodes } from '../../src/look-engine/retro/nodes.ts'
import { vintageDefaults, type VintageSettings } from '../../src/look-engine/grid/settings.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { plainLook } from '../../src/look-definition/definition.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import type { BuiltScene } from '../../src/draw/list.ts'
export async function openFixture(canvas: HTMLCanvasElement) {
  const owner = await openRenderOwner(canvas)
  const changes: number[] = []
  const fixture = {
    owner,
    changes,
    errors: [] as string[],
    native: () =>
      owner.gpu.api === 'webgl2'
        ? { kind: 'webgl2' as const, gl: canvas.getContext('webgl2')! }
        : { kind: 'webgpu' as const },
    gpuBytes() {
      const { textures, buffers } = owner.bytes()
      return textures + buffers
    },
    release() {
      stopRenderOwner(owner)
    },
  }
  const gpu = Reflect.get(owner.renderer.backend, 'device') as GPUDevice | undefined
  gpu?.addEventListener('uncapturederror', (event) => fixture.errors.push(event.error.message))
  return fixture
}
export function fixtureLook(options: Partial<VintageSettings>) {
  let graph: ReturnType<typeof graphView>
  let fixture: Awaited<ReturnType<typeof openFixture>>
  const settings = { ...vintageDefaults, ...options }
  function sample() {
    const delta = fixture.gpuBytes() - fixture.changes.reduce((sum, value) => sum + value, 0)
    if (delta) fixture.changes.push(delta)
  }
  return {
    open(current: typeof fixture, scene: BuiltScene) {
      fixture = current
      const look = {
        ...plainLook('vintage'),
        lighting: lookPresets.vintage.lighting,
        start: lookPresets.vintage,
        nodes: () => vintageNodes(current.owner, settings, scene),
      }
      graph = graphView(current.owner, [], () => 0)
      graph.sync(selectLook3D([look], new Map(), 'vintage'), 'medium')
    },
    resize(width: number, height: number) {
      graph.controls.resize(width, height)
      sample()
    },
    draw(...args: Parameters<typeof graph.draw>) {
      graph.draw(...args)
      sample()
    },
    targets: () => graph.controls.targets(),
    close() {
      graph.controls.close()
      sample()
    },
  }
}
