import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  hashState,
  openRenderer,
  seededRandom,
  type Manifest,
} from '@automataframework/core'
import { colourMatrixFilter, lcdFilter, openRenderOwner, paletteSnapFilter } from '@automataframework/core/render'
import { capture } from '../../../../core/src/remote-ports/capture.ts'
import { drawScreen, withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { module3D, plainLook, render } from '../../../src/index.ts'
import { vintageLook } from '../../../src/vintage.ts'
import { modernLook } from '../../../src/modern.ts'
import { cameraRig3D, openPhotoCamera, releaseCamera3D, setPhotoCamera, useCamera3D } from '../../../src/scene.ts'
import { photoFilter } from '../../../src/filters/photo.ts'
import { applyPhotoFilter3D, filters } from './photo-reference.ts'

export function colours(api: Api) {
  return withOwner(api, async (owner) => {
    const size = { width: 1000, height: 1 }
    const random = seededRandom(398)
    const bytes = Uint8Array.from({ length: size.width * 4 }, () => Math.floor(random() * 256))
    const picture = owner.texture('seeded colours', { ...size, format: 'rgba8unorm', use: ['read'] })
    picture.write(bytes)
    const photo = photoFilter()
    async function check(filter: (typeof filters)[number], exposure: number) {
      photo.select({ filter, exposure })
      const { rows } = photo.step.settings as { rows: number[][] }
      const output = await drawScreen(owner, colourMatrixFilter.shader, size, {
        inputs: { picture, red: rows[0]!, green: rows[1]!, blue: rows[2]!, exposure },
      })
      let worst = 0
      for (let index = 0; index < bytes.length; index += 4) {
        const channel = (offset: number) => bytes[index + offset]! / 255
        const expected = applyPhotoFilter3D([channel(0), channel(1), channel(2), channel(3)], filter, exposure).slice(
          0,
          3,
        )
        if (output[index + 3] !== bytes[index + 3]) throw Error(`Photo changed alpha at pixel ${index / 4}.`)
        expected.forEach((value, offset) => {
          worst = Math.max(worst, Math.abs(output[index + offset]! - Math.round(value * 255)))
        })
      }
      return worst
    }
    try {
      const errors = []
      for (const filter of filters) {
        // oxlint-disable-next-line no-await-in-loop -- the six settings share one GPU program
        errors.push(await check(filter, -0.625), await check(filter, 1.375))
      }
      return { api: owner.gpu.api, errors }
    } finally {
      picture.destroy()
    }
  })
}

const origin = { x: 0, y: 0, z: 0 }
const files = [
  {
    kind: 'cameras3D',
    format: 3,
    id: 'view',
    mode: 'fixed',
    fixed: { position3D: { ...origin, z: 4 }, target3D: origin },
  },
  { kind: 'palette', format: 1, id: 'ink', colours: ['#98643c'] },
]
const manifest: Manifest = {
  format: 1,
  id: 'photograph',
  name: 'Photograph',
  size: [160, 90],
  grows: 'both',
  languages: ['en'],
  start: 'play',
  assets: [],
  content: files.map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
}
const file = (path: string) =>
  JSON.stringify(path === 'automata.json' ? manifest : files.find((item) => item.id + '.json' === path))

export async function photographs(api: Api) {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  let filter = 'none'
  let exposure = 0
  const game = defineGame({
    modules: [
      module3D({
        looks: [plainLook(), vintageLook(), modernLook()],
        filters: [paletteSnapFilter, lcdFilter],
        photoCamera: (rig) => setPhotoCamera(openPhotoCamera(rig), { filter, exposure }),
      }),
    ],
  })
  const { plan, content } = await engineFor(game).build({ read: async (path) => new TextEncoder().encode(file(path)) })
  using simulation = createSimulation(plan, content, { players: 1, seed: 398 })
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest,
    read: async (path) => new Blob([file(path)]),
  })
  const stage = renderer.shared(render)
  stage.limitPixelRatio(1)
  stage.quality(1)
  cameraRig3D(simulation, 'view')
  const programs = () => owner.renderer.info.memory.programs
  async function photograph(name: (typeof filters)[number], stops = 0) {
    filter = name
    exposure = stops
    const before = hashState(simulation)
    drawFrame(simulation, renderer, 1000)
    const captured = await capture(renderer, stage, { format: 'raw' })
    const pixels = new Uint8Array(captured.bytes[0]!)
    const screen = await stage.readScreen3D()
    const trace = stage.trace3D()
    const expected = applyPhotoFilter3D([152 / 255, 100 / 255, 60 / 255, 1], name, stops)
      .slice(0, 3)
      .map((value) => Math.round(value * 255))
    const matches = (image: Uint8Array) =>
      image.length > 0 &&
      image.every((byte, index) => (index % 4 === 3 ? byte === 255 : Math.abs(byte - expected[index % 4]!) <= 1))
    return {
      pixels: matches(pixels) && matches(screen),
      size: pixels.length === canvas.width * canvas.height * 4,
      skipped: trace.find((row) => row.node === 'photo')?.skipped,
      focus: trace.find((row) => row.node === 'focus')?.reason,
      unchanged: before === hashState(simulation),
    }
  }
  async function series(look: string, width: number, height: number, display: boolean) {
    stage.setLook3D(look)
    stage.setLook3D({
      filters: [
        ...(display ? [{ id: 'display', name: 'lcd', on: true, settings: { persistence: 0, mask: 0, grid: 0 } }] : []),
        { id: 'inks', name: 'paletteSnap', on: true, settings: { palette: 'ink', dither: 0.25 } },
      ],
    })
    stage.fit(width, height, { left: 10, top: 12, width: width - 16, height: height - 18 })
    const ordinary = await photograph('none')
    const initial = programs()
    const request = useCamera3D(simulation, { mode: 'photo' })
    cameraRig3D(simulation, 'view')
    const photos = []
    for (const name of filters) {
      // oxlint-disable-next-line no-await-in-loop -- every capture reads the same canvas
      photos.push(await photograph(name))
    }
    const brighter = await photograph('none', 0.5)
    const darker = await photograph('none', -1)
    releaseCamera3D(simulation, request, { blendTicks: 0 })
    cameraRig3D(simulation, 'view')
    const closed = await photograph('none')
    return {
      look: stage.looks!.current(),
      fills: canvas.width === width && canvas.height === height,
      programs: programs() - initial,
      ordinary,
      photos,
      brighter,
      darker,
      closed,
    }
  }
  return {
    api: owner.gpu.api,
    series: [
      await series('plain', 180, 320, false),
      await series('vintage', 320, 180, true),
      await series('modern', 256, 192, false),
    ],
  }
}
