import { fixtureStage } from '../../../../3d/tests/lib/stage.ts'
import { fixtureRenderer } from '../../../../3d/tests/lib/renderer.ts'
import { simulationOf } from '@automataframework/core'
import { deliveries } from '../../features/brains-3d/resident.ts'
import {
  createContext,
  provide,
  newState,
  step,
  ticksPerSecond,
  createRuleMemory,
  type Manifest,
} from '@automataframework/core'
import { addModel3D, automataLook3D, drawScene3D, camera3D, clear3D } from '../../../../3d/src/index.ts'
import { resolveScene3D } from '@automataframework/3d/scene'
import { loadPhysics3D, bodyPosition3D } from '@automataframework/physics'
import { findPlace } from '@automataframework/extensions/maps'
import { mountMap } from '../../../../shell/tests/fixtures/harbour-map.ts'
import { toMap2D } from '../../../src/index.ts'
import { harbour } from './harbour.ts'
import { world, walk } from './world.ts'

const depth = location.search === '?depth'
const manifest: Manifest = {
  format: 1,
  id: 'harbour',
  name: 'Harbour',
  size: [320, 180],
  languages: ['en'],
  start: 'play',
  content: [],
  look3D: depth ? 'plain' : automataLook3D.name,
  assets: [{ kind: 'model3D', id: 'tree-oak', role: 'piece', path: 'tree.glb', surface: 'splat' }],
}
const own = createContext()
const stage = await provide(own, () =>
  fixtureStage()({
    manifest,
    parent: document.body,
    pixelArt: false,
    read: async (path) => (await fetch(path)).blob(),
  }),
)
provide(own, () => {
  for (const [id, model] of Object.entries(world.models)) addModel3D(id, model)
})
const seed = { players: 1, seed: 1 }
async function overlap(front: boolean) {
  const file = structuredClone(world.scene)
  file.objects.find((item) => item.id === 'wall')!.position3D!.z = front ? -1 : -3
  const scene = resolveScene3D(file)
  for (const item of scene.objects) item.visible = item.id === 'wall' || item.id === 'tree'
  const game = {
    init: () => 0,
    update: () => {
      throw new Error('Static scene')
    },
    draw() {
      clear3D(fixtureRenderer(), '#21334a')
      camera3D(fixtureRenderer(), {
        position3D: { x: 3, y: 1.6, z: 4 },
        target3D: { x: 3, y: 1.6, z: -2 },
        near: 1,
        far: 12,
      })
      drawScene3D(fixtureRenderer(), scene)
    },
  }
  stage.draw(
    game,
    provide(own, () => newState(game, seed)),
  )
  const targets = await stage.readTargets3D()
  return {
    backend: stage.rendererName3D(),
    width: targets.width,
    height: targets.height,
    owner: new Uint8Array(targets.owner.buffer).toBase64(),
    depth: new Uint8Array(targets.depth.buffer).toBase64(),
    colour: targets.colour.toBase64(),
    expected: scene.objects.findIndex((item) => item.id === (front ? 'wall' : 'tree')) + 1,
  }
}
const fit = () => stage.fit(innerWidth, innerHeight)
async function play() {
  const game = walk(await loadPhysics3D())
  let state = provide(own, () => newState(game, seed))
  fit()
  window.addEventListener('resize', fit)
  const map = world.map!
  map.size = { width: 432, height: 320 }
  const memory = createRuleMemory()
  for (const place of map.places) findPlace(simulationOf(own)!, map, memory, place.id)
  const panel = document.querySelector('main')!
  const player = mountMap(panel, map, world.paths, memory)
  const button = document.querySelector('#map')!
  button.addEventListener('click', () => {
    panel.hidden = !panel.hidden
    document.querySelector('footer')!.hidden = !panel.hidden
    button.textContent = panel.hidden ? 'Map' : 'Close map'
    button.setAttribute('aria-expanded', String(!panel.hidden))
    player.set(
      toMap2D(
        harbour.map!,
        provide(own, () => bodyPosition3D('player')),
      ),
    )
  })
  let held = 0
  for (const [id, direction] of [
    ['walk', 1],
    ['back', -1],
  ] as const) {
    const control = document.getElementById(id)!
    control.addEventListener('pointerdown', (event) => {
      control.setPointerCapture(event.pointerId)
      held = direction
    })
    control.addEventListener('lostpointercapture', stop)
  }
  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') held = 1
    if (event.key === 'ArrowLeft') held = -1
  })
  function stop() {
    held = 0
  }
  window.addEventListener('keyup', stop)
  window.addEventListener('blur', stop)
  function advance() {
    const x = held || navigator.getGamepads?.()[0]?.axes[0] || 0
    if (panel.hidden) state = provide(own, () => step(game, state, [{ down: [], sticks: { move: [x, 0] } }]))
  }
  const draw = () => stage.draw(game, state)
  draw()
  window.harbourFrame = async (seconds) => {
    while (panel.hidden && state.tick < seconds * ticksPerSecond) advance()
    draw()
    await stage.readTargets3D()
    return provide(own, () => bodyPosition3D('player').x)
  }
}
if (depth) {
  stage.limitPixelRatio(1)
  stage.fit(320, 180)
  window.overlap = overlap
} else if (location.search === '?deliveries') window.deliveries = deliveries
else await play()
declare global {
  interface Window {
    deliveries: typeof deliveries
    overlap: typeof overlap
    harbourFrame: (seconds: number) => Promise<number>
  }
}
