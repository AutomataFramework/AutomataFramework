import { openRenderOwner } from '../../../core/src/render.ts'
import { Fn, float, int, vec3, vec4 } from 'three/tsl'
import { spotPictures } from '../../src/light/spots/pictures.ts'
import { lampSampler } from '../../src/shaders/spots/cookie.ts'
import { pictureInputs, pictureLimit } from '../../src/shaders/spots/layout.ts'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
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
      const high = {
        ...preset.passes.low,
        resolutionScale: 1,
        lights: 32,
        clusteredLights: lighting === 'physical' && api === 'webgpu',
        bloom: 0,
        antiAliasing: 'off' as const,
      }
      selection.setLook3D({
        ...preset,
        atmosphere: lighting === 'physical' ? 'night' : preset.atmosphere,
        lighting,
        gridLines: 0,
        passes: { ...preset.passes, high },
      })
      for (const mode of [
        'point',
        'cone',
        'inner',
        'outer',
        'off',
        'empty',
        'profile',
        'cookie',
        'both',
        'reset',
        'sixteen',
        'overflow',
      ] as const) {
        const pictured = ['profile', 'cookie', 'both', 'off'].includes(mode)
        const overflow = mode === 'sixteen' || mode === 'overflow'
        if (mode === 'empty')
          selection.setLook3D({ passes: { ...preset.passes, high: { ...high, lightCookies: true } } })
        // Exercise the renderer's picture cap independently of the four-light WebGL2 physical preset.
        if (overflow && selection.passes().lights < 17) {
          const passes = { ...selection.passes(), lights: 32 }
          selection.state()!.configure!({ ...selection.frameLook()!, passes })
          graph.sync({ ...selection, passes: () => passes }, 'high')
        } else graph.sync(selection, 'high')
        const lamp = {
          id: 'beam',
          position3D: { x: 0, y: 1.8, z: 1 },
          range: 6,
          colour: '#ff4222',
          lumens: lighting === 'physical' ? 32000 : 8500,
        }
        const spot = {
          ...lamp,
          type: 'spot',
          ...(pictured && mode !== 'cookie' && { profile: [0, 0, 1, 1, 1] }),
          ...(pictured &&
            mode !== 'profile' && {
              cookie: [
                [1, 1, 0, 0],
                [1, 1, 0, 0],
                [0, 0, 1, 1],
                [0, 0, 1, 1],
              ],
            }),
          direction3D: { x: 0, y: 0, z: -1 },
          cone: { inner: mode === 'inner' ? 0.8 : 0.97, outer: mode === 'outer' ? 0.95 : 0.77 },
        }
        const light = lightSchema.parse(mode === 'point' ? { ...lamp, type: 'point' } : spot)
        const lights = [light]
        if (overflow) {
          lights[0] = lightSchema.parse({ ...spot, cookie: [[0]] })
          const count = mode === 'overflow' ? 16 : 15
          for (let index = 0; index < count; index++)
            lights.push(lightSchema.parse({ ...spot, id: 'a-' + index, lumens: 0, profile: [1] }))
        }
        selection.state()!.stageLights!(lights, [])
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        // oxlint-disable-next-line no-await-in-loop -- Read the current lamp before replacing it.
        const bytes = await graph.readScreen()
        // oxlint-disable-next-line no-await-in-loop -- Hash the same presented frame.
        const presented = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
        const red = (x: number, y = 180) => bytes[(y * width + x) * 4]!
        let clipped = 0
        for (let index = 0; index < bytes.length; index += 4)
          if (bytes[index] === 255 || bytes[index + 1] === 255 || bytes[index + 2] === 255) clipped++
        results.push({
          clipped,
          lighting,
          mode,
          presented,
          ...picture(bytes),
          centre: red(320),
          upperLeft: red(275, 145),
          upperRight: red(365, 145),
          lowerLeft: red(275, 215),
          lowerRight: red(365, 215),
          dropped: graph.trace().flatMap((row) => row.droppedLampPictures ?? []),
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

export const limits = (api: Api) =>
  withOwner(api, async (owner) => {
    const direct: string[] = []
    const points = spotPictures(owner, { ...modern.passes.low, lights: 32, clusteredLights: false }, true)
    points.bind(['SPOT_CONES', 'DIRECT_LAMPS'], direct, {})
    points.destroy()
    const features = ['LAMP_PICTURES']
    const lampPictures = new Float32Array(pictureLimit * 4)
    lampPictures.set([1, 1, 0, 0])
    const lampAtlas = owner.texture('white cookie', { width: 4, height: 4, format: 'rgba8unorm', use: ['read'] })
    lampAtlas.write(new Uint8Array(64).fill(255))
    try {
      const bytes = await drawScreen(
        owner,
        {
          name: 'cookie projection limits',
          features,
          parameters: [],
          inputs: pictureInputs,
          build({ input }) {
            const sample = lampSampler(input, features)!
            return {
              colour: Fn(() => {
                const cone = vec4(0, 0, -3, 0.8)
                const check = (x: number, z: number, expected: number) =>
                  sample(int(0), cone, vec3(x, 0, z))
                    .equal(expected)
                    .select(float(1), float(0))
                return vec4(check(0, 1, 1), check(0, -1, 0), check(0, 0, 0), check(1, 1, 0))
              })(),
            }
          },
        },
        { width: 1, height: 1 },
        { choice: { features }, inputs: { lampPictures, lampAtlas } },
      )
      return { direct, checks: Array.from(bytes) }
    } finally {
      lampAtlas.destroy()
    }
  })
