import { lookLamps } from '../../../src/light/lamps.ts'
import { pointOffset } from '../../../src/shaders/physical/frame/layout.ts'
import { Mesh, MeshLambertNodeMaterial, PlaneGeometry, Scene } from 'three/webgpu'
import { dot, int, positionWorld, texture, uint, vec3 } from 'three/tsl'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { recordAt } from '../../../src/shaders/shared/records.ts'
import { clusters } from '../../../src/render-graph/stages/lighting/lighting.ts'
import { clusteredCandidate, clusterLamp } from '../../../src/render-graph/stages/lighting/clustered.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import type { Light } from '../../../src/materials/light.ts'
import { frame } from '../render-graph/frame.ts'

const size = 64
const sources = Array.from({ length: 32 }, (_, index): Extract<Light, { type: 'point' }> => ({
  id: 'lamp-' + index,
  type: 'point',
  colour: ['#ff7040', '#60a0ff', '#8cff60'][index % 3]!,
  position3D: { x: ((index % 8) - 3.5) * 0.65, y: (Math.floor(index / 8) - 1.5) * 1.1, z: 0.5 + (index % 3) * 0.15 },
  range: 1.8,
  lumens: 180 + index,
}))
const { lamps } = lookLamps(sources, [], {
  lighting: 'physical',
  limit: 32,
  focus: { x: 0, y: 0, z: 0 },
  time: 0,
  lessMotion: false,
})
export const compareClusters = (api: Api) =>
  withOwner(api, async (owner) => {
    const { targets } = owner
    targets.resize(size, size)
    targets.add('colour', { format: 'rgba8unorm' })
    targets.add('depth', { format: 'depth24plus' })
    const records = new Float32Array(pointOffset(lamps.length))
    records[3] = lamps.length
    const grid = clusters(owner, records, lamps.length)
    const read = recordAt(texture(targets.get('grid').texture))
    const geometry = new PlaneGeometry(6, 6)
    const initial = frame(size, size)
    const view: typeof initial = {
      ...initial,
      camera: {
        ...initial.camera,
        position3D: { x: 0, y: 0, z: 4 },
        projection: { type: 'perspective', fieldOfView: 62 },
      },
    }
    const makeScene = () => new Scene().add(new Mesh(geometry, new MeshLambertNodeMaterial()))
    const reference = makeScene()
    for (const [index, lamp] of lamps.entries()) {
      const light = clusterLamp(lamp)
      const { x, y, z } = lamp.position3D
      records.set([x, y, z, lamp.range], pointOffset(index))
      const cell = positionWorld.mul(0.5).floor().add(8)
      const bytes = read(int(dot(cell, vec3(1, 16, 256))))
        .mul(255)
        .round()
      const byte = [bytes.x, bytes.y, bytes.z, bytes.w][Math.floor(index / 8)]!
      const inCell = uint(byte)
        .bitAnd(uint(1 << (index % 8)))
        .notEqual(uint(0))
      const colour = vec3(light.color.r, light.color.g, light.color.b).mul(light.intensity)
      reference.add(Object.assign(light, { colorNode: inCell.select(colour, vec3(0)) }))
    }
    const graph = createRenderGraph3D(owner, [
      grid,
      {
        name: 'forward',
        reads: ['grid'],
        writes: ['colour', 'depth'],
        build: (context) => context.scene({ name: 'forward', scene: reference, clear: [0, 0, 0, 0] }),
      },
    ])
    graph.run(view)
    const before = await owner.read(targets.get('colour'))
    const masks = await owner.read(targets.get('grid'))
    const first = graph.trace()[0]!
    graph.destroy()
    const scene = makeScene()
    const { node, lighting } = clusteredCandidate(scene, lamps)
    const second = createRenderGraph3D(owner, [node])
    let count = 0
    scene.children[0]!.onBeforeRender = () => {
      const current = lighting.getNode(scene)
      if ('clusteredLights' in current && Array.isArray(current.clusteredLights)) count = current.clusteredLights.length
    }
    second.run(view)
    const after = await owner.read(targets.get('colour'))
    const trace = second.trace()[0]!

    second.destroy()
    for (const group of [reference, scene])
      for (const object of group.children) if (object instanceof Mesh) object.material.dispose()
    geometry.dispose()
    const differences = Array.from(before, (value, index) => Math.abs(value - after[index]!))
    return {
      api: owner.gpu.api,
      gpu: owner.gpu.name,
      count,
      first,
      trace,
      masks: new Set(masks).size,
      range: new Set(before).size,
      maximum: Math.max(...differences),
      different: differences.filter((value) => value > 1).length,
    }
  })
