import { effects, reflection, surface } from './effects.ts'
import { waterShader2D } from '@automataframework/2d/shaders'
import { frameBudget } from './budget.ts'
import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { module2D, drawSprite2D, drawOnPlane2D, changeObject2D, stage2D, type Scene2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'
import { module3D, render } from '@automataframework/3d'
import { modernLook } from '@automataframework/3d/modern'
import { vintageLook } from '@automataframework/3d/vintage'
import { atmospherePresets } from '@automataframework/3d/scene'
import { border, paint, pathLamps } from './art.ts'
import { bounce } from '../../../packages/3d/examples/bounce.ts'

const query = new URLSearchParams(location.search)
const effect = query.get('effect')
const water = effect === 'water'
const radial = effect === 'radial'
const day = atmospherePresets['vintage-day']!
const dusk = {
  ...day,
  id: 'dusk',
  ...(effect === 'shadow' && { ambientStrength: 0.23 }),
  daylight: [0.86, 0.87, 1],
  fog: { ...day.fog, colour: [0.3, 0.28, 0.57], density: 0.024 },
}
const reflected = { id: 'water', name: 'bounce', on: true, settings: { gain: 0.38 } }
function beaconLamp(lit: boolean) {
  if (radial)
    return {
      light2D: { type: 'point', id: 'lantern', radius: 64, height: 12, intensity: lit ? 2.4 : 0, colour: '#ffac40' },
    }
  return lantern(lit ? 2400 : 0)
}
function lantern(lumens: number) {
  return {
    light3D: { type: 'point', id: 'lantern', position3D: { x: 0, y: 0, z: 0.65 }, lumens, colour: '#ffac40', range: 3 },
  }
}
const harbour: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'harbour',
  atmosphere: 'dusk',
  filters: [reflected],
  planes: [
    { id: 'water', parallax: 0.4, depth: -1.5, haze: 0, castsShadow: false, receivesLight: false },
    { id: 'island', parallax: 1, depth: 0, haze: 0, castsShadow: false, receivesLight: true },
    { id: 'shore', parallax: 1.25, depth: 0.7, haze: 0, castsShadow: true, receivesLight: true },
  ],
  prefabs: {
    'path-lamp': {
      objects: [
        {
          id: 'bulb',
          components: {
            light3D: {
              type: 'point',
              id: 'path-light',
              position3D: { x: 0, y: 0, z: 0.35 },
              lumens: 760,
              colour: '#ff9836',
              range: 1.55,
            },
          },
        },
      ],
    },
  },
  objects: [
    ...effects(effect),
    {
      id: 'moon',
      components: {
        light3D: {
          type: 'sun',
          id: 'moon',
          shadow: true,
          direction3D: { x: -0.6, y: 0.3, z: 1 },
          colour: '#d4ddff',
          lux: effect === 'shadow' ? 115000 : 55000,
        },
      },
    },
    { id: 'lamp', position2D: { x: 115, y: 53 }, components: beaconLamp(true) },
    {
      id: 'door',
      position2D: { x: 110, y: 114 },
      components: {
        light3D: {
          type: 'point',
          id: 'door',
          position3D: { x: 0, y: 0, z: 0.55 },
          lumens: 680,
          colour: '#ff7c35',
          range: 2,
        },
      },
    },
    ...(radial ? [] : pathLamps).map((position2D, index) => ({
      id: 'step-' + index,
      position2D,
      plane: 'shore',
      prefab: 'path-lamp',
      overrides: { bulb: { components: { light3D: { id: 'step-' + index } } } },
    })),
  ],
}
const entries = [harbour, dusk, ...(water ? [reflection] : [])] as const
const extra: readonly string[] = water
  ? (['water'] as const)
  : effect === 'group'
    ? (['cloud'] as const)
    : ([] as const)
const manifest: Manifest = {
  format: 1,
  id: 'lantern-bay',
  name: 'Lantern Bay',
  size: [180, 180],
  grows: 'both',
  start: 'play',
  languages: ['en'],
  content: entries.map(({ kind, id }) => ({ kind, id, path: id + '.json' })),
  assets: ['sky', 'beacon', 'tower', 'pines', ...extra].map((id) => ({ kind: 'image', id, path: id + '.png' })),
}
const file = (path: string) =>
  JSON.stringify(path === 'automata.json' ? manifest : entries.find((item) => item.id + '.json' === path))
let lit = true
function draw(renderer: Renderer) {
  const sprite = (id: string) => drawSprite2D(renderer, id, -border, -border, { cutout: 0.5 })
  drawOnPlane2D(renderer, 'water', () => sprite('sky'))
  sprite(lit ? 'beacon' : 'tower')
  drawOnPlane2D(renderer, 'shore', () => sprite('pines'))
}
async function start() {
  const modern = query.get('look') === 'modern'
  const { plan, content } = await createEngine()
    .add(
      module2D({
        scene: 'harbour',
        shading: 'lit',
        pixelsPerUnit: 16,
        filters: [bounce],
        shaders: water ? [waterShader2D] : [],
      }),
      module3D({ looks: [modern ? modernLook() : vintageLook()] }),
      ...(radial ? [lightModule2D()] : []),
    )
    .systems({ onDraw: [draw] })
    .build({ read: async (path) => new TextEncoder().encode(file(path)) })
  const canvas = document.querySelector('canvas')!
  const renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => {
      if (!path.endsWith('.png')) return new Blob([file(path)])
      const name = path.slice(0, -4)
      return extra.includes(name) ? surface(name) : paint(name, water)
    },
  })
  const simulation = createSimulation(plan, content, { seed: 317, players: 1 })
  const stage = renderer.shared(stage2D)
  const look = renderer.shared(render)
  stage.limitPixelRatio(2)
  look.quality(query.get('quality') === 'low' ? 1 : 2)
  look.setLook3D({ gridLines: 0 })
  const viewport = document.documentElement
  const resize = () => stage.fit(viewport.clientWidth, viewport.clientHeight)
  resize()
  window.addEventListener('resize', resize)
  let bounceOn = true
  let gull = true
  function toggle() {
    lit = !lit
    changeObject2D(simulation, 'lamp', { components: beaconLamp(lit) })
  }
  canvas.addEventListener('click', toggle)
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return
    if (event.code === 'Space') toggle()
    if (event.code === 'KeyO' && (effect === 'shadow' || radial)) {
      gull = !gull
      changeObject2D(simulation, 'gull', { visible: gull })
    }
    if (event.code === 'KeyB') {
      bounceOn = !bounceOn
      look.setLook3D({ filters: [{ ...reflected, on: bounceOn }] })
    }
  })
  let pressed = false
  const measure = query.has('budget') ? frameBudget(look, canvas) : undefined
  function frame(time: number) {
    const down = !!navigator.getGamepads?.()[0]?.buttons[0]?.pressed
    if (down && !pressed) toggle()
    pressed = down
    drawFrame(simulation, renderer)
    measure?.(time)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  canvas.dataset.renderer = stage.rendererName()
  canvas.dataset.quality = look.quality3D() === 1 ? 'low' : 'medium'
}
void start()
