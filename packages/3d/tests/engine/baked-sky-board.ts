import { openRenderOwner } from '../../../core/src/render.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { lightmap, modern, vintage } from '../../src/look.ts'
import { atmospherePresets, type Atmosphere } from '../../src/look/appearance-settings.ts'
import { slab3D } from '../vintage/hall.ts'
import { room } from './painted-board.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

function air(id: string, top: Atmosphere['sky']['top']): Atmosphere {
  return {
    ...atmospherePresets['vintage-day']!,
    id,
    sky: { top, horizon: [0.15, 0.15, 0.15], ground: [0.05, 0.05, 0.05] },
  }
}

export async function board(api: Api) {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  const scene = room('stone-interior', false)
  scene.lamps.length = 0
  const panels = [255, 96, 0, 255, 255].map((share, index) => {
    const mesh = slab3D((index - 2.5) * 1.3, 0, -0.5, 1.26, 3.6, 0.2, 'stone', index + 300)
    mesh.sky.fill(share)
    if (index === 3) mesh.bentNormals.fill(0)
    return mesh
  })
  scene.built.meshes.push(...panels)
  const atlas = lightmap(1, 1, new Uint8Array([60, 60, 60, 24]))
  const bakedMeshes = new Map(panels.slice(0, 4).map((mesh) => [mesh, atlas]))
  const files = {
    looks: new Map(),
    atmospheres: new Map([
      ['warm', air('warm', [0.85, 0.12, 0.02])],
      ['cool', air('cool', [0.02, 0.12, 0.85])],
    ]),
  }
  const { graph, selection, problems, matrix, solid, shot } = await courtyard(
    owner,
    files,
    scene,
    undefined,
    undefined,
    { bakedMeshes },
  )
  const frames = []
  try {
    selection.frame('medium', false)
    graph.sync(selection, 'medium')
    graph.controls.resize(width, height)
    for (const lighting of ['physical', 'retro', 'painted'] as const) {
      const preset = lighting === 'physical' ? modern : vintage
      const medium = { ...preset.passes.low, resolutionScale: 1, bloom: 0, antiAliasing: 'off' as const }
      selection.setLook3D({
        ...preset,
        lighting,
        painted: { base: [0.8, 0.8, 0.8] },
        atmosphere: 'warm',
        gridLines: 0,
        edges: false,
        passes: { ...preset.passes, medium },
      })
      for (const share of [0, 0.5, 1]) {
        selection.setWeather('cool', share)
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        // oxlint-disable-next-line no-await-in-loop -- Read the same panels before advancing the blend.
        const bytes = await graph.readScreen()
        const samples = [160, 240, 320, 400, 480].map((x) => {
          const offset = ((width * height) / 2 + x) * 4
          return Array.from(bytes.slice(offset, offset + 3))
        })
        // oxlint-disable-next-line no-await-in-loop -- Hash the presented pixels of this blend.
        const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
        frames.push({ lighting, share, samples, presented, png: picture(bytes).png })
      }
    }
  } finally {
    graph.controls.close()
    await owner.destroy()
  }
  const { buffers, textures } = owner.bytes()
  return { api: owner.gpu.api, problems, frames, released: { buffers: buffers + 0, textures: textures + 0 } }
}
