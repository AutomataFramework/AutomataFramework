import { rendererHost, step, type Renderer } from '@automataframework/core'
import { drawRect2D, type Scene2D } from '../../src/index.ts'
import { drawLight2D, lightReport2D, setLightQuality2D } from '../../src/light/index.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { stage, dark, torch, pillar } from './radial-stage.ts'
import { advance, recording, room } from './radial-recording.ts'

const spot = { ...torch, type: 'spot', direction: 0, innerAngle: 32, outerAngle: 32 } as const
const centre = { x: 64, y: 64 }
function floor(renderer: Renderer) {
  drawRect2D(renderer, 0, 0, 128, 128)
  drawLight2D(renderer, dark, centre)
}
const red = (pixels: Uint8Array, x: number, y: number) => pixels[4 * (128 * y + x)]!
const compass = (pixels: Uint8Array) => [
  red(pixels, 96, 64),
  red(pixels, 64, 96),
  red(pixels, 32, 64),
  red(pixels, 64, 32),
]

export async function cones(api: Api) {
  using game = await stage(api, 128, 128)
  const directions = []
  let blended = 0
  for (const direction of [0, 90, 180, 270]) {
    // oxlint-disable-next-line no-await-in-loop -- turn one lamp on the same stage
    const pixels = await game.frame((renderer) => {
      floor(renderer)
      drawLight2D(renderer, { ...spot, direction }, centre)
    })
    blended += pixels.filter((value) => value !== 0 && value !== 255).length
    directions.push(compass(pixels))
  }
  const programs = game.owner.programs
  const entry = programs.seen().find((item) => item.id.includes('lightShader2D'))!
  const shader = programs.text(entry.id)!.fragment
  const gradient = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, { ...spot, innerAngle: 0, outerAngle: 120, falloff: 'linear', bands: 4 }, centre)
  })
  const scene: Scene2D = {
    format: 1,
    kind: 'scene2D',
    id: 'hall',
    objects: [
      { id: 'scout', position2D: centre, rotation: 60 },
      { id: 'hand', parent: 'scout', rotation: 10, components: { light2D: { ...spot, direction: 20 } } },
    ],
  }
  using turned = await stage(api, 128, 128, true, true, scene)
  const rotated = compass(await turned.frame(floor))
  using smooth = await stage(api, 128, 128, false)
  const pixel = await smooth.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, { ...spot, softness: 6 }, { x: 64.5, y: 64.5 })
  })
  return {
    blended,
    directions,
    rotated,
    centre: red(pixel, 64, 64),
    gradient: red(gradient, 96, 96),
    step: shader.includes('step('),
    smoothstep: shader.includes('smoothstep('),
  }
}

export async function edges(api: Api) {
  using game = await stage(api, 128, 128)
  const draw = (softness: number, bands?: number) =>
    game.frame((renderer) => {
      floor(renderer)
      drawLight2D(renderer, { ...torch, softness, ...(bands && { bands }) }, { x: 8, y: 64 })
      pillar(renderer, 40, 64, 4, 48)
    })
  const pixels = await draw(8)
  const column = (image: Uint8Array, x: number) => Array.from({ length: 32 }, (_, i) => red(image, x, i + 48))
  const ramp = (image: Uint8Array, x: number) => column(image, x).filter((value) => value > 0 && value < 255)
  const widths = [40, 48, 56, 72].map((r) => ramp(pixels, 8 + r).length)
  const bands = await draw(8, 2)
  const diagonal = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, { ...spot, direction: 45, softness: 6 }, { x: 8, y: 8 })
    pillar(renderer, 32, 24, 12, 20, true)
  })
  const edge = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, { ...spot, direction: 45, softness: 6 }, { x: 8, y: 8 })
    pillar(renderer, 32, 16, 16, 16)
  })
  const probes = [48, 56, 64, 72, 80]
  const crossing = probes.map((x) => red(edge, x, x))
  const inside = red(diagonal, 36, 36)
  const seam = probes.flatMap((x) => [-1, 0, 1].map((delta) => red(diagonal, x, x + delta)))
  const crisp = await draw(0)
  setLightQuality2D(game.renderer, 'low')
  const low = await draw(8)
  return {
    widths,
    seam,
    crossing,
    inside,
    levels: [...new Set(column(pixels, 80))],
    bands: [...new Set(column(bands, 80))],
    clear: red(pixels, 88, 25),
    low: ramp(low, 80),
    crisp: ramp(crisp, 80),
    lowered: lightReport2D(game.renderer).lowered,
  }
}

export async function film(api: Api) {
  const director = recording()
  using game = await stage(api, 16, 16, true, true, room, director)
  const host = rendererHost(game.renderer)
  const draw = () => game.frame(floor)
  const sample = async () => (await draw())[0]!
  const normal = await sample()
  host.motion = 1
  const half = await sample()
  host.hitFlash = false
  const steady = [await sample()]
  step(game.simulation, [])
  steady.push(await sample())
  host.motion = 0
  host.hitFlash = true
  director.start(game.simulation, 'dim')
  const reduced: number[] = []
  const hashes = [],
    frames = []
  for (let tick = 0; tick < 8; tick++) {
    hashes.push(advance(game.simulation))
    // oxlint-disable-next-line no-await-in-loop -- film each tick before stepping again
    const image = await draw()
    frames.push(Array.from(image))
    if (tick < 5) {
      host.motion = 2
      // oxlint-disable-next-line no-await-in-loop -- compare the same tick with less flashing
      reduced.push(await sample())
      host.motion = 0
    }
  }
  setLightQuality2D(game.renderer, 'low')
  async function rank(seed: number) {
    await game.frame((renderer) => {
      floor(renderer)
      const light = { ...torch, radius: 32, castsShadow: false }
      drawLight2D(renderer, { ...light, id: 'leader', flicker: { amount: 1, speed: 0, seed } }, { x: 8, y: 8 })
      for (let index = 0; index < 8; index++)
        drawLight2D(renderer, { ...light, id: 'rival-' + index, intensity: 0.9 }, { x: 8, y: 8 })
    })
    return lightReport2D(game.renderer)
      .lowered.filter((item) => item.reason === 'maximumLights')
      .map((item) => item.setting)
  }
  const lowered = [await rank(-Math.PI / 2), await rank(Math.PI / 2)]
  return { normal, half, steady, hashes, frames, reduced, lowered }
}
