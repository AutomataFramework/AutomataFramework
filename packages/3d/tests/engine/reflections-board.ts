import { assetDigest } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { atmospherePresets, type Atmosphere } from '../../src/look/appearance-settings.ts'
import { modern, vintage } from '../../src/look.ts'
import { loadEnvironments } from '../../src/scene-loading/environment.ts'
import { slab3D } from '../vintage/hall.ts'
import { courtyard, picture, width, height } from './courtyard.ts'
import { room } from './painted-board.ts'
import { hdr } from './panoramas.ts'

export function floor() {
  const scene = room('calibration', false)
  const {
    meshes,
    surfaces: { materials },
  } = scene.built
  meshes.length = 0
  for (const [index, material] of ['iron', 'stone'].entries()) {
    Object.assign(materials[material]!, {
      colour: '#868686',
      linearColour: [0.24, 0.24, 0.24],
      roughness: index ? 0.85 : 0.1,
      metallic: 1,
    })
    const x = index ? 0 : -7
    meshes.push(slab3D(x, 0.9, -5, 7, 0.1, 11, material, index + 1))
    meshes.push(slab3D(index ? 1 : -2, 1, -0.8, 1, 2.4, 0.6, 'glow', index + 3))
  }
  for (const mesh of meshes) mesh.condition = 'pristine'
  Object.assign(materials.glow!, { colour: '#ff1305', linearColour: [1, 0.006, 0.002], roughness: 1 })
  return scene
}

function patch(bytes: Uint8Array, x: number) {
  let red = 0,
    blue = 0,
    darkest = 765
  for (let y = 250; y < 306; y++)
    for (let column = x - 12; column < x + 12; column++) {
      const offset = (y * width + column) * 4
      red += bytes[offset]!
      blue += bytes[offset + 2]!
      darkest = Math.min(darkest, bytes[offset]! + bytes[offset + 1]! + bytes[offset + 2]!)
    }
  return { red: red / 1344, blue: blue / 1344, darkest }
}

function reflection(bytes: Uint8Array) {
  let pixels = 0
  const tail: number[] = []
  // Below both pillars, only the left half of the floor is polished.
  for (let y = 240; y < height; y++) {
    // Compare the solid footprint separately from the fade, which depends on film exposure.
    if (y >= height - 24) {
      tail.push(bytes[(y * width + 234) * 4]!)
      continue
    }
    for (let x = 160; x < width / 2; x++) {
      const offset = (y * width + x) * 4
      if (bytes[offset]! > bytes[offset + 2]! + 20) pixels++
    }
  }
  const side = (300 * width + 264) * 4
  return { pixels, tail, side: bytes[side]!, blue: bytes[side + 2]! }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const atmospheres = new Map<string, Atmosphere>()
    for (const id of ['sky', 'filtered']) {
      const air = structuredClone(atmospherePresets['vintage-day']!)
      air.fog.density = 0
      air.ambientStrength = 1
      if (id === 'filtered') air.environment = { map: 'blue.hdr' }
      atmospheres.set(id, { ...air, id })
    }
    const stage = { release() {} }
    await loadEnvironments(
      stage,
      atmospheres,
      { assets: [], content: [] },
      async () => new Blob([hdr([10, 52, 153, 128, 10, 52, 153, 128])]),
    )
    const { graph, selection, problems, readHalf, matrix, solid, shot, orphaned } = await courtyard(
      owner,
      { looks: new Map(), atmospheres },
      floor(),
    )
    async function capture(contact: boolean) {
      const bytes = await graph.readScreen()
      let darkened = 0
      if (!contact) return { bytes, darkened }
      const [hits, reflected, copy] = await Promise.all([
        readHalf('reflection-hits'),
        readHalf('reflected'),
        readHalf('copy'),
      ])
      for (const image of [hits, reflected, copy])
        if (image.some((word) => (word & 0x7c00) === 0x7c00)) problems.push('Non-finite reflection')
      for (let i = 0; i < reflected.length; i += 4) if (copy[i]! < reflected[i]!) darkened++
      for (let i = 0; i < bytes.length; i += 4)
        if (bytes[i] === 255 && bytes[i + 1] === 0 && bytes[i + 2] === 255) throw Error('Magenta pixel')
      return { bytes, darkened }
    }
    selection.frame('high', false)
    graph.sync(selection, 'high')
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        const modes = ['default', 'off', 'screen', 'screen-env']
        // Physical lighting on WebGL2 fits to Low, which disables contact shadows.
        if (lighting === 'retro' || (lighting === 'physical' && api === 'webgpu')) modes.push('contact')
        for (const mode of modes) {
          const high = {
            ...preset.passes.high,
            antiAliasing: 'off' as const,
            exposure: 'areas' as const,
            bloom: 0,
            ambientOcclusion: 'off' as const,
            ...(mode === 'contact'
              ? { post: 'film' as const, hdr: true, contactShadows: 8 as const }
              : { contactShadows: 0 as const }),
            refraction: false,
            localShadows: 0,
            sunShadow: 'off' as const,
          }
          if (mode !== 'default') high.reflections = mode === 'off' ? 'off' : 'screen'
          selection.setLook3D({
            ...preset,
            lighting,
            atmosphere: mode === 'screen-env' ? 'filtered' : 'sky',
            gridLines: 0,
            edges: false,
            passes: { ...preset.passes, high },
          })
          graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
          // oxlint-disable-next-line no-await-in-loop -- Read this view before changing its attachments.
          const { bytes, darkened } = await capture(mode === 'contact')
          results.push({
            darkened,
            steps: selection.passes().contactShadows,
            lighting,
            mode,
            ...picture(bytes),
            presented: assetDigest(bytes),
            reflection: reflection(bytes),
            glossy: patch(bytes, 234),
            matte: patch(bytes, 406),
            miss: patch(bytes, 110),
            orphaned: orphaned(),
            active: selection.passes().reflections,
          })
        }
      }
      return { api: owner.gpu.api, results, problems }
    } finally {
      graph.controls.close()
      stage.release()
    }
  })
