import { drawRect2D } from '../../src/index.ts'
import { drawGroundShadow2D, drawLight2D, lightReport2D, setLightQuality2D } from '../../src/light/index.ts'
import { picture } from '../../../../examples/cellar/art.ts'
import { dark, pillar, stage, torch } from './radial-stage.ts'
import type { Api } from '../../../core/tests/lib/shader-fixture.ts'

export async function ranking(api: Api) {
  const images = new Map([['post', picture(4, 4, () => 0xffffff)]])
  using game = await stage(api, 96, 96, true, true, undefined, undefined, images)
  setLightQuality2D(game.renderer, 'low')
  async function frame(seed: number) {
    await game.frame((renderer) => {
      drawRect2D(renderer, 0, 0, 96, 96)
      const light = { ...torch, radius: 60 }
      const at = { x: 12, y: 48 }
      drawLight2D(renderer, { ...light, id: 'off', intensity: 50 }, { x: -100, y: 48 })
      for (const id of 'ihgfedcba')
        drawLight2D(
          renderer,
          {
            ...light,
            id,
            castsShadow: id !== 'a',
            ...(id === 'b' && { flicker: { amount: 1, speed: 0, seed } }),
          },
          at,
        )
      for (let index = 0; index < 33; index++) {
        pillar(renderer, index === 0 ? 55 : 34, 44, 4, 8)
        drawGroundShadow2D(renderer, 'post', { x: index === 1 ? 4 : 48, y: 48 })
      }
    })
    return lightReport2D(game.renderer)
  }
  return [await frame(Math.PI / 2), await frame(-Math.PI / 2)]
}

async function playable(api: Api, pixelArt: boolean) {
  using game = await stage(api, 96, 96, pixelArt)
  const { owner, renderer } = game
  const sizes: number[] = []
  const make = owner.renderTexture
  owner.renderTexture = (name, options) => {
    if (name === 'lit stage') sizes.push(options.width)
    return make(name, options)
  }
  setLightQuality2D(renderer, 'low')
  const frame = (softness: number) =>
    game.frame((screen) => {
      drawRect2D(screen, 0, 0, 96, 96)
      drawLight2D(screen, dark, { x: 0, y: 0 })
      drawLight2D(screen, { ...torch, softness, radius: 88 }, { x: 10, y: 48 })
      pillar(screen, 36, 44, 6, 8)
      drawRect2D(screen, 12, 26, 10, 10, '#00ff00')
      drawRect2D(screen, 68, 12, 12, 12, '#ff0000')
    })
  const soft = await frame(8)
  const report = lightReport2D(renderer)
  const crisp = await frame(0)
  const pixel = (x: number, y: number) => Array.from(soft.slice((y * 96 + x) * 4, (y * 96 + x) * 4 + 3))
  const edge = Array.from(new Set(Array.from({ length: 48 }, (_, index) => pixel(70, index + 24)[0])))
  setLightQuality2D(renderer, 'medium')
  const previous = lightReport2D(renderer).quality
  await frame(8)
  return {
    previous,
    quality: lightReport2D(renderer).quality,
    sizes,
    lowered: report.lowered,
    edge,
    same: soft.every((value, index) => value === crisp[index]),
    player: pixel(16, 30),
    hazard: pixel(74, 18),
    shadow: pixel(70, 48),
  }
}

export async function low(api: Api) {
  return { pixel: await playable(api, true), smooth: await playable(api, false) }
}
