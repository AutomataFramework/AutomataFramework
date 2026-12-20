import { playInput } from '../../../../shell/src/features/play-input/input.ts'
import {
  type Controls,
  defaultBindings,
  createContext,
  newState,
  provide,
  step,
  ticksFromSeconds,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { openStage3D } from '../../../src/index.ts'
import { bodyPosition3D, loadPhysics3D } from '../../../../physics/src/index.ts'
import { orbitRoom, manifest } from './game.ts'
import { controls } from '../camera-yard/controls.ts'

async function start() {
  const options = new URLSearchParams(location.search)
  const mode = options.get('wall') ?? ''
  const game = orbitRoom(await loadPhysics3D(), mode, options.get('obstacle') ?? '')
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
  const bindings: Controls = {
    format: 1,
    id: 'orbit',
    players: [{}],
    actions: [
      { id: 'look-drag', label: 'Look', kind: 'stick', keys: [], pad: [] },
      { id: 'look-mouse', label: 'Mouse look', kind: 'stick', keys: [], pad: [], mouse: ['move', 'scroll'] },
      { id: 'recenter', label: 'Center', kind: 'button', keys: ['KeyC'], pad: ['button:11'] },
    ],
    touchLook: { drag: 'look-drag', doubleTap: 'recenter' },
  }
  const input = playInput(stage, bindings, defaultBindings(bindings))
  input.reader?.inPlay(true)
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.pointerLockElement === stage.canvas) document.exitPointerLock?.()
  })
  const fit = () => stage.fit(innerWidth, innerHeight)
  window.addEventListener('resize', fit)
  fit()
  let state = provide(own, () => newState(game, { players: 1, seed: 1 }))
  const advance = () => {
    state = provide(own, () => step(game, state, [controls(input.real()[0]!)]))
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
  window.obstacleFrame = async (ticks) => {
    for (let tick = 0; tick < ticks; tick++) advance()
    draw()
    const { camera, shoulder } = state.game
    if (!shoulder) throw new Error('Choose an obstacle to test both cameras.')
    const { owner } = await stage.readTargets3D()
    return {
      backend: stage.rendererName3D(),
      length: shoulder.length,
      orbit: camera.arm.value,
      fades: shoulder.fades,
      orbitFades: camera.fades,
      visible: [...new Set(owner)].filter((id) => id >= 10).toSorted(),
      z: provide(own, () => bodyPosition3D('player').z),
    }
  }
  if (!mode && !options.has('frames'))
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
    obstacleFrame: (ticks: number) => Promise<{
      backend: string
      length: number
      orbit: number
      fades: Record<string, number>
      orbitFades: Record<string, number>
      visible: number[]
      z: number
    }>
    walk: (ticks: number) => { weights: number[]; backend: string }
    orbitFrame: (seconds: number) => Promise<{ middle: number; yaw: number }>
  }
}
void start()
