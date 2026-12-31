import { screenUV, vec4 } from 'three/tsl'
import { Mesh, Scene } from 'three/webgpu'
import { programGeometry, type RenderOwner, type ShaderSource } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { candidate } from '../../../src/render-graph/stages/candidates.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import type { RenderNode } from '../../../src/render-graph/types.ts'
import { frame } from './frame.ts'

const surface: ShaderSource = {
  name: 'candidate surface',
  features: [],
  parameters: [],
  inputs: [],
  build: () => ({
    colour: vec4(screenUV.x, screenUV.y, screenUV.x.oneMinus(), 1),
    depth: screenUV.x.mul(0.1).add(0.4),
    outputs: { normal: vec4(0.65, 0.5, 1, 1), velocity: vec4(0) },
  }),
}
const size = 32

function input(owner: RenderOwner) {
  const { targets } = owner
  targets.resize(size, size)
  for (const name of ['colour', 'normal', 'velocity']) targets.add(name, { format: 'rgba16float', filter: 'linear' })
  targets.add('depth', { format: 'depth24plus' })
  const mesh = new Mesh(programGeometry('screen'), owner.programs.program(surface).material)
  mesh.frustumCulled = false
  const scene = new Scene().add(mesh)
  const node: RenderNode = {
    name: 'forward',
    reads: [],
    writes: ['colour', 'depth', 'velocity', 'normal'],
    build: (context) =>
      context.scene({ name: 'forward', draws: 'solid', outputs: ['normal', 'velocity'], scene, clear: [0, 0, 0] }),
    destroy: () => mesh.geometry.dispose(),
  }
  return node
}

export const effects = (api: Api) =>
  withOwner(api, async (owner) => {
    const nodes = [input(owner)]
    function add(name: string, inputs: Record<string, string>, scale = 1) {
      owner.targets.add(name, { format: 'rgba8unorm', filter: 'linear', scale })
      nodes.push(candidate({ name, inputs, output: name }, 3))
    }
    add('ambient-occlusion', { depth: 'depth', normals: 'normal' }, 0.5)
    add('blur-x', { image: 'ambient-occlusion' }, 0.5)
    add('blur-y', { image: 'blur-x' }, 0.5)
    add('temporal-aa', { image: 'colour', depth: 'depth', velocity: 'velocity' })
    let image = 'colour'
    for (let level = 1; level <= 3; level++) {
      const name = 'bloom-down-' + level
      add(name, { image }, 2 ** -level)
      image = name
    }
    for (let level = 3; level >= 1; level--) {
      const name = 'bloom-up-' + level
      add(name, { image, detail: 'bloom-down-' + level }, 2 ** -level)
      image = name
    }
    const graph = createRenderGraph3D(owner, nodes)
    const view = frame(size, size)
    // This depth ramp is perspective device depth, as supplied by the game camera.
    Object.assign(view.camera, { projection: { type: 'perspective', fieldOfView: 50 } })
    graph.run(view)
    await new Promise(requestAnimationFrame)
    graph.run(view)
    const pictures: Record<string, number[]> = {}
    for (const name of graph.names.slice(1)) {
      // oxlint-disable-next-line no-await-in-loop -- readbacks share the renderer
      pictures[name] = [...(await owner.read(owner.targets.get(name)))]
    }
    const trace = graph.trace()
    graph.destroy()
    return { gpu: owner.gpu.name, api: owner.gpu.api, pictures, trace }
  })
