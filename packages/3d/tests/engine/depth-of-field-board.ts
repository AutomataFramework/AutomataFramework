import { DataUtils } from 'three/webgpu'
import { channels } from '../../src/materials/colour.ts'
import { projection } from '../../src/cameras/camera.ts'
import { modern, vintage } from '../../src/look.ts'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { room } from './painted-board.ts'
import { slab3D } from '../vintage/hall.ts'
import { courtyard, width, height, picture } from './courtyard.ts'

const distances = [2, 5, 9]
const camera = { position3D: { x: 0, y: 0, z: 0 }, target3D: { x: 0, y: 0, z: -5 } }
function chart() {
  const scene = room('calibration', true)
  const meshes = scene.built.meshes
  meshes.length = 0
  for (const [index, distance] of distances.entries()) {
    for (let stripe = -12; stripe < 12; stripe++) {
      const x = (index - 1) * 200 + stripe * 8
      slab(x, -120, 8, 240, distance, stripe % 2 ? 'stone' : 'slate')
    }
  }
  const { materials } = scene.built.surfaces
  materials.slate!.colour = '#484850'
  materials.slate!.linearColour = channels(materials.slate!.colour)
  materials.white!.emissive = '#fff1c2'
  materials.white!.emissiveStrength = 72
  function slab(x: number, y: number, across: number, down: number, distance: number, colour: string) {
    const unit = (2 * distance * Math.tan((25 * Math.PI) / 180)) / height
    const mesh = slab3D(
      x * unit,
      y * unit,
      -distance - 0.01,
      across * unit,
      down * unit,
      0.01,
      colour,
      meshes.length + 1,
    )
    mesh.paintedLight = new Uint8Array(mesh.sky.length * 3).fill(160)
    meshes.push(mesh)
  }
  slab(-330, -190, 660, 65, 14, 'iron')
  for (const x of [-200, -100, 0, 100, 200]) slab(x - 2, -154, 4, 4, 12, 'white')
  return scene
}

function panel(bytes: Uint8Array, centre: number) {
  let contrast = 0,
    brightness = 0
  for (let y = 120; y < 240; y++)
    for (let x = centre - 72; x < centre + 72; x++) {
      const index = 4 * (y * width + x)
      contrast += Math.abs(bytes[index]! - bytes[index + 32]!)
      brightness += luma(bytes, index)
    }
  return { contrast: contrast / (120 * 144), brightness: brightness / (120 * 144) }
}

function centreChanges(bytes: Uint8Array, original: Uint8Array) {
  let changed = 0
  for (let y = 60; y < 300; y++)
    for (let x = 224; x < 416; x++) {
      const index = 4 * (y * width + x)
      for (let channel = 0; channel < 4; channel++) if (bytes[index + channel] !== original[index + channel]) changed++
    }
  return changed
}

function luma(bytes: Uint8Array, index: number) {
  return 0.2126 * bytes[index]! + 0.7152 * bytes[index + 1]! + 0.0722 * bytes[index + 2]!
}

function silhouette(bytes: Uint8Array, original: Uint8Array) {
  // The sky is a gradient. Allow any source sky colour within the reach of the disc.
  const colours = new Set<number>()
  let outside = 0,
    increase = 0
  for (let y = 34; y < 60; y++)
    for (let x = 224; x < 416; x++) {
      const index = 4 * (y * width + x)
      colours.add(original[index]! * 65536 + original[index + 1]! * 256 + original[index + 2]!)
    }
  const sky = [...colours].map((colour) => [colour >> 16, (colour >> 8) & 255, colour & 255])
  for (let y = 46; y < 60; y++)
    for (let x = 224; x < 416; x++) {
      const index = 4 * (y * width + x)
      increase = Math.max(increase, luma(bytes, index) - luma(original, index))
      if (!sky.some((sample) => sample.every((level, channel) => Math.abs(level - bytes[index + channel]!) <= 6)))
        outside++
    }
  return { outside, increase }
}

function highlight(bytes: Uint8Array) {
  let area = 0,
    holes = 0,
    outside = 0,
    radius = 0,
    intersection = 0,
    union = 0
  for (let y = 316; y < 348; y++)
    for (let x = 304; x < 336; x++) {
      const distance = Math.hypot(x - 319.5, y - 331.5)
      const bright = luma(bytes, 4 * (y * width + x)) > 160
      if (bright || distance <= 10) union++
      if (bright && distance <= 10) intersection++
      if (bright) {
        area++
        radius = Math.max(radius, distance)
        if (distance > 11.5) outside++
      } else if (distance < 7.5) holes++
    }
  return { area, radius, holes, outside, overlap: intersection / union }
}

async function digest(bytes: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).toHex()
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { graph, selection, problems, solid, readHalf } = await courtyard(owner, undefined, chart())
    const bounds = { left: 0, top: 0, right: width, bottom: height }
    const results = []
    const sources = new Map<string, string>()
    const { _objects } = owner.renderer as unknown as {
      _objects: {
        _renderObjects: Set<{
          material: { name: string }
          getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
        }>
      }
    }
    selection.frame('ultra', false)
    graph.sync(selection, 'ultra')
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        let original: Uint8Array
        function configure(depthOfField?: 'off' | 'photo' | 'always', film = false) {
          const exposure: 'bloom-histogram' | 'reduction' = lighting === 'physical' ? 'bloom-histogram' : 'reduction'
          const ultra = {
            ...preset.passes.low,
            hdr: lighting === 'physical' || film,
            ...(film && { post: 'film' as const, bloom: 1, exposure }),
            antiAliasing: 'off' as const,
            ...(depthOfField && { depthOfField }),
          }
          selection.setLook3D({ ...preset, lighting, gridLines: 0, filters: [], passes: { ...preset.passes, ultra } })
        }
        async function capture(mode: string, focusDistance = 5, aperture = 1.4) {
          const cutscene = mode === 'cutscene'
          const photo = [
            'near',
            'middle',
            'far',
            'neutral',
            'narrow',
            'subpixel',
            'orthographic',
            'hdr-middle',
            'hdr-narrow',
          ].includes(mode)
          const shot = {
            ...camera,
            ...(mode.startsWith('ortho') && {
              projection: { type: 'orthographic' as const, height: 2.5 * Math.tan((25 * Math.PI) / 180) },
            }),
            cutscene,
            ...(photo && { focusDistance, focusStrength: mode === 'neutral' ? 0 : 1 }),
            physical: { aperture, shutter: aperture ** 2 / 40000, sensitivity: 100 },
          }
          graph.draw(
            { solid, projection: projection(shot, [width, height], bounds), faded: [] },
            shot,
            { postSolid() {}, beforePresent() {} },
            undefined,
            undefined,
            photo ? { filter: 'none', exposure: 0 } : undefined,
          )
          const bytes = await graph.readScreen()
          const trace = graph.trace().find((row) => row.node === 'depth-of-field')
          const ran = trace && !trace.skipped
          const format = ran ? owner.targets.get('depth-of-field').description.format : undefined
          if (mode === 'baseline') original = bytes
          let highlights = 0,
            energy = 0
          const linear = ran ? 'depth-of-field' : 'colour'
          if (
            (lighting === 'physical' || mode.startsWith('hdr-')) &&
            owner.targets.get(linear).description.format === 'rgba16float'
          ) {
            const half = await readHalf(linear)
            if (half.some((word) => (word & 0x7c00) === 0x7c00)) throw Error('Non-finite focus sample')
            for (let y = 316; y < 348; y++)
              for (let x = 304; x < 336; x++) {
                const red = half[4 * (y * width + x)]!
                energy += DataUtils.fromHalfFloat(red)
                if (red > 0x3c00 && red < 0x7c00) highlights++
              }
          }
          for (const item of _objects['_renderObjects']) {
            if (item.material.name !== 'depth-of-field') continue
            const { vertexShader, fragmentShader } = item.getNodeBuilderState()
            sources.set(fragmentShader, vertexShader)
          }
          let invalid = 0
          for (let i = 0; i < bytes.length; i += 4) {
            const red = bytes[i]!,
              green = bytes[i + 1]!,
              blue = bytes[i + 2]!
            if (red + green + blue === 0 || (red === 255 && !green && blue === 255)) invalid++
          }
          const panels = (shot.projection ? [72, 320] : [120, 320, 520]).map((x) => panel(bytes, x))
          return {
            lighting,
            mode,
            contrast: panels.map((sample) => sample.contrast),
            brightness: panels.map((sample) => sample.brightness),
            ...picture(bytes),
            invalid,
            meter: mode.startsWith('hdr-') ? (await readHalf('meter'))[0] : undefined,
            centreChanges: mode === 'narrow' || mode === 'subpixel' ? centreChanges(bytes, original) : undefined,
            bytes: owner.bytes(),
            textures: owner.renderer.info.memory.textures,
            ran,
            format,
            highlights,
            energy,
            fringe: mode === 'middle' || mode === 'narrow' ? silhouette(bytes, original) : undefined,
            disc: highlight(bytes),
            order: graph.trace().map((row) => row.node),
            presented: await digest(bytes.slice()),
          }
        }
        async function series() {
          configure()
          const baseline = await capture('baseline')
          configure('off')
          const off = await capture('off')
          configure('photo')
          const photos = [
            await capture('play'),
            await capture('near', 2),
            await capture('middle'),
            await capture('far', 9),
            await capture('narrow', 5, 16),
            // Force the near side of the depth rounding error even when the device rounds away.
            await capture('subpixel', 5.00001, 16),
            await capture('neutral'),
            await capture('cutscene'),
            await capture('resume'),
          ]
          graph.controls.resize(width / 2, height / 2)
          graph.controls.resize(width, height)
          photos.push(await capture('resized'), await capture('ortho-base'), await capture('orthographic'))
          if (lighting === 'painted' || (lighting === 'physical' && api === 'webgpu')) {
            configure('off', true)
            photos.push(await capture('hdr-off'))
            configure('photo', true)
            photos.push(await capture('hdr-middle'), await capture('hdr-narrow', 5, 16), await capture('hdr-resume'))
          }
          configure('always')
          const play = await capture('always')
          configure('off')
          return [baseline, off, ...photos, play, await capture('restored')]
        }
        // oxlint-disable-next-line no-await-in-loop -- Reconfigure only after reading the preceding look.
        results.push(...(await series()))
      }
    } finally {
      graph.controls.close()
    }
    const lines = await Promise.all(
      [...sources].map(async ([fragment, vertex]) => {
        const hashes = await Promise.all([vertex, fragment].map((source) => digest(new TextEncoder().encode(source))))
        return [api, 'depth-of-field', hashes.join(' ')].join(' | ')
      }),
    )
    return { api: owner.gpu.api, problems, results, lines: lines.toSorted(), released: owner.bytes() }
  })
