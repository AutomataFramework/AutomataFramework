import { playInput } from '../../../../shell/src/features/play-input/input.ts'
import { startSettings } from '../../../../shell/src/features/startup/startup.ts'
import { browserAsks } from '../../../../shell/src/features/settings/settings.ts'
import { yaw3D } from '../../../src/scene.ts'
import {
  defaultBindings,
  type Controls,
  createContext,
  newState,
  provide,
  step,
  ticksFromSeconds,
  type PlayerInput,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { openStage3D } from '../../../src/index.ts'
import { bodyPosition3D, loadPhysics3D } from '../../../../physics/src/index.ts'
import { cameraYard, manifest } from './game.ts'

function stick(id: string) {
  const button = document.getElementById(id)!
  let finger: number | undefined
  let value: [number, number] = [0, 0]
  function read(event: PointerEvent) {
    const bounds = button.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) * 2) / bounds.width - 1
    const y = ((event.clientY - bounds.top) * 2) / bounds.height - 1
    const length = Math.max(1, Math.sqrt(x * x + y * y))
    value = [x / length, y / length]
  }
  button.addEventListener('pointerdown', (event) => {
    finger = event.pointerId
    if (event.isTrusted) button.setPointerCapture(event.pointerId)
    read(event)
  })
  button.addEventListener('pointermove', (event) => {
    if (finger === event.pointerId) read(event)
  })
  function release(event: PointerEvent) {
    if (event.pointerId !== finger) return
    finger = undefined
    value = [0, 0]
  }
  button.addEventListener('pointerup', release)
  button.addEventListener('pointercancel', release)
  button.addEventListener('lostpointercapture', release)
  return () => value
}
const move = stick('move')
const look = stick('look')
const keys = new Set<string>()
window.addEventListener('keydown', (event) => keys.add(event.code))
window.addEventListener('keyup', (event) => keys.delete(event.code))
window.addEventListener('blur', () => keys.clear())
function controls(input: PlayerInput): PlayerInput {
  const pad = navigator.getGamepads?.()[0]
  const axis = (positive: string, negative: string, index: number) =>
    Number(keys.has(positive)) - Number(keys.has(negative)) + (pad?.axes[index] ?? 0)
  return {
    down: [
      ...input.down,
      ...(keys.has('KeyC') || pad?.buttons[11]?.pressed ? ['recenter'] : []),
      ...(keys.has('ShiftLeft') ? ['sprint'] : []),
    ],
    sticks: {
      ...input.sticks,
      move: [move()[0] + axis('KeyD', 'KeyA', 0), move()[1] + axis('KeyS', 'KeyW', 1)],
      look: [look()[0] + axis('ArrowRight', 'ArrowLeft', 2), look()[1] + axis('ArrowDown', 'ArrowUp', 3)],
    },
  }
}
async function start() {
  let fieldOfView = 0
  const game = cameraYard(await loadPhysics3D(), (value) => {
    fieldOfView = value
  })
  const own = createContext()
  const stage = await provide(own, () =>
    openStage3D()({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() }),
  )
  const bindings: Controls = {
    format: 1,
    id: 'yard',
    players: [{}],
    actions: [
      { id: 'look-drag', label: 'Look', kind: 'stick', keys: [], pad: [] },
      { id: 'recenter', label: 'Center', kind: 'button', keys: [], pad: [] },
    ],
    touchLook: { drag: 'look-drag', doubleTap: 'recenter' },
  }
  const input = playInput(stage, bindings, defaultBindings(bindings))
  input.reader?.inPlay(true)
  const data = new Map<string, string>()
  const settings = startSettings(
    own,
    {
      get: (key) => data.get(key) ?? null,
      set: (key, value) => void data.set(key, value),
      remove: (key) => void data.delete(key),
    },
    manifest.id,
    ['en'],
    browserAsks(),
  )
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
  if (location.search !== '?frames')
    startLoop({ step: advance, draw, onError: (error) => globalThis.reportError(error) })
  Object.assign(window, {
    __automata3D: {
      get fieldOfView() {
        return fieldOfView
      },
      get yaw() {
        return state.game.camera.yaw
      },
      get facing() {
        return yaw3D(state.game.capsule.facing3D)
      },
      motion(level: 0 | 2) {
        settings.set('motion', level)
      },
    },
  })
  window.yardFrame = async (seconds) => {
    while (state.tick < ticksFromSeconds(seconds)) advance()
    draw()
    const { owner, width, height } = await stage.readTargets3D()
    return {
      middle: owner[Math.floor(height / 2) * width + Math.floor(width / 2)]!,
      z: provide(own, () => bodyPosition3D('player').z),
      pivot: state.game.camera.pivot3D.z,
      tier: state.game.camera.tier,
    }
  }
}
declare global {
  interface Window {
    yardFrame: (seconds: number) => Promise<{ middle: number; z: number; pivot: number; tier: string }>
  }
}
void start()
