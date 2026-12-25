import { openRenderOwner, stopRenderOwner } from '@automataframework/core/render'
import { vintageNodes } from '../../src/vintage/look/nodes.ts'
import { vintageDefaults3D, type VintageSettings3D } from '../../src/vintage/settings/settings.ts'
import { graphView } from '../../src/stage/view.ts'
import { selectLook3D } from '../../src/stage/pipelines/selection.ts'
import { plainLook3D } from '../../src/look-definition/definition.ts'
import { lookPresets3D } from '../../src/look/appearance-settings.ts'
import type { BuiltScene3D } from '../../src/draw/list.ts'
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
export function fixtureLook(options: Partial<VintageSettings3D>) {
  let graph: ReturnType<typeof graphView>
  let fixture: Awaited<ReturnType<typeof openFixture>>
  const settings = { ...vintageDefaults3D, ...options }
  function sample() {
    const delta = fixture.gpuBytes() - fixture.changes.reduce((sum, value) => sum + value, 0)
    if (delta) fixture.changes.push(delta)
  }
  return {
    open(current: typeof fixture, scene: BuiltScene3D) {
      fixture = current
      const look = {
        ...plainLook3D('vintage'),
        lighting: lookPresets3D.vintage.lighting,
        start: lookPresets3D.vintage,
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
