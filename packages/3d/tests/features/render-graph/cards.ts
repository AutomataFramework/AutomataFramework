import { Mesh, OrthographicCamera, Scene, type TextureNode } from 'three/webgpu'
import { Discard, Fn, screenUV, textureLoad, textureSize, ivec2, vec2 } from 'three/tsl'
import { programGeometry, setInputs, type ShaderSource } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { vintageNodes } from '../../../src/vintage/look/nodes.ts'
import { vintageDefaults3D } from '../../../src/vintage/settings/settings.ts'
import { physicalNodes } from '../../../src/modern/look/nodes.ts'
import { calibrationBox3D } from '../../../src/modern/pbr/box.ts'
import { qualityPresets3D } from '../../../src/scene.ts'
import { createRenderGraph3D } from '../../../src/render-graph/graph.ts'
import { frame } from './frame.ts'

const pixel = (bytes: Uint8Array, x: number) => Array.from(bytes.subarray((32 * 64 + x) * 4, (32 * 64 + x + 1) * 4))
export function cardFixture(
  spriteCard2D: ShaderSource,
  spriteState2D: import('@automataframework/core/render').DrawState,
) {
  const card: ShaderSource = {
    ...spriteCard2D,
    name: 'shared depth card',
    inputs: [...spriteCard2D.inputs, { name: 'depth', type: 'depth' }],
    build(context) {
      const result = spriteCard2D.build(context)
      const depth = context.input('depth') as TextureNode
      return {
        ...result,
        colour: Fn(() => {
          const at = ivec2(screenUV.mul(vec2(textureSize(depth))))
          Discard(textureLoad(depth, at).r.lessThan(0.75))
          return result.colour
        })(),
      }
    },
  }

  async function crossing(api: Api, forward: boolean) {
    return withOwner(api, async (owner) => {
      const { renderer, targets } = owner
      const size = forward ? 64 : 32
      renderer.setSize(64, 64, false)
      targets.resize(size, size)
      const scene = { meshes: [calibrationBox3D({ x: 0, y: 0, z: 0.45 }, 0.5, 'brick', 7)] }
      const nodes = forward
        ? physicalNodes(owner, qualityPresets3D.low, { splatLod: vintageDefaults3D.splatLod }, scene)
        : vintageNodes(owner, { ...vintageDefaults3D }, scene)
      const graph = createRenderGraph3D(owner, nodes)
      const view = frame(size, size)
      const transform = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
      view.draws.projection.set(transform)
      graph.run(view)
      const screen = targets.get('screen')
      const before = await owner.read(screen)
      const picture = owner.texture('card', { width: 1, height: 1, format: 'rgba8unorm', use: ['read'] })
      picture.write(new Uint8Array([173, 46, 91, 255]))
      const geometry = programGeometry('sprite2D', {
        centre: [0, 0, 0],
        axes: [1, 0, 0, 1],
        region: [0, 1],
        tint: [1, 1, 1, 1],
      })
      const mesh = new Mesh(geometry, owner.programs.program(card, {}, spriteState2D).material)
      mesh.frustumCulled = false
      setInputs(mesh, { picture, transform, depth: targets.get('depth') })
      renderer.setRenderTarget(owner.target([screen]))
      renderer.autoClear = false
      renderer.render(new Scene().add(mesh), new OrthographicCamera())
      renderer.setRenderTarget(null)
      const after = await owner.read(screen)
      geometry.dispose()
      graph.destroy()
      return {
        world: pixel(before, 32),
        covered: pixel(after, 32),
        card: pixel(after, 5),
        depth: size,
        display: screen.description.width,
      }
    })
  }
  return { forward: (api: Api) => crossing(api, true), post: (api: Api) => crossing(api, false) }
}
