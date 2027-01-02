import { openRenderOwner } from '../../../core/src/render.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { modern, vintage } from '../../src/look.ts'
import { lightSchema } from '../../src/materials/light.ts'
import { slab3D } from '../vintage/hall.ts'
import { room } from './painted-board.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

function footprint(bytes: Uint8Array, background: Uint8Array) {
  const difference = (x: number, y: number) => {
    const offset = 4 * (y * width + x)
    return bytes[offset]! - background[offset]!
  }
  const centre = difference(width / 2, height / 2)
  let across = 0,
    down = 0
  for (let x = 0; x < width; x++) if (difference(x, height / 2) > centre / 2) across++
  for (let y = 0; y < height; y++) if (difference(width / 2, y) > centre / 2) down++
  return { centre, across, down }
}

export const diffuse = (api: Api) => board(api, 'diffuse')
export const glossy = (api: Api) => board(api, 'glossy')

async function board(api: Api, finish: 'diffuse' | 'glossy') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  const scene = room('stone-interior', false)
  scene.lamps.length = 0
  scene.built.meshes = [slab3D(-8, -5, -0.2, 16, 14, 0.2, 'stone', 1)]
  Object.assign(scene.built.surfaces.materials.stone!, {
    roughness: finish === 'diffuse' ? 1 : 0.12,
    metallic: finish === 'diffuse' ? 0 : 1,
  })
  const { graph, selection, problems, matrix, solid, shot } = await courtyard(owner, undefined, scene)
  const results = []
  const lamp = { id: 'panel', position3D: { x: 0, y: 1.59, z: 1 }, range: 8, colour: '#fa7145', lumens: 1500 }
  const wide = { ...lamp, type: 'area', direction3D: { x: 0, y: 0, z: -1 }, width: 3, height: 0.5 }
  const tall = { ...wide, width: 0.5, height: 3 }
  const other = { ...tall, id: 'second', colour: '#32aaff' }
  const cases = [
    ['baseline', 0, []],
    ['off', 0, [wide]],
    ['empty', 1, []],
    ['wide', 1, [wide]],
    ['tall', 1, [tall]],
    ['back', 1, [{ ...wide, direction3D: { x: 0, y: 0, z: 1 } }]],
    ['cap', 1, [wide, other]],
    ['both', 2, [wide, other]],
    ['reset', 2, []],
    ['vintage', 1, [wide]],
    ['point', 1, [{ ...lamp, type: 'point' }]],
  ] as const
  try {
    selection.frame('high', false)
    graph.sync(selection, 'high')
    graph.controls.resize(width, height)
    let background: Uint8Array | undefined
    for (const [mode, areaLights, lights] of cases) {
      const retro = mode === 'vintage' || mode === 'point'
      const preset = retro ? vintage : modern
      const high = { ...preset.passes.low, resolutionScale: 1, areaLights, bloom: 0, antiAliasing: 'off' as const }
      selection.setLook3D({
        ...preset,
        atmosphere: retro ? preset.atmosphere : 'night',
        gridLines: 0,
        passes: { ...preset.passes, high },
      })
      graph.sync(selection, 'high')
      selection.state()!.stageLights!(
        lights.map((light) => lightSchema.parse(light)),
        [],
      )
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      // oxlint-disable-next-line no-await-in-loop -- Capture before changing the light.
      const bytes = await graph.readScreen()
      background ??= bytes.slice()
      // oxlint-disable-next-line no-await-in-loop -- Hash the captured frame.
      const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
      const trace = graph.trace().find((row) => row.node === 'areaLights')?.reason
      results.push({ finish, mode, trace, presented, ...picture(bytes), ...footprint(bytes, background) })
    }
  } finally {
    graph.controls.close()
    await owner.destroy()
  }
  const { buffers, textures } = owner.bytes()
  return { api: owner.gpu.api, problems, results, released: { buffers: buffers + 0, textures: textures + 0 } }
}
