import { openRenderOwner } from '@automataframework/core/render'
import { atmospherePresets } from '../../src/scene.ts'
import { modern, vintage } from '../../src/look.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

export async function board(api: 'webgpu' | 'webgl2') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  const { graph, selection, problems, matrix, solid, shot, orphaned } = await courtyard(owner)
  const rows = []
  try {
    selection.frame('high', false)
    graph.sync(selection, 'high')
    graph.controls.resize(width, height)
    const sun = { ...atmospherePresets.day!.sun!, direction3D: { x: -0.34, y: 0.32, z: -1 } }
    for (const preset of [modern, vintage]) {
      for (const mode of ['baseline', 'screen', 'off', 'froxel'] as const) {
        const high = {
          ...preset.passes.low,
          resolutionScale: 1,
          sunShadow: preset === modern ? ('cascades' as const) : ('map' as const),
          fogModel: 'height' as const,
          ...(mode !== 'baseline' && { lightShafts: mode === 'off' ? ('off' as const) : ('screen' as const) }),
          ...(mode === 'froxel' && { volumetricFog: 'froxel' as const }),
        }
        selection.setLook3D({ ...preset, gridLines: 0, passes: { ...preset.passes, high } })
        graph.sync(selection, 'high')
        selection.state()!.stageLights!([sun], [])
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        // oxlint-disable-next-line no-await-in-loop -- Read before changing the graph.
        const bytes = await graph.readScreen()
        // oxlint-disable-next-line no-await-in-loop -- Hash the captured RGBA bytes.
        const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
        const trace = graph
          .trace()
          .filter((row) => row.node === 'light-shafts')
          .map(({ passes, skipped, reason }) => ({ passes, skipped, reason }))
        const passes = graph.trace().map((row) => row.node)
        rows.push({ lighting: preset.lighting, mode, trace, passes, presented, ...picture(bytes) })
        problems.push(...orphaned())
      }
    }
  } finally {
    graph.controls.close()
    await owner.destroy()
  }
  const { buffers, textures } = owner.bytes()
  return { api: owner.gpu.api, problems, rows, released: { buffers: buffers + 0, textures: textures + 0 } }
}
