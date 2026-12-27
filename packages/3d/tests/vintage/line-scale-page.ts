import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { plainLook } from '../../src/look-definition/definition.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipelines/select.ts'
import { vintageNodes } from '../../src/vintage/look/nodes.ts'
import { vintageDefaults } from '../../src/vintage/settings/settings.ts'
import { slab3D } from './hall.ts'

export const sweep = (api: Api) =>
  withOwner(api, async (owner) => {
    const scene = { meshes: [slab3D(-1, -1, -1, 2, 2, 2, 'plaster', 1)] }
    const start = lookPresets.vintage
    const look = {
      ...plainLook('vintage'),
      lighting: start.lighting,
      start,
      nodes: () => vintageNodes(owner, vintageDefaults, scene, selection.passes(), false, selection.look3D().gridLines),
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
    selection.setLook3D({ filters: [{ name: 'pixel', id: 'pixel', settings: {}, on: true }, ...start.filters] })
    draw(9)
    const reserved = await graph.readScreen()
    passes.medium.lineScale = 2
    passes.medium.lineDistance.farScale = 2
    selection.setLook3D({ gridLines: 360, passes })
    graph.controls.resize(658, 1170)
    draw(9)
    const maximum = owner.targets.height
    graph.controls.resize(320, 121)
    draw(9)
    const shrunk = counts.at(-1)
    graph.controls.close()
    return {
      api: owner.gpu.api,
      lines,
      bytes,
      height,
      maximum,
      shrunk,
      sameViewport: far.every((value, index) => value === fixed[index]),
      sameFilter: fixed.every((value, index) => value === reserved[index]),
      contrast: new Set(far.filter((_, index) => index % 4 === 0)).size,
    }
  })
