import { drawRect2D, type Occluder2D } from '../../src/index.ts'
import { lightReport2D, drawOccluder2D, drawLight2D, setLightQuality2D } from '../../src/light/index.ts'
import { radialMap } from '../../src/light/reference.ts'
import { sortLayers } from '../../src/camera/projection.ts'
import type { Renderer } from '@automataframework/core'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'
import { stage, box, dark, torch, pillar } from './radial-stage.ts'

const size = 96
const floor = (renderer: Renderer) => drawRect2D(renderer, 0, 0, size, size)
const pixel = (bytes: Uint8Array, x: number, y: number) => bytes[4 * (x + y * size)]!
const differs = (a: Uint8Array, b: Uint8Array) =>
  a.reduce((count, value, index) => count + Number(value !== b[index]), 0)

export async function receivers(api: Api) {
  using plain = await stage(api, size, size, true, false)
  using game = await stage(api, size, size)
  const paint = (renderer: Renderer) => {
    drawRect2D(renderer, 0, 0, size, size, '#9d4317')
    drawRect2D(renderer, 12, 22, 16, 8, '#ccf8ee')
  }
  const baseline = await plain.frame(paint)
  const empty = differs(baseline, await game.frame(paint))
  const reports: { difference: number; lights: number; settings: string[] }[] = []
  const draw = async (scene: (renderer: Renderer) => void) => {
    const before = await game.frame(scene)
    const after = await game.frame((renderer) => {
      scene(renderer)
      drawLight2D(renderer, dark, { x: 0, y: 0 })
    })
    const report = lightReport2D(game.renderer)
    reports.push({
      lights: report.lights,
      difference: differs(before, after),
      settings: report.lowered.map((item) => item.setting),
    })
  }
  await draw((renderer) => drawRect2D(renderer, 0, 0, size - 1, size))
  await draw((renderer) => {
    floor(renderer)
    drawRect2D(renderer, 10, 10, 3, 3)
    game.live.pool[1]!.options = { shading: 'unlit' }
  })
  await draw((renderer) => {
    const settings = { haze: 0, castsShadow: false, receivesLight: true }
    game.live.planes = sortLayers({
      format: 1,
      kind: 'scene2D',
      id: 'room',
      objects: [],
      planes: [
        { ...settings, id: 'near', parallax: 1 },
        { ...settings, id: 'far', parallax: 0.5 },
      ],
    })
    floor(renderer)
  })
  const tiled = await game.frame((renderer) => {
    drawRect2D(renderer, 0, 0, size / 2, size)
    drawRect2D(renderer, size / 2, 0, size / 2, size)
    drawLight2D(renderer, dark, { x: 0, y: 0 })
  })
  const after = differs(baseline, await game.frame(paint))
  return { empty, after, reports, tiled: pixel(tiled, 10, 10) }
}

const map = (x: number, radius: number) =>
  radialMap(
    [
      [44 - x, -8, 52 - x, -8],
      [52 - x, -8, 52 - x, 8],
      [52 - x, 8, 44 - x, 8],
      [44 - x, 8, 44 - x, -8],
    ],
    radius,
    1024,
  )

const samples = (image: Uint8Array) => [48, 64, 88].map((x) => pixel(image, x, 48))

export async function reference(api: Api) {
  using game = await stage(api, size, size)
  const pixels = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, { ...dark, colour: '#100810' }, { x: 0, y: 0 })
    drawLight2D(renderer, { id: 'sun', type: 'sun', direction: 0, elevation: 45, colour: '#101010' }, { x: 0, y: 0 })
    drawLight2D(renderer, { ...torch, id: 'red', colour: '#a00000', radius: 80, falloff: 'smooth' }, { x: 16, y: 48 })
    drawLight2D(renderer, { ...torch, id: 'green', colour: '#00a000', radius: 72, falloff: 'linear' }, { x: 80, y: 48 })
    drawLight2D(renderer, { ...torch, id: 'blue', colour: '#0000a0', radius: 60, castsShadow: false }, { x: 16, y: 48 })
    pillar(renderer, 44, 40, 8, 16)
  })
  const red = map(16, 80),
    green = map(80, 72)
  let maximum = 0
  let worst = ''
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - 16,
        dy = y + 0.5 - 48
      const left = Math.hypot(dx, dy),
        right = Math.hypot(dx - 64, dy)
      const smooth = red(dx, dy).shadow ? 0 : Math.max(0, 1 - (left / 80) ** 2) ** 2
      const linear = green(dx - 64, dy).shadow ? 0 : Math.max(0, 1 - right / 72)
      const expected = [32 + 160 * smooth, 24 + 160 * linear, 32 + (left < 60 ? 160 : 0), 255]
      for (const [channel, value] of expected.entries()) {
        const actual = pixels[4 * (x + y * size) + channel]!
        const difference = Math.abs(actual - Math.round(value))
        if (difference > maximum) {
          maximum = difference
          worst = [x, y, channel, actual, value].join(',')
        }
      }
    }
  return { maximum, worst, report: lightReport2D(game.renderer) }
}

export async function compass(api: Api) {
  using game = await stage(api, size, size)
  const pairs = []
  for (const zoom of [1, 2])
    for (const [dx, dy] of [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one camera and map, sixteen poses
      const pixels = await game.frame((renderer) => {
        game.live.camera = { position2D: { x: 48, y: 48 }, zoom }
        floor(renderer)
        drawLight2D(renderer, dark, { x: 0, y: 0 })
        drawLight2D(renderer, { ...torch, radius: 64 }, { x: 48 + dx * 16 + 0.2, y: 48 + dy * 16 + 0.2 })
        pillar(renderer, 45.2, 45.2, 6, 6)
      })
      const x = 48 - dx * 10 * zoom,
        y = 48 - dy * 10 * zoom
      const lightX = 48 + dx * 16 * zoom,
        lightY = 48 + dy * 16 * zoom
      const left = 45 * zoom - (zoom - 1) * 48 - lightX
      const top = 45 * zoom - (zoom - 1) * 48 - lightY
      const right = left + 6 * zoom,
        bottom = top + 6 * zoom
      const shadowAt = radialMap(
        [
          [left, top, right, top],
          [right, top, right, bottom],
          [right, bottom, left, bottom],
          [left, bottom, left, top],
        ],
        64 * zoom,
        1024,
      )
      const sample = (step: number) => pixel(pixels, x - dy * step, y + dx * step)
      let edge = 0
      while (edge < 14 * zoom && shadowAt(x - dy * edge + 0.5 - lightX, y + dx * edge + 0.5 - lightY).shadow) edge++
      pairs.push([sample(0), sample(edge - 1), sample(edge)])
      if (zoom === 2 && !lightReport2D(game.renderer).shadowLights) throw Error('Missing zoomed map')
    }
  return pairs
}

export async function oddShapes(api: Api) {
  using game = await stage(api, size, size)
  const square = box(12, 12)
  const bow = [square[0]!, square[2]!, square[1]!, square[3]!]
  function draw(polygon: Occluder2D['polygon'], litInside: boolean, x: number) {
    return game.frame((renderer) => {
      floor(renderer)
      drawLight2D(renderer, dark, { x: 0, y: 0 })
      drawLight2D(renderer, torch, { x, y: 48 })
      drawOccluder2D(renderer, { polygon, litInside }, { x: 42, y: 42 })
      pillar(renderer, 76, 42, 4, 12)
    })
  }
  const inside = await draw(square, false, 48)
  const near = await draw(square, true, 41)
  const blocked = await draw(square, false, 40)
  const top = await draw(square, true, 16)
  const both = await draw(bow, false, 16)
  const fallback = await draw(bow, true, 16)
  await draw(bow, true, 16)
  const medium = game.owner.bytes()
  setLightQuality2D(game.renderer, 'low')
  await draw(square, false, 16)
  const low = game.owner.bytes()
  setLightQuality2D(game.renderer, 'medium')
  await draw(square, false, 16)
  const restored = game.owner.bytes()
  game.renderer.shutdown()
  return {
    inside: samples(inside),
    near: samples(near),
    blocked: samples(blocked),
    top: samples(top),
    bow: samples(both),
    difference: differs(both, fallback),
    medium,
    low,
    restored,
    shutdown: game.owner.bytes(),
  }
}

export async function blended(api: Api) {
  using game = await stage(api, size, size, false)
  const draw = (y: number) =>
    game.frame((renderer) => {
      floor(renderer)
      drawLight2D(renderer, dark, { x: 0, y: 0 })
      drawLight2D(renderer, torch, { x: 16.5, y })
      pillar(renderer, 32.25, 40.25, 8, 16)
    })
  const first = await draw(48.5)
  const next = await draw(48.75)
  const close = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, dark, { x: 0, y: 0 })
    drawLight2D(renderer, { ...torch, falloff: 'linear', radius: 2 }, { x: 16.5, y: 48.75 })
  })
  return {
    centre: pixel(first, 16, 48),
    near: pixel(close, 16, 48),
    blend: first.filter((value, index) => index % 4 === 0 && Math.abs(value - 127.5) < 1).length,
    difference: differs(first, next),
  }
}

export async function grid(api: Api) {
  using game = await stage(api, size, size)
  const pixels = await game.frame((renderer) => {
    game.live.camera = { position2D: { x: 48, y: 48 }, zoom: 2 }
    floor(renderer)
    drawLight2D(renderer, dark, { x: 0, y: 0 })
    drawLight2D(renderer, { ...torch, radius: 65, falloff: 'linear', bands: 4 }, { x: 48.25, y: 48.25 })
  })
  const report = lightReport2D(game.renderer)
  const daylight = await game.frame((renderer) => {
    drawRect2D(renderer, 0, 0, size, size, '#432114')
    drawLight2D(renderer, { ...torch, radius: 4 }, { x: 48, y: 48 })
  })
  return {
    lowered: report.lowered,
    band: [16, 17, 81, 82].map((x) => pixel(pixels, x, 49)),
    outside: pixel(daylight, 1, 1),
  }
}
