import { rays } from './fog-reference.ts'
import { memory } from '../lib/render-memory.ts'
import { modernLook } from '../../src/modern.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { frame } from '../features/render-graph/frame.ts'
import { roomBox } from '../fixtures/room.ts'
import { projection } from '../../src/cameras/camera.ts'
import { physicalNodes } from '../../src/modern/look/nodes.ts'
import { filmFromLook } from '../../src/modern/post/grade.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import { vintageDefaults } from '../../src/vintage/settings/settings.ts'
import { createRenderGraph3D } from '../../src/render-graph/execution/graph.ts'
import { lantern } from '../../src/light/lamps.ts'

import { analytic, sliceDepth, sliceAt } from '../../src/shaders/modern/fog/sample.ts'
import { float, vec3 } from 'three/tsl'

export const formula = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(owner, 'fog math', rays, 3, (read) => {
      const { x, y } = read(0)
      const depth = sliceDepth(x.abs(), float(160))
      const film = { fogDensity: float(0.2), fogFalloff: float(0.6), fogColour: vec3(0) }
      const through = analytic(film, y, vec3(0, 2, 0), vec3(0, x.mul(4).add(2), 0), float(4)).w
      return [through, depth, sliceAt(depth, float(160))]
    }),
  )

export const shadow = async (api: Api) => {
  const clear = await render(api, false)
  const blocked = await render(api, true)
  return [clear.results[0]!.pixel, blocked.results[0]!.pixel]
}
export const capture = (api: Api) => render(api)
const render = (api: Api, roof?: boolean) =>
  withOwner(api, async (owner) => {
    const view = frame(160, 90)
    owner.renderer.setSize(view.width, view.height, false)
    owner.targets.resize(view.width, view.height)
    const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
    const look = adaptLook3D({ ...lookPresets.modern, atmosphere: 'fog' }, 'medium', false)
    const fog = { ...look.air.fog, scatter: 0.8, forward: 0.4, reach: 20 }
    look.air = { ...look.air, fog }
    const lamp = lantern({ x: 0, y: 0, z: 1 }, 'none', 4800, 1.45)
    const settings = {
      splatLod: vintageDefaults.splatLod,
      film: filmFromLook(look),
      sun: { direction: { x: 0.1, y: 1, z: -0.2 }, lux: 100000 },
      points: [lamp],
    }
    const meshes = [
      roomBox('plaster', { x: 0, y: 0, z: -1 }, { x: 6, y: 4, z: 0.2 }, 1),
      roomBox('plaster', { x: 0.1, y: 1, z: 0.2 }, { x: 1, y: 0.2, z: 1 }, 2),
    ]
    if (roof !== undefined) {
      settings.points = []
      settings.sun.lux = 500000
      settings.sun.direction = { x: 0, y: 1, z: 0 }
      fog.scatter = 1
      fog.forward = 0
      meshes.length = 0
      if (roof) meshes.push(roomBox('plaster', { x: 0, y: 4, z: -1 }, { x: 6, y: 0.2, z: 8 }, 3))
    }
    const passes = modernLook().fit(owner.gpu, {
      ...qualityPresets.medium,
      volumetricFog: 'froxel',
      antiAliasing: 'off',
      bloom: 0,
      exposure: 'off',
      refraction: false,
      shadowCascades: 1,
    }).passes
    const graph = createRenderGraph3D(
      owner,
      physicalNodes(owner, passes, settings, { meshes }, false, undefined, false, false, () => look),
    )
    const shaders = new Map<string, string[]>()
    const { _nodes, _objects } = owner.renderer as unknown as {
      _nodes: { getForCompute(step: unknown): { computeShader: string } }
      _objects: {
        _renderObjects: Set<{
          material: { name: string }
          getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
        }>
      }
    }
    const compute = owner.renderer.compute.bind(owner.renderer)
    owner.renderer.compute = (step, ...args) => {
      const result = compute(step, ...args)
      if (!Array.isArray(step)) shaders.set(step.name, [_nodes.getForCompute(step).computeShader])
      return result
    }

    const results = []
    const sizes = [
      [90, 160],
      [200, 150],
      [150, 200],
      [256, 144],
      [160, 90],
    ] as const
    for (let index = 0; index < (roof === undefined ? 22 : 1); index++) {
      if (index === 2) fog.height = 1
      if (index === 4) settings.points = []
      if (index === 7) camera.target3D = { x: 1.4, y: 0, z: 0 }
      if (index === 8) camera.target3D = { x: 0, y: 0, z: 0 }
      if (index >= 12 && index % 2 === 0) {
        const size = sizes[(index - 12) / 2]!
        owner.targets.resize(size[0], size[1])
      }
      const { width, height } = owner.targets
      view.draws.projection.set(projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height }))
      graph.run({ ...view, camera, width, height })
      // oxlint-disable-next-line no-await-in-loop -- one history per view
      const bytes = await owner.read(owner.targets.get('screen'))
      for (const rendered of _objects['_renderObjects']) {
        const { name } = rendered.material
        if (name.includes('froxel') || name.includes('height fog') || name === 'screen') {
          const { vertexShader, fragmentShader } = rendered.getNodeBuilderState()
          shaders.set('fog ' + name, [vertexShader, fragmentShader])
        }
      }
      const screen = owner.targets.get('screen').description
      const centre = 4 * (Math.floor(screen.height / 2) * screen.width + Math.floor(screen.width / 2))
      const dispatches = graph.trace().find((row) => row.node === 'atmosphere')?.passes ?? 0
      results.push({
        width,
        height,
        passes: dispatches,
        memory: memory(owner),
        pixel: Array.from(bytes.slice(centre, centre + 4)),
        // oxlint-disable-next-line no-await-in-loop -- record the presented pixels
        hash: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
      })
    }
    graph.destroy()
    const lines = await Promise.all(
      [...shaders].map(async ([name, texts]) => {
        const hashes = await Promise.all(
          texts.map(async (text) =>
            new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toHex(),
          ),
        )
        return [api, name, hashes.join(' ')].join(' | ')
      }),
    )

    return { results, lines: lines.filter((line) => line.includes('fog')) }
  })
