import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { plainLook } from '../../src/look-definition/definition.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { vintageNodes } from '../../src/look-engine/retro/nodes.ts'
import { vintageDefaults } from '../../src/look-engine/grid/settings.ts'
import { slab3D } from './hall.ts'

export const sweep = (api: Api) =>
  withOwner(api, async (owner) => {
    const scene = { meshes: [slab3D(-1, -1, -1, 2, 2, 2, 'plaster', 1)] }
    const start = lookPresets.vintage
    const look = {
      ...plainLook('vintage'),
      lighting: start.lighting,
      start,
      nodes: () =>
        vintageNodes(
          owner,
          { ...vintageDefaults, edges: selection.look3D().edges },
          scene,
          selection.passes(),
          false,
          selection.look3D().gridLines,
        ),
    }
    const selection: ReturnType<typeof selectLook3D> = selectLook3D([look], new Map(), 'vintage')
    const passes = structuredClone(start.passes)
    passes.medium.lineDistance = { near: 3, far: 9, farScale: 0.5 }
    selection.setLook3D({ gridLines: 96, passes })
    let milliseconds = 0
    const counts: number[] = []
    const graph = graphView(owner, [], () => milliseconds)
    graph.tail.push({
      name: 'measure',
      reads: [],
      writes: [],
      build: () => ({}),
      update(frame) {
        counts.push(frame.lines)
      },
    })
    graph.sync(selection, 'medium')
    graph.controls.resize(320, 180)
    const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
    function draw(distance: number) {
      const shot = { position3D: { x: 0, y: 0, z: distance }, target3D: { x: 0, y: 0, z: 0 } }
      const matrix = projection(shot, [320, 180], { left: 0, top: 0, right: 320, bottom: 180 })
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      return graph.controls.bytes()
    }
    const bytes = Array.from({ length: 13 }, (_, index) => {
      milliseconds = index * 100
      return draw(3 + index / 2)
    })
    const lines = counts.slice()
    const far = await graph.readScreen()
    const height = owner.targets.height
    selection.setLook3D({ gridLines: 48, passes: start.passes })
    draw(9)
    const fixed = await graph.readScreen()
    selection.setLook3D({
      filters: [
        { name: 'pixel', id: 'pixel', settings: { fit: 'whole', snap: true, warp: 1 }, on: false },
        ...start.filters,
      ],
    })
    draw(9)
    const disabled = await graph.readScreen()
    passes.medium.lineScale = 2
    passes.medium.lineDistance.farScale = 2
    selection.setLook3D({ gridLines: 360, passes })
    graph.controls.resize(658, 1170)
    draw(9)
    const maximum = owner.targets.height
    graph.controls.resize(320, 121)
    draw(9)
    const shrunk = counts.at(-1)
    // The shelf crosses both columns with its underside between pixel centres on the 48-line grid.
    scene.meshes = [
      slab3D(-9, -5, -0.2, 18, 10, 0.2, 'plaster', 2),
      slab3D(-9, 0.62, 0, 18, 0.25, 0.2, 'plaster', 3),
      slab3D(0.15, -5, 0, 0.35, 10, 0.25, 'plaster', 4),
      slab3D(-0.6, -5, 0, 0.3, 10, 0.2, 'plaster', 5),
    ]
    graph.controls.resize(320, 180)
    async function read(name: string) {
      const target = owner.targets.get(name)
      return { ...target.description, pixels: await owner.read(target) }
    }
    async function parity(quality: 'high' | 'ultra', edges = false) {
      graph.sync(selection, quality)
      selection.frame(quality, false)
      const fixedPasses = structuredClone(start.passes)
      fixedPasses[quality].outlineSeams = edges
      const scaled = structuredClone(fixedPasses)
      scaled[quality].lineDistance = { near: 1, far: 3, farScale: 0.5 }
      async function capture(dynamic: boolean) {
        selection.setLook3D({ edges, gridLines: dynamic ? 96 : 48, passes: dynamic ? scaled : fixedPasses })
        draw(3)
        return { ambient: await read('occlusion'), finished: await read('finished') }
      }
      const reference = await capture(false)
      const actual = await capture(true)
      const { width, height: rows, pixels } = reference.ambient
      function differences(key: keyof typeof reference) {
        const expected = reference[key]
        const result = actual[key]
        return expected.pixels.filter((value, index) => {
          const row = Math.floor(index / (4 * expected.width))
          return value !== result.pixels[index + 4 * row * (result.width - expected.width)]
        }).length
      }
      const red = pixels.filter((_, index) => index % 4 === 0)
      function shaded(edge: typeof red) {
        return edge.every((value) => value > 0) && edge.some((value) => value < 240)
      }
      return {
        size: [width, rows],
        padded: [actual.finished.width, actual.finished.height],
        left: shaded(red.filter((_, index) => index % width === 0)),
        right: shaded(red.filter((_, index) => index % width === width - 1)),
        bottom: shaded(red.slice(-width)),
        ambient: differences('ambient'),
        finished: differences('finished'),
      }
    }
    const high = await parity('high')
    const ultra = await parity('ultra')
    const ink = await parity('high', true)
    graph.controls.close()
    return {
      api: owner.gpu.api,
      high,
      ultra,
      ink,
      lines,
      bytes,
      height,
      maximum,
      shrunk,
      sameViewport: far.every((value, index) => value === fixed[index]),
      sameFilter: fixed.every((value, index) => value === disabled[index]),
      contrast: new Set(far.filter((_, index) => index % 4 === 0)).size,
    }
  })
