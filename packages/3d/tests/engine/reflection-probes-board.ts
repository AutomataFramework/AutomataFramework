import { assetDigest } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { modern, vintage } from '../../src/look.ts'
import { readCubes } from '../../src/reflections/probes/record.ts'
import { courtyard, picture, width } from './courtyard.ts'
import { floor } from './reflections-board.ts'
export { probeRays } from './probe-rays.ts'

function sample(bytes: Uint8Array, x: number, top = 260) {
  const channels = [0, 0, 0]
  for (let y = top; y < top + 30; y++)
    for (let column = x - 6; column < x + 6; column++)
      for (let channel = 0; channel < 3; channel++)
        channels[channel]! += bytes[(y * width + column) * 4 + channel]! / 360
  return { red: channels[0]!, green: channels[1]!, blue: channels[2]! }
}

export const board = (api: Api, encoded: string) =>
  withOwner(api, async (owner) => {
    const view = new DataView(Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0)).buffer)
    const { rows } = readCubes(view, 8, view.getUint32(4, true))
    const field = {
      reflectionProbes: rows,
      hash: new Uint8Array(32),
      sky: new Uint8Array(),
      bentNormals: new Int8Array(),
      positions3D: [],
      coefficients: new Float32Array(),
      sunKeys: ['day'],
    }
    const { graph, selection, problems, matrix, solid, shot, orphaned } = await courtyard(
      owner,
      undefined,
      floor(),
      undefined,
      field,
    )
    const results = []
    try {
      selection.frame('high', false)
      graph.sync(selection, 'high')
      graph.controls.resize(width, 360)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const mode of ['off', 'probes', 'screen'] as const) {
          const high = {
            ...preset.passes.high,
            antiAliasing: 'off' as const,
            exposure: 'areas' as const,
            bloom: 0,
            ambientOcclusion: 'off' as const,
            contactShadows: 0 as const,
            refraction: false,
            localShadows: 0,
            sunShadow: 'off' as const,
            reflections: mode,
          }
          selection.setLook3D({ ...preset, lighting, edges: false, gridLines: 0, passes: { ...preset.passes, high } })
          graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          // oxlint-disable-next-line no-await-in-loop -- Read the current view before switching modes.
          const bytes = await graph.readScreen()
          results.push({
            lighting,
            mode,
            png: picture(bytes).png,
            presented: assetDigest(bytes),
            glossy: sample(bytes, 234),
            matte: sample(bytes, 406),
            miss: sample(bytes, 293),
            outside: sample(bytes, 40, 205),
            orphaned: orphaned(),
          })
        }
      }
    } finally {
      graph.controls.close()
    }
    return { results, problems, api: owner.gpu.api }
  })
