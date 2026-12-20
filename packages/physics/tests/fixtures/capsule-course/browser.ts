import {
  createContext,
  newState,
  step as stepGame,
  provide,
  recordPlay,
  replayPlay,
  ticksPerSecond,
  type PlayerInput,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { openStage3D } from '../../../../3d/src/index.ts'
import { bodyPosition3D, landingMark3D, loadPhysics3D, worldQuery3D } from '../../../src/index.ts'
import { capsuleCourse, manifest } from './game.ts'

const keys = new Set<string>()
window.addEventListener('keydown', (event) => keys.add(event.code))
window.addEventListener('keyup', (event) => keys.delete(event.code))
window.addEventListener('blur', () => keys.clear())
const stick = document.querySelector('button#move')!
let across = 0,
  forward = 0,
  jump = false
for (const button of document.querySelectorAll('button')) {
  function read(event: PointerEvent) {
    if (button !== stick) {
      jump = true
      return
    }
    const bounds = button.getBoundingClientRect()
    across = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
    forward = ((event.clientY - bounds.top) / bounds.height) * 2 - 1
  }
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId)
    read(event)
  })
  button.addEventListener('pointermove', (event) => {
    if (button.hasPointerCapture(event.pointerId)) read(event)
  })
  button.addEventListener('lostpointercapture', () => {
    if (button === stick) across = forward = 0
    else jump = false
  })
}
function controls(): PlayerInput {
  const pad = navigator.getGamepads?.()[0]
  const x = across + Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')) + (pad?.axes[0] ?? 0)
  const z = forward + Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')) + (pad?.axes[1] ?? 0)
  const scale = Math.max(1, Math.sqrt(x * x + z * z))
  return {
    sticks: { move: [x / scale, z / scale] },
    down: jump || keys.has('Space') || pad?.buttons[0]?.pressed ? ['jump'] : [],
  }
}
async function start() {
  const game = capsuleCourse(await loadPhysics3D())
  const own = createContext()
  const stage = await provide(own, () =>
    openStage3D()({ manifest, parent: document.body, pixelArt: false, read: async () => new Blob() }),
  )
  const fit = () => stage.fit(document.body.clientWidth, document.body.clientHeight)
  window.addEventListener('resize', fit)
  fit()
  const seed = { players: 1, seed: 1 }
  if (location.search !== '?frames') {
    let state = provide(own, () => newState(game, seed))
    const draw = () => stage.draw(game, state)
    draw()
    startLoop({
      step() {
        state = provide(own, () => (state.outcome ? newState(game, seed) : stepGame(game, state, [controls()])))
      },
      draw,
      onError: (error) => globalThis.reportError(error),
    })
    return
  }
  const recording = provide(own, () => recordPlay(game, seed))
  window.courseFrame = async (seconds) => {
    const state = provide(own, () => {
      let current = recording.push([controls()])
      while (current.tick < seconds * ticksPerSecond) current = recording.push([controls()])
      return current
    })
    stage.draw(game, state)
    const { owner } = await stage.readTargets3D()
    const ringVisible = owner.some((id) => id > 7)
    return provide(own, () => ({
      ringVisible,
      position: bodyPosition3D('player'),
      mark: landingMark3D(state.game.capsule, worldQuery3D())?.position3D,
    }))
  }
  window.courseReplay = () => provide(own, () => replayPlay(game, recording.finish()).same)
}
export type CourseFrame = {
  ringVisible: boolean
  position: ReturnType<typeof bodyPosition3D>
  mark: ReturnType<typeof bodyPosition3D> | undefined
}
declare global {
  interface Window {
    courseFrame: (seconds: number) => Promise<CourseFrame>
    courseReplay: () => boolean
  }
}
void start()
