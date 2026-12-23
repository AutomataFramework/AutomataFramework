import { hostOf, type Renderer } from '@automataframework/core'
import { fixtureRenderer } from '../renderer.ts'
import {
  readEffects3D,
  compose3D,
  type SceneLighting3D,
  spawnFigure3D,
  placeFigure3D,
  stepFigures3D,
  pose3D,
} from '../../../src/scene.ts'
import { beautify3D, camera3D, drawBox3D, drawModel3D, drawFigure3D, clear3D } from '../../../src/index.ts'
import type { Game, Manifest } from '@automataframework/core'
import { manifest } from '../blockout/game.ts'
export const rooms: Manifest = {
  ...manifest,
  id: 'beautify',
  content: [{ id: 'hero', kind: 'figure3D', path: 'hero.json' }],
  assets: [
    { id: 'body', kind: 'model3D', role: 'figure', path: 'bendy.glb' },
    { id: 'robot', kind: 'model3D', surface: 'splat', path: 'robot.glb' },
  ],
}
const settings = readEffects3D({
  'rooms.json': {
    format: 1,
    id: 'rooms',
    kind: 'effects3D',
    lightings: {
      daylight: { mode: 'retro', level: 0.8, sun: 0.5, direction3D: { x: 0, y: 0, z: 1 }, tint: '#ffd492' },
      shade: { mode: 'retro', level: 0.32, sun: 0, tint: '#96caff' },
    },
    materials: { neon: { color: '#ffdc82', glow: 1 } },
  },
})
export const lighting: SceneLighting3D = {
  lamps: [],
  areas: ['daylight', 'shade'].map((name, index) => ({
    name,
    path: name,
    priority: 0,
    lighting: settings.lightings[name]!,
    world: compose3D({ x: index ? 3 : -3, y: 1, z: 0 }),
    region: { shape: 'box', size3D: { x: 6, y: 8, z: 10 } },
  })),
}
export function game(position: () => number): Game<number> {
  return {
    init(_, world) {
      spawnFigure3D(world, 'hero')
      return 0
    },
    update: (state) => state,
    draw({ world }) {
      const renderer = fixtureRenderer(hostOf(world))
      const hero = world.queryFirst(pose3D)!
      placeFigure3D(hero, { position3D: { x: position(), y: 0, z: 0 }, scale3D: { x: 0.72, y: 0.72, z: 0.72 } })
      stepFigures3D(world)
      clear3D(renderer, '#131a30')
      camera3D(renderer, { position3D: { x: 0, y: 2.5, z: 6.6 }, target3D: { x: 0, y: 1.35, z: 0 } })
      beautify3D(renderer, { settings, lighting, tick: 0 })
      for (const side of [-1, 1]) {
        const x = side * 3
        box(renderer, x, 2, -2, 6, 4, 0.25, '#abbed4', side < 0 ? 11 : 12)
        box(renderer, x, -0.12, 0, 6, 0.24, 5, '#657993', 13)
        box(renderer, x, 3.95, -1.8, 6, 0.32, 0.6, '#334466', 14)
        box(renderer, x, 0.18, -1.8, 6, 0.36, 0.4, '#334466', 14)
        for (const post of [0.16, 5.75]) box(renderer, side * post, 2, -1.67, 0.32, 4, 0.5, '#425376', 15)
        for (const y of [0.55, 2.95]) box(renderer, x, y, -1.8, 5.5, 0.06, 0.12, '#ffffff', 16, 'neon')
        for (let tile = 0; tile < 6; tile++) box(renderer, side * (tile + 0.5), 0, 0, 0.97, 0.015, 4.95, '#849aaf', 17)
        box(renderer, side * 4, 0.25, -0.6, 1.65, 0.5, 1.55, '#576583', 18)
        drawModel3D(renderer, 'robot', {
          position3D: { x: side * 4, y: 1.57, z: -0.6 },
          scale3D: { x: 0.6, y: 0.6, z: 0.6 },
          owner: side < 0 ? 21 : 22,
        })
      }
      drawFigure3D(renderer, 'hero', hero.get(pose3D)!, { owner: 31 })
    },
  }
}
function box(
  renderer: Renderer,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: string,
  owner: number,
  material?: string,
) {
  drawBox3D(renderer, {
    position3D: { x, y, z },
    scale3D: { x: width, y: height, z: depth },
    color,
    owner,
    ...(material && { material }),
  })
}
