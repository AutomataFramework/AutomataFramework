import { assetDigest } from '@automataframework/core'
import { SphereGeometry } from 'three/webgpu'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { atmospherePresets, type Atmosphere } from '../../src/look/appearance-settings.ts'
import { modern, vintage } from '../../src/look.ts'
import { loadEnvironments } from '../../src/scene-loading/environment.ts'
import { courtyard, picture, width, height } from './courtyard.ts'
import { room } from './painted-board.ts'
import { exr, hdr } from './panoramas.ts'

function subjects() {
  const scene = room('calibration', false)
  const { meshes, surfaces } = scene.built
  meshes.length = 0
  for (const [index, material] of ['iron', 'stone'].entries()) {
    Object.assign(surfaces.materials[material]!, {
      metallic: index ? 0 : 1,
      roughness: index ? 0.95 : 0.12,
      linearColour: [0.55, 0.55, 0.55],
      colour: '#c4c4c4',
    })
    const sphere = new SphereGeometry(1.16, 48, 32).toNonIndexed()
    sphere.translate(index ? 1.44 : -1.44, 1.72, 0)
    const attribute = (name: string) => new Float32Array(sphere.getAttribute(name).array)
    const count = sphere.getAttribute('position').count
    meshes.push({
      owner: index + 1,
      material,
      condition: 'pristine',
      positions: attribute('position'),
      normals: attribute('normal'),
      tangents: new Float32Array(count * 3),
      uv: attribute('uv'),
      sky: new Uint8Array(count).fill(255),
      bentNormals: new Int8Array(count * 2),
      lightmapUV: new Float32Array(count * 2),
    })
    sphere.dispose()
  }
  return scene
}

function sample(bytes: Uint8Array, centre: number) {
  const rgb = [0, 0, 0]
  for (let y = 154; y < 206; y++)
    for (let x = centre - 24; x < centre + 24; x++)
      for (let channel = 0; channel < 3; channel++) rgb[channel]! += bytes[4 * (y * width + x) + channel]! / (52 * 48)
  return { red: rgb[0]!, green: rgb[1]!, blue: rgb[2]!, sum: rgb[0]! + rgb[1]! + rgb[2]! }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const atmospheres = new Map<string, Atmosphere>()
    const modes = ['default', 'hdr', 'hdr-turned', 'hdr-strong', 'exr']
    for (const id of modes) {
      const air = structuredClone(atmospherePresets['vintage-day']!)
      air.sun = { ...atmospherePresets.day!.sun!, lux: 2500 }
      air.fog.density = 0
      air.ambientStrength = 1
      if (id !== 'default')
        air.environment = {
          map: id === 'exr' ? 'lime.exr' : 'split.hdr',
          turn: id === 'hdr-turned' ? 180 : 0,
          strength: id === 'hdr-strong' ? 2.5 : 1,
        }
      atmospheres.set(id, { ...air, id })
    }
    const stage = { release() {} }
    const manifest = { assets: [], content: [] }
    await loadEnvironments(
      stage,
      atmospheres,
      manifest,
      async (path) => new Blob([path.endsWith('.hdr') ? hdr([178, 48, 12, 128, 10, 52, 153, 128]) : exr()]),
    )
    const { graph, selection, problems, matrix, solid, shot } = await courtyard(
      owner,
      { looks: new Map(), atmospheres },
      subjects(),
    )
    graph.sync(selection, 'medium')
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const mode of [...modes, 'default']) {
          const medium = {
            ...preset.passes.medium,
            antiAliasing: 'off' as const,
            exposure: 'off' as const,
            bloom: 0,
            ambientOcclusion: 'off' as const,
          }
          selection.setLook3D({
            ...preset,
            lighting,
            atmosphere: mode,
            gridLines: 0,
            edges: false,
            passes: { ...preset.passes, medium },
          })
          graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          // oxlint-disable-next-line no-await-in-loop -- Read each exposure before changing the atmosphere.
          const bytes = await graph.readScreen()
          results.push({
            lighting,
            mode,
            ...picture(bytes),
            presented: assetDigest(bytes),
            metal: sample(bytes, 228),
            matte: sample(bytes, 412),
            lowered: selection.lowered(),
          })
        }
      }
      return { api: owner.gpu.api, results, problems }
    } finally {
      graph.controls.close()
      stage.release()
    }
  })
