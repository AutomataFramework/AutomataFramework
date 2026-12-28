import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  drawFrame,
  rendererHost,
  openRenderer,
  stageCards2D,
  type Renderer,
  type PrepareSystem,
} from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { sortLayers, stageUnits } from '../src/camera/projection.ts'
import { drawSprite2D, module2D } from '../src/index.ts'
import { drawGroundShadow2D, drawLight2D, lightModule2D, lightReport2D } from '../src/light/index.ts'
import { stage2D, started } from '../src/renderer/renderer.ts'
import { drawObjects } from '../src/draw/objects.ts'
import { openScene } from '../src/stage/cards.ts'

async function stage(options: Parameters<typeof lightModule2D>[0] = {}, onPrepare: PrepareSystem[] = []) {
  const area = { left: 0, top: 0, width: 96, height: 96 }
  const layer = { order: 0, depth: 0, castsShadow: true, receivesLight: true, parallax: 1 }
  const programs: string[] = []
  const strip = { description: { width: 512 }, destroy() {} }
  const sheet = { name: 'ground shadow', description: area }
  const draws: number[] = []
  const owner = {
    gpu: { limits: { maxTextureSize: 1024 } },
    renderer: {
      setRenderTarget() {},
      getRenderTarget() {},
      clear() {},
      getClearColor() {},
      getClearAlpha() {},
      setClearColor() {},
      render(scene: { children: unknown[] }) {
        draws.push(scene.children.length)
      },
    },
    programs: {
      add() {},
      program: ({ name }: { name: string }) => {
        programs.push(name)
        return {}
      },
    },
    texture: () => strip,
    target() {},
    buffer: () => ({ attribute: {}, destroy() {} }),
    renderTexture: (_name: string, { width, height, depth }: { width: number; height: number; depth: boolean }) => ({
      texture: sheet,
      width,
      height,
      target: { depthBuffer: depth },
      destroy() {},
    }),
  } as unknown as RenderOwner
  async function open(renderer: Renderer) {
    const atlas = {
      name: 'tile',
      description: { width: 1, height: 1 },
      texture: { image: { data: new Uint8Array([30, 30, 30, 255]) } },
    }
    const live = {
      ...area,
      area,
      grid: area,
      planes: sortLayers(),
      layer,
      lights: [],
      pixelArt: true,
      background: 0,
      now: () => 0,
      pool: [],
      used: 0,
      counter: { count() {}, time() {} },
      textures: new Map([['tile', { width: 1, height: 1, share: 1, left: 0, atlas }]]),
      cards: { owner, pictures: { trim() {} }, destroy() {} },
    }
    Object.assign(renderer.shared(stage2D), stageUnits(16), { live })
    await openScene(renderer, { shading: 'lit' }, [], true)
  }
  const { plan, content } = await createEngine()
    .add({ ...module2D(), openRenderer: open }, { name: '3d', build() {} }, lightModule2D(options))
    .systems({ onPrepare })
    .build()
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const read = () => renderer.shared(stageCards2D).readLit!({ lighting: 'retro', quality: 'low', available: 4 })
  return { renderer, read, strip, sheet, programs, draws, plan, content }
}

const lamp = { type: 'point', id: 'lamp', colour: '#ffffff', radius: 60, height: 16 } as const
test('a composed frame shares the strip and one ground target, preserves the caster beside it and restores the pool', async () => {
  const fixture = await stage()
  using renderer = fixture.renderer
  const live = started(renderer)
  const at = { x: 32, y: 32, scale: 16 }
  drawSprite2D(renderer, 'tile', 0, 0, { scale: 96 })
  expect(fixture.read().radial).toBeUndefined()
  expect(fixture.programs).toEqual([])
  drawLight2D(renderer, lamp, { x: 8, y: 48 })
  for (const opacity of [0.4, 0.7]) {
    drawGroundShadow2D(renderer, 'tile', at, { opacity, contact: 0 })
    drawSprite2D(renderer, 'tile', at, { castsShadow: true })
  }
  const original = live.pool
  const frame = fixture.read()
  expect(frame.radial?.strip === fixture.strip).toBe(true)
  expect(frame.cards.map((card) => card.options.castsShadow)).toEqual([true, false, false, false])
  expect(Object.is(frame.cards[1]?.image.target, fixture.sheet)).toBe(true)
  expect(frame.cards[1]?.image.groundShadow).toBe(true)
  expect(frame.cards[1]?.options.shading).toBe('unlit')
  expect(fixture.draws).toEqual([2])
  expect(fixture.programs).toEqual(['radialShadowShader2D', 'groundShadowShader2D'])
  expect(live.pool).toBe(original)
  expect(live.used).toBe(3)
  expect(fixture.read().cards.map((card) => card.options.castsShadow)).toEqual([true, true, true])
})
test('low reserves a native point before cutting six ranked lights and ignores a sun in the lamp count', async () => {
  const fixture = await stage()
  using renderer = fixture.renderer
  const position3D = { x: 0, y: 0, z: 0 }
  started(renderer).lights = ['point', 'sun'].map((type) => ({ component: { type }, position3D }))
  for (const intensity of [1, 3, 6, 5, 2, 4])
    drawLight2D(renderer, { ...lamp, id: String(intensity), intensity }, { x: 32, y: 32 })
  const frame = fixture.read()
  expect(frame.radial?.lamps.map((light) => light.id)).toEqual(['6', '5', '4'])
  expect(lightReport2D(renderer)).toMatchObject({
    lights: 3,
    shadowLights: 3,
    quality: 'low',
    lowered: ['3', '2', '1'].map((setting) => ({ setting, reason: 'passes.lights' })),
  })
})

test('look lamps apply tick flicker once, respect reduced motion and turn a spot with its object', async () => {
  const fixture = await stage()
  using renderer = fixture.renderer
  using simulation = createSimulation(fixture.plan, fixture.content, { seed: 1, players: 1 })
  const host = rendererHost(renderer)
  const spot = {
    ...lamp,
    type: 'spot',
    direction: 0,
    innerAngle: 60,
    outerAngle: 120,
    flicker: { amount: 0.5, speed: 0, seed: Math.PI / 2 },
  } as const
  for (const motion of [0, 1, 2] as const) {
    host.motion = motion
    drawFrame(simulation, renderer)
    drawLight2D(renderer, spot, { x: 12, y: 12, rotation: Math.PI / 2 })
    const light = fixture.read().radial!.lamps[0]!
    expect(light.intensity).toBe(motion === 0 ? 1.5 : 1)
    expect(light.direction3D?.y).toBeCloseTo(-1)
  }
})

test('a ground projection does not suppress a different sprite using the same picture, or light an excluded plane', async () => {
  const fixture = await stage()
  using renderer = fixture.renderer
  const live = started(renderer)
  live.layer = { ...live.layer!, receivesLight: false }
  drawLight2D(renderer, lamp, { x: 16, y: 48 })
  drawGroundShadow2D(renderer, 'tile', { x: 32, y: 32, scale: 16 })
  drawSprite2D(renderer, 'tile', 64, 32, { scale: 16, shading: 'lit' })
  const frame = fixture.read()
  expect(frame.cards[1]?.options).toMatchObject({ shading: 'unlit', castsShadow: true })
  expect(frame.cards[0]?.options).toMatchObject({ shading: 'unlit', castsShadow: false })
})

test('batched projections match each later sprite once on the same plane', async () => {
  const fixture = await stage()
  using renderer = fixture.renderer
  const live = started(renderer)
  const first = { x: 20, y: 30, scale: 8 }
  const second = { ...first, x: 42 }
  drawLight2D(renderer, lamp, { x: 8, y: 48 })
  drawSprite2D(renderer, 'tile', first)
  for (const at of [first, second, first]) drawGroundShadow2D(renderer, 'tile', at)
  const layer = live.layer
  live.layer = { ...layer!, order: -1 }
  drawSprite2D(renderer, 'tile', first)
  live.layer = layer
  for (const at of [second, first, first, first]) drawSprite2D(renderer, 'tile', at)
  expect(fixture.read().cards.map((card) => card.options.castsShadow)).toEqual([
    true,
    true,
    false,
    false,
    false,
    false,
    true,
  ])
})

test('a fractional camera round trip still identifies the hand-drawn caster', async () => {
  const fixture = await stage()
  using renderer = fixture.renderer
  started(renderer).camera = { position2D: { x: 61.3, y: 46.7 }, zoom: 1.3 }
  const at = { x: 10, y: 30, scale: 8 }
  drawLight2D(renderer, lamp, { x: 8, y: 48 })
  drawGroundShadow2D(renderer, 'tile', at)
  drawSprite2D(renderer, 'tile', at)
  expect(fixture.read().cards.map((card) => card.options.castsShadow)).toEqual([false, false])
})

test('a look falls back when its initial or changed preset exceeds the device texture limit', async () => {
  const large = { shadowMapWidth: 2048 }
  const fixture = await stage({ presets: { medium: large, high: large, ultra: large } })
  using renderer = fixture.renderer
  expect(lightReport2D(renderer).quality).toBe('low')
  drawLight2D(renderer, lamp, { x: 8, y: 48 })
  renderer.shared(stageCards2D).readLit!({ lighting: 'physical', quality: 'high', available: 4 })
  expect(lightReport2D(renderer)).toMatchObject({
    quality: 'low',
    lowered: [{ setting: 'quality', reason: expect.stringContaining('1024') }],
  })
  fixture.read()
  expect(lightReport2D(renderer).lowered).toEqual([])
})

test('a scene caster reserves its own card before an identical hand-drawn sprite is matched', async () => {
  const fixture = await stage({}, [
    (simulation, renderer) => {
      const at = { x: 32, y: 32 }
      drawLight2D(renderer, lamp, { x: 8, y: 48 })
      drawGroundShadow2D(renderer, 'tile', at)
      drawObjects(renderer, simulation, [
        {
          id: 'actor',
          position2D: at,
          rotation: 0,
          scale: 1,
          visible: true,
          components: { sprite2D: { picture: 'tile', castsShadow: true }, groundShadow2D: {} },
        },
      ])
      drawSprite2D(renderer, 'tile', at, { castsShadow: true })
      drawSprite2D(renderer, 'tile', at, { castsShadow: true })
    },
  ])
  using renderer = fixture.renderer
  using simulation = createSimulation(fixture.plan, fixture.content, { seed: 1, players: 1 })
  drawFrame(simulation, renderer)
  expect(fixture.read().cards.map((card) => card.options.castsShadow)).toEqual([false, false, false, true])
})
