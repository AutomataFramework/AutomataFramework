import { openRenderOwner } from '../../../core/src/render.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { modern, vintage } from '../../src/look.ts'
import { lightSchema } from '../../src/materials/light.ts'
import { room } from './painted-board.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

export async function board(api: Api) {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  const scene = room('stone-interior', false)
  scene.lamps.length = 0
  const { graph, selection, problems, matrix, solid, shot } = await courtyard(owner, undefined, scene)
  const results = []
  try {
    selection.frame('high', false)
    graph.sync(selection, 'high')
    graph.controls.resize(width, height)
    for (const lighting of ['physical', 'retro', 'painted'] as const) {
      const preset = lighting === 'physical' ? modern : vintage
      const high = { ...preset.passes.low, resolutionScale: 1, lights: 32, bloom: 0, antiAliasing: 'off' as const }
      selection.setLook3D({ ...preset, lighting, gridLines: 0, passes: { ...preset.passes, high } })
      for (const mode of ['point', 'cone', 'inner', 'outer'] as const) {
        const lamp = {
          id: 'beam',
          position3D: { x: 0, y: 1.8, z: 1 },
          range: 6,
          colour: '#ff4222',
          lumens: 8500,
        }
        const spot = {
          ...lamp,
          type: 'spot',
          direction3D: { x: 0, y: 0, z: -1 },
          cone: { inner: mode === 'inner' ? 0.8 : 0.97, outer: mode === 'outer' ? 0.95 : 0.77 },
        }
        const light = lightSchema.parse(mode === 'point' ? { ...lamp, type: 'point' } : spot)
        selection.state()!.stageLights!([light], [])
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        // oxlint-disable-next-line no-await-in-loop -- Read the current lamp before replacing it.
        const bytes = await graph.readScreen()
        // oxlint-disable-next-line no-await-in-loop -- Hash the same presented frame.
        const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
        const red = (x: number, y = 180) => bytes[(y * width + x) * 4]!
        results.push({
          lighting,
          mode,
          presented,
          ...picture(bytes),
          samples: [320, 360, 390, 410, 440, 460].map((x) => red(x)),
        })
      }
    }
  } finally {
    graph.controls.close()
    await owner.destroy()
  }
  const { buffers, textures } = owner.bytes()
  return { api: owner.gpu.api, problems, results, released: { buffers: buffers + 0, textures: textures + 0 } }
}
