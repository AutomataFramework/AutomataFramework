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
    const unit = (2 * distance * Math.tan((25 * Math.PI) / 180)) / height
    for (let stripe = -12; stripe < 12; stripe++) {
      const x = (index - 1) * 200 + stripe * 8
      const colour = stripe % 2 ? 'glow' : 'iron'
      const mesh = slab3D(
        x * unit,
        -120 * unit,
        -distance - 0.01,
        8 * unit,
        240 * unit,
        0.01,
        colour,
        meshes.length + 1,
      )
      mesh.paintedLight = new Uint8Array(mesh.sky.length * 3).fill(160)
      meshes.push(mesh)
    }
  }
  return scene
}

function contrast(bytes: Uint8Array, centre: number) {
  let sum = 0
  for (let y = 120; y < 240; y++)
    for (let x = centre - 72; x < centre + 72; x++) {
      const index = 4 * (y * width + x)
      sum += Math.abs(bytes[index]! - bytes[index + 32]!)
    }
  return sum / (120 * 144)
}

async function digest(bytes: Uint8Array<ArrayBuffer>) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).toHex()
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { graph, selection, problems, solid } = await courtyard(owner, undefined, chart())
    const matrix = projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
    const results = []
    const { renderer } = owner
    const target = renderer.setRenderTarget.bind(renderer)
    let composite: Parameters<typeof target>[0] = null
    renderer.setRenderTarget = (destination, ...rest) => {
      if (destination?.texture?.name === 'Depth Of Field / Composite') composite = destination
      target(destination, ...rest)
    }
    async function checkFinite() {
      if (!composite) throw Error('Missing focus composite')
      const samples = await renderer.readRenderTargetPixelsAsync(composite, 0, 0, width, height)
      const half = new Uint16Array(samples.buffer, samples.byteOffset, samples.byteLength / 2)
      if (half.some((word) => (word & 0x7c00) === 0x7c00)) throw Error('Non-finite focus sample')
    }
    const sources = new Map<string, string>()
    const { _objects } = owner.renderer as unknown as {
      _objects: {
        _renderObjects: Set<{
          object: { name: string }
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
        function configure(depthOfField?: 'off' | 'photo' | 'always') {
          const ultra = { ...preset.passes.low, antiAliasing: 'off' as const, ...(depthOfField && { depthOfField }) }
          selection.setLook3D({ ...preset, lighting, gridLines: 0, filters: [], passes: { ...preset.passes, ultra } })
        }
        async function capture(mode: string, focusDistance = 5, aperture = 1.4) {
          const cutscene = mode === 'cutscene'
          const photo = ['near', 'middle', 'far', 'neutral', 'narrow'].includes(mode)
          const shot = {
            ...camera,
            cutscene,
            ...(photo && { focusDistance, focusStrength: mode === 'neutral' ? 0 : 1 }),
            physical: { aperture, shutter: aperture ** 2 / 40000, sensitivity: 100 },
          }
          composite = null
          graph.draw(
            { solid, projection: matrix, faded: [] },
            shot,
            { postSolid() {}, beforePresent() {} },
            undefined,
            undefined,
            photo ? { filter: 'none', exposure: 0 } : undefined,
          )
          const bytes = await graph.readScreen()
          const trace = graph.trace().find((row) => row.node === 'depth-of-field')
          if (trace && !trace.skipped) await checkFinite()
          for (const item of _objects['_renderObjects']) {
            const name = item.object.name
            if (!name.startsWith('DOF /') && !name.startsWith('Gaussian Blur /')) continue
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
          return {
            lighting,
            mode,
            contrast: [120, 320, 520].map((x) => contrast(bytes, x)),
            ...picture(bytes),
            invalid,
            bytes: owner.bytes(),
            textures: owner.renderer.info.memory.textures,
            ran: trace && !trace.skipped,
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
            await capture('neutral'),
            await capture('cutscene'),
            await capture('resume'),
          ]
          graph.controls.resize(width / 2, height / 2)
          graph.controls.resize(width, height)
          configure('always')
          const play = await capture('always')
          configure('off')
          return [baseline, off, ...photos, play, await capture('restored')]
        }
        // oxlint-disable-next-line no-await-in-loop -- Reconfigure only after reading the preceding look.
        results.push(...(await series()))
      }
    } finally {
      renderer.setRenderTarget = target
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
