import { pickViews, step, type Renderer } from '@automataframework/core'
import { drawSprite2D, editorModule2D, type Scene2D } from '../../src/index.ts'
import { picture } from '../../../../examples/cellar/art.ts'
import { drawGroundShadow2D, drawLight2D, lightReport2D } from '../../src/light/index.ts'
import { drawPane, paneHits } from './ground-pane.ts'
import { stage, pillar, torch } from './radial-stage.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'

const sun = { type: 'sun', id: 'sun', direction: 90, elevation: 45, colour: '#000000' } as const
const at = { x: 32, y: 16 }
const pixel = (bytes: Uint8Array, x: number, y: number) =>
  Array.from(bytes.slice((y * 96 + x) * 4, (y * 96 + x) * 4 + 4))
const images = () =>
  new Map([
    ['tile', picture(32, 32, () => 0xffffff)],
    ['figure', picture(32, 32, (x) => (x >= 8 ? 0xffffff : undefined))],
  ])
function yard(api: Api, room?: Scene2D) {
  return stage(api, 96, 96, true, true, room, undefined, images())
}
const floor = (renderer: Renderer, order = 0) =>
  drawSprite2D(renderer, 'tile', 0, 0, { scale: 3, shading: 'unlit', order })
const sample = (image: Uint8Array, y: number) => [36, 48, 68].map((x) => pixel(image, x, y))

const row = (pixels: Uint8Array) => [20, 30, 38, 52, 62, 72].map((x) => pixel(pixels, x, 56)[0])

export async function shadows(api: Api) {
  using game = await yard(api)
  const paint = (direction: number, lit: boolean) =>
    game.frame((renderer) => {
      drawSprite2D(renderer, 'tile', 0, 0, { scale: 3, shading: lit ? 'lit' : 'unlit' })
      drawLight2D(renderer, { ...sun, direction }, at)
      drawLight2D(renderer, { type: 'ambient', id: 'sky', intensity: 0.1, colour: '#ffffff' }, at)
      for (const opacity of [0.35, 0.2])
        drawGroundShadow2D(renderer, 'figure', at, { facing: 'card', contact: 0, opacity })
    })
  const light = await paint(90, false),
    dark = await paint(90, true),
    reverse = await paint(270, false)
  const capped = await game.frame((renderer) => {
    floor(renderer, -1)
    drawLight2D(renderer, sun, at)
    for (let order = 4; order >= 0; order--)
      drawGroundShadow2D(renderer, 'tile', { x: order * 16, y: 0, scale: 0.5 }, { order, contact: 0 })
  })
  return {
    light: sample(light, 56),
    dark: sample(dark, 56),
    reverse: sample(reverse, 40),
    slots: [8, 24, 40, 56, 72].map((x) => pixel(capped, x, 20)[0]),
    count: lightReport2D(game.renderer).groundShadows,
    lowered: lightReport2D(game.renderer).lowered,
  }
}
const scene: Scene2D = {
  format: 1,
  id: 'yard',
  kind: 'scene2D',
  objects: [
    { id: 'floor', components: { sprite2D: { picture: 'tile', scale: 3, shading: 'unlit' } } },
    {
      id: 'hero',
      position2D: at,
      components: { sprite2D: { picture: 'figure', flipX: true }, groundShadow2D: { facing: 'card', contact: 0 } },
    },
    { id: 'sun', components: { light2D: sun } },
  ],
}
export async function editorPicks(api: Api) {
  using game = await stage(api, 96, 96, true, true, undefined, editorModule2D(), images())
  const image = await game.frame(drawPane)
  return { ...(await paneHits(game.renderer)), shade: pixel(image, 40, 56) }
}

export async function orderPictures(api: Api) {
  using game = await yard(api, scene)
  const image = await game.frame(() => {})
  using hand = await yard(api, { ...scene, objects: scene.objects!.slice(1) })
  const floorHit = await pickViews(game.renderer).main.view!.object(38 / 96, 56 / 96)
  await hand.frame(() => {})
  const emptyHit = await pickViews(hand.renderer).main.view!.object(38 / 96, 56 / 96)
  const other = await hand.frame((renderer) => floor(renderer, -1))
  using group = await yard(api, {
    ...scene,
    objects: [
      { id: 'pair', components: { group2D: {}, groundShadow2D: { facing: 'card', contact: 0 } } },
      ...[16, 48].map((x, index) => ({
        id: 'piece' + index,
        parent: 'pair',
        position2D: { x, y: 16 },
        components: { sprite2D: { picture: 'figure' }, groundShadow2D: {} },
      })),
      { id: 'sun', components: { light2D: sun } },
    ],
  })
  const pair = await group.frame((renderer) => floor(renderer, -1))
  return {
    floorHit: floorHit?.id,
    emptyHit,
    scene: row(image),
    hand: row(other),
    group: row(pair),
    count: lightReport2D(group.renderer).groundShadows,
  }
}
export async function lamps(api: Api) {
  using game = await yard(api)
  const paint = (radius: number, flatten: number, blocked = false, spot = false) =>
    game.frame((renderer) => {
      floor(renderer)
      drawLight2D(
        renderer,
        spot ? { ...torch, type: 'spot', direction: 90, innerAngle: 36, outerAngle: 36, radius } : { ...torch, radius },
        { x: 48, y: 8 },
      )
      if (blocked) pillar(renderer, 38, 24, 20, 4)
      drawGroundShadow2D(renderer, 'tile', at, { flatten, contact: 0, facing: 'card' })
    })
  const radius = await paint(52, 1),
    cone = await paint(128, 0.5, false, true)
  const blocked = await paint(128, 0.5, true),
    flat = await paint(128, 0.15, true)
  const side = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, { ...torch, type: 'spot', direction: 0, innerAngle: 36, outerAngle: 36 }, { x: 38, y: 48 })
    drawGroundShadow2D(renderer, 'tile', at, { flatten: 1, contact: 0 })
  })
  const beyond = await game.frame((renderer) => {
    floor(renderer)
    drawLight2D(renderer, torch, { x: 48, y: 8 })
    pillar(renderer, 44, 56, 8, 4)
    drawGroundShadow2D(renderer, 'tile', at, { flatten: 1, contact: 0, facing: 'card' })
  })
  return {
    side: [48, 33].map((y) => pixel(side, 50, y)[0]),
    beyond: [36, 48].map((x) => pixel(beyond, x, 68)[0]),
    radius: [54, 68].map((y) => pixel(radius, 48, y)[0]),
    cone: [33, 48].map((x) => pixel(cone, x, 49)[0]),
    blocked: [blocked, flat].map((bytes) => Math.min(...bytes)),
  }
}
export async function switchOff(api: Api) {
  let off = false
  using game = await stage(
    api,
    96,
    96,
    true,
    true,
    {
      ...scene,
      objects: [
        {
          id: 'lamp',
          position2D: { x: 48, y: 8 },
          components: { light2D: { ...torch, flicker: { amount: 2, speed: 10 } } },
        },
      ],
    },
    {
      name: 'switch',
      build(engine) {
        engine.systems({
          onTick: [
            (simulation) => {
              if (off)
                simulation.plan.actions.get('light2D')!.run(simulation, { light: 'torch', strength: 0 }, { own: {} })
            },
          ],
        })
      },
    },
    images(),
  )
  const samples = []
  for (let tick = 0; tick <= 12; tick++) {
    off = tick === 12
    step(game.simulation, [])
    // oxlint-disable-next-line no-await-in-loop -- observe the frame of each tick
    const pixels = await game.frame((renderer) => {
      floor(renderer)
      drawGroundShadow2D(renderer, 'tile', at, { facing: 'card' })
    })
    samples.push([pixel(pixels, 48, 60)[0], pixel(pixels, 48, 46)[0]])
  }
  return samples
}

export async function moving(api: Api) {
  using game = await yard(api)
  const samples = []
  let last: Uint8Array | undefined,
    prior = -1,
    still = 0,
    changed = 0,
    moved = 0
  for (let frame = 1; frame <= 600; frame++) {
    const x = 40 + Math.abs(32 - (frame % 64)) / 4
    // oxlint-disable-next-line no-await-in-loop -- compare successive presentations
    const pixels = await game.frame((renderer) => {
      floor(renderer)
      drawLight2D(renderer, torch, { x, y: 8 })
      drawGroundShadow2D(renderer, 'figure', at)
    })
    if (frame === 60 || frame === 600) {
      const { textures, attributes, indexAttributes, uniformBuffers, readbackBuffers } = game.owner.renderer.info.memory
      samples.push({
        textures,
        buffers: attributes + indexAttributes + uniformBuffers + readbackBuffers,
        bytes: game.owner.bytes(),
      })
    }
    if (last) {
      let differences = 0
      for (let index = 0; index < pixels.length; index++) if (last[index] !== pixels[index]) differences++
      if (prior === Math.round(x)) {
        still++
        changed += differences
      } else if (differences) moved++
    }
    last = pixels
    prior = Math.round(x)
  }
  return { samples, still, changed, moved }
}
