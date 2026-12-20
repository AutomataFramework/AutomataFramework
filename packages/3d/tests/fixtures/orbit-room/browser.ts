import { createContext, newState, provide, step, ticksFromSeconds } from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { openStage3D } from '../../../src/index.ts'
import { loadPhysics3D } from '../../../../physics/src/index.ts'
import { orbitRoom, manifest } from './game.ts'
import { controls } from '../camera-yard/controls.ts'

let pointer: number | undefined
let previous: PointerEvent | undefined
let mouse: [number, number] = [0, 0]
let drag: [number, number] = [0, 0]
window.addEventListener('pointerdown', (event) => {
  if (event.target instanceof HTMLButtonElement || pointer !== undefined) return
  pointer = event.pointerId
  previous = event
})
window.addEventListener('pointermove', (event) => {
  if (pointer !== undefined && event.pointerId !== pointer) return
  if (pointer === undefined && (event.pointerType !== 'mouse' || event.buttons)) return
  if (previous) {
    const delta = pointer === undefined ? mouse : drag
    delta[0] += (event.clientX - previous.clientX) / innerWidth
    delta[1] += (event.clientY - previous.clientY) / innerHeight
  }
  previous = event
})
function release(event: PointerEvent) {
  if (pointer !== undefined && event.pointerId !== pointer) return
  pointer = previous = undefined
}
window.addEventListener('pointerup', release)
window.addEventListener('pointercancel', release)

async function start() {
  const mode = new URLSearchParams(location.search).get('wall') ?? ''
  const game = orbitRoom(await loadPhysics3D(), mode)
  if (mode === 'splat')
    manifest.assets = [{ kind: 'model3D', id: 'piece', path: 'piece.glb', role: 'piece', surface: 'splat' }]
  const own = createContext()
  const stage = await provide(own, () =>
    openStage3D()({
      manifest,
      parent: document.body,
      pixelArt: false,
      read: async (path) => (await fetch(path)).blob(),
    }),
  )
  const fit = () => stage.fit(innerWidth, innerHeight)
  window.addEventListener('resize', fit)
  fit()
  let state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const advance = () => {
    const input = controls()
    input.sticks = { ...input.sticks, 'look-drag': drag, 'look-mouse': mouse }
    drag = [0, 0]
    mouse = [0, 0]
    state = provide(own, () => step(game, state, [input]))
  }
  const draw = () => stage.draw(game, state)
  advance()
  draw()
  window.walk = (ticks) => {
    const weights: number[] = []
    for (let tick = 0; tick < ticks; tick++) {
      advance()
      weights.push(state.game.camera.fades.screen ?? 1)
    }
    draw()
    return { weights, backend: stage.rendererName3D() }
  }
  if (!mode && location.search !== '?frames')
    startLoop({ step: advance, draw, onError: (error) => globalThis.reportError(error) })
  window.orbitFrame = async (seconds) => {
    while (state.tick < ticksFromSeconds(seconds)) advance()
    draw()
    const { owner, width, height } = await stage.readTargets3D()
    return { yaw: state.game.camera.yaw, middle: owner[Math.floor(height / 2) * width + Math.floor(width / 2)]! }
  }
}
declare global {
  interface Window {
    walk: (ticks: number) => { weights: number[]; backend: string }
    orbitFrame: (seconds: number) => Promise<{ middle: number; yaw: number }>
  }
}
void start()
