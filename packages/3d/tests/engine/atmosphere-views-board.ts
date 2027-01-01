import { createSimulation, defineGame, drawFrame, engineFor, openRenderer } from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import {
  camera,
  clear3D,
  createRenderTexture,
  drawBox,
  drawSprite3D,
  module3D,
  releaseView,
  render,
  renderView,
  type Shot,
} from '../../src/index.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { atmospherePresets, resolveScene, scene3D } from '../../src/scene.ts'
import { manifest } from '../lib/blockout/game.ts'

const point = (x: number, y: number, z: number) => ({ x, y, z })
const shot = (x: number) => ({
  position3D: point(x, 0, 5),
  target3D: point(x, 0, 0),
  near: 0.1,
  far: 50,
  projection: { type: 'perspective' as const, fieldOfView: 45 },
})
const width = 320,
  height = 180

const samplePixel = (bytes: Uint8Array, index: number) => Array.from(bytes.slice(index * 4, index * 4 + 3))

export async function board(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const monitor = createRenderTexture(owner, 'yard', { width: 128, height: 72, colour: 'rgba8unorm' })
  const clear = atmospherePresets.day!
  const yard = { ...clear, id: 'yard', fog: { ...clear.fog, colour: [1, 0.025, 0.02], density: 0.45, falloff: 0 } }
  const scene = resolveScene(
    scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'room',
      objects: [
        {
          id: 'mist',
          position3D: shot(0).position3D,
          components: {
            atmosphereVolume3D: {
              shape: 'box',
              size3D: point(2, 2, 2),
              atmosphere: yard.id,
              groups: ['fog'],
              fade: 2,
            },
          },
        },
      ],
    }),
  )
  let main: Shot = shot(0)
  let fog = false
  const game = defineGame({
    modules: [
      module3D({
        looks: [createLook(vintage), createLook(modern)],
        beforeDraw3D: () =>
          renderView(owner, monitor, { camera: shot(12), quality: 'high', ...(fog && { atmosphere: yard.id }) }),
      }),
    ],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          camera(renderer, main)
          clear3D(renderer, '#426994')
          function box(x: number, y: number, z: number, size: number[], color: string) {
            drawBox(renderer, { position3D: point(x, y, z), scale3D: point(size[0]!, size[1]!, size[2]!), color })
          }
          box(0, 0, -1, [10, 6, 0.3], '#557798')
          box(0, -1.6, 1, [10, 0.2, 6], '#88776a')
          box(0, 0, 0, [3.4, 2.0, 0.2], '#202736')
          box(-2.4, -0.5, 0, [0.85, 2, 0.85], '#4a9060')
          box(2.4, -0.9, 0.4, [0.95, 1.2, 0.95], '#f6b551')
          box(12, -1.3, 0, [10, 0.3, 10], '#4a9060')
          for (const side of [-1, 1]) box(12 + side * 1.7, 0, -1, [0.8, 3, 1], '#8f795b')
          box(12, 0, -3, [2, 2, 2], '#356995')
          drawSprite3D(renderer, monitor, { position3D: point(0, 0, 0.15), pixelsPerUnit: 40, shading: 'raw' })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest: {
      ...manifest,
      size: [width, height],
      content: [{ kind: 'atmosphere3D', id: yard.id, path: 'yard.json' }],
    },
    read: async () => new Blob([JSON.stringify(yard)]),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const stage = renderer.shared(render)
  Object.assign(stage, { scene })
  stage.quality(3)
  const cases = (['physical', 'retro', 'painted'] as const).flatMap((lighting) =>
    (['clear', 'monitor', 'inside', 'fade', 'outside', 'bright', 'dark', 'reverse'] as const).map((mode) => ({
      lighting,
      mode,
    })),
  )
  const picture = document.createElement('canvas')
  picture.width = width
  picture.height = height
  const draw = () => drawFrame(simulation, renderer, 100)
  try {
    const results = await Array.fromAsync(cases, async ({ lighting, mode }) => {
      if (mode === 'clear') {
        const preset = lighting === 'physical' ? modern : vintage
        const high = {
          ...preset.passes.medium,
          views: 1,
          pixelRatio: 1,
          resolutionScale: 1,
          antiAliasing: 'off' as const,
          bloom: 0,
          refraction: false,
        }
        stage.setLook({ ...preset, lighting, atmosphere: clear.id, gridLines: 0, passes: { ...preset.passes, high } })
        stage.fit(width, height)
      }
      fog = mode !== 'clear' && mode !== 'reverse'

      scene.objects[0]!.world[12] = mode === 'inside' ? 0 : mode === 'fade' ? 1 : 4
      main = mode === 'reverse' ? { ...shot(0), atmosphere: yard.id } : shot(0)
      if (mode === 'bright') {
        const aperture = lighting === 'retro' ? 10 : 8
        main = { ...main, physical: { aperture, shutter: 1 / 250, sensitivity: 100 } }
      }
      if (mode === 'dark') {
        const aperture = lighting === 'painted' ? 13 : 16
        main = { ...main, physical: { aperture, shutter: 1 / 320, sensitivity: 100 } }
      }
      draw()
      draw()
      const [bytes, feed] = await Promise.all([stage.readScreen3D(), monitor.read()])
      if (bytes.length !== width * height * 4) throw Error('Unexpected board dimensions')
      const image = new ImageData(new Uint8ClampedArray(bytes), width, height)
      picture.getContext('2d')!.putImageData(image, 0, 0)
      const pixel = (x: number) => Array.from(bytes.slice((90 * width + x) * 4, (90 * width + x) * 4 + 3))
      const hash = await crypto.subtle.digest('SHA-256', bytes.slice())
      const centre = (36 * 128 + 64) * 4
      return {
        lighting,
        mode,
        room: pixel(38),
        screen: pixel(160),
        yard: Array.from(feed.slice(centre, centre + 3)),
        presented: new Uint8Array(hash).toHex(),
        png: picture.toDataURL().split(',')[1]!,
      }
    })
    fog = false
    main = { ...shot(0), projection: { type: 'orthographic', height: 4 } }
    async function sample(position: number, aperture: number) {
      scene.objects[0]!.world[12] = position
      main = { ...main, physical: { aperture, shutter: 1 / 125, sensitivity: 100 } }
      draw()
      draw()
      const [room, feed] = await Promise.all([stage.readScreen3D(), monitor.read()])
      return { room: samplePixel(room, 90 * width + 38), yard: samplePixel(feed, 36 * 128 + 64) }
    }
    const outside = await sample(4, 8)
    const monitorInside = await sample(12, 8)
    const mainInside = await sample(0, 8)
    const stoppedDown = await sample(4, 32)
    return { api: owner.gpu.api, results, outside, monitorInside, mainInside, stoppedDown }
  } finally {
    releaseView(owner, monitor)
  }
}
