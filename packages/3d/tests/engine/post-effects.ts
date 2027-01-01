import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { physicalWater } from '../../src/shaders/water/surface.ts'
import { lightLength } from '../../src/shaders/physical/frame/layout.ts'
import { waterChoice } from '../../src/render-graph/stages/nodes.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import { depthPicture, picture } from '../features/shaders/modern-fixture.ts'
import { depths, filmData, grey, height, shades, width } from '../features/shaders/modern-screen.ts'
import { drawGraphScreen } from '../features/render-graph/reference.ts'
import { setup } from '../modern/sky.ts'

// Exercise the physical passes directly, even when the WebGL2 quality fit selects Low.
export const effects = (api: Api) =>
  withOwner(api, async (owner) => {
    const errors: string[] = []
    const device = (owner.renderer.backend as unknown as { device?: GPUDevice }).device
    device?.addEventListener('uncapturederror', (event) => errors.push(event.error.message))
    const { graph, draw } = setup(owner, 'day', 'scattering', 'screen', 'layer')
    await draw()
    const normal = await owner.read(owner.targets.get('normal'))
    const nodes = graph.names
    graph.destroy()

    const film = filmData()
    film[0] = 0.5
    film[16] = 0
    const image = picture(owner, 'copy', shades.flatMap(grey))
    const depth = depthPicture(owner, depths)
    const passes = { ...qualityPresets.medium, hdr: false, post: 'screen' as const }
    const lights = new Float32Array(lightLength(passes.lights) * 4)
    lights.set([0, 1, 0, 0, 0.7, 0.5, 0.3, 0])
    const water = await drawGraphScreen(
      owner,
      physicalWater,
      { width, height },
      {
        inputs: { image, film, lights, shadows: depth, depth },
        choice: waterChoice(passes),
      },
    )
    if (api === 'webgl2') {
      const gl = owner.renderer.getContext() as unknown as WebGL2RenderingContext
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) errors.push('WebGL error')
    }
    return { nodes, errors, sky: Array.from(normal.subarray(0, 4)), lit: normal.some(Boolean), water: [...water] }
  })
