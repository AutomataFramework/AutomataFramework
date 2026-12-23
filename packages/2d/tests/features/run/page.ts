import {
  createSimulation,
  defaultBindings,
  drawFrame,
  engineFor,
  isDown,
  openRenderer,
  step,
} from '@automataframework/core'
import { startLoop } from '@automataframework/core/browser'
import { module2D, stage2D } from '../../../src/index.ts'
import { game } from '../../fixtures/move-a-shape.ts'
import { readControls } from './controls.ts'

function play(canvas?: HTMLCanvasElement, walking = false) {
  const api = { ready: false }
  async function start() {
    const manifest = await (await fetch('automata.json')).json()
    const { plan, content } = await engineFor<{ x: number; y: number }>({
      ...game,
      modules: [module2D(canvas ? { canvas } : {})],
      ...(walking && {
        update(_, simulation) {
          if (isDown(simulation, 'pointer')) simulation.game.x += 1
        },
      }),
    }).build()
    const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    const renderer = await openRenderer(plan, { parent: document.body, manifest })
    const stage = renderer.shared(stage2D)
    if (!canvas) document.body.style.cssText = 'margin:0;height:100vh;overflow:clip;position:relative'
    stage.fit(canvas?.clientWidth ?? innerWidth, canvas?.clientHeight ?? innerHeight)
    const reader = readControls(stage, undefined, defaultBindings)
    Object.assign(api, {
      state: () => simulation.state,
      touch: reader.touch,
      stats: () => ({ ...stage.stats(), ticks: simulation.state.tick, renderer: stage.rendererName() }),
    })
    startLoop({
      step: () => step(simulation, reader.read()),
      draw() {
        drawFrame(simulation, renderer)
        api.ready = true
      },
      onError: (error) => globalThis.reportError(error),
    })
  }
  void start()
  return api
}
Object.assign(window, { runGame: play, runWalker: () => play(undefined, true) })
