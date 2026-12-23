import {
  gameFromPlan,
  engineFor,
  openRenderer,
  drawFrame,
  createSimulationHost,
  recordPlay,
  replayPlay,
  ticksPerSecond,
} from '@automataframework/core'
import { module3D, plainLook3D, render3D, camera3D, drawLandingMark3D } from '@automataframework/3d'
import { bodyPosition3D, landingMark3D, worldQuery3D } from '../../../physics/src/index.ts'
import { course } from '../src/course.ts'

// Run the same sector game at exact ticks. A separate target isolates the landing ring from sector owners.
async function replayCourse() {
  const { game: source } = await course(fetch, 'capsule')
  const own = createSimulationHost()
  const manifest = await (await fetch('automata.json')).json()
  let markToDraw: ReturnType<typeof landingMark3D>
  const definition = {
    ...source,
    modules: [...(source.modules ?? []), module3D({ looks: [plainLook3D()] })],
    systems: {
      ...source.systems,
      onPrepare: [],
      onDraw: [
        (target: import('@automataframework/core').Renderer) => {
          camera3D(target, { position3D: { x: 4, y: 4, z: 9 }, target3D: { x: 4, y: 0, z: 5 } })
          if (markToDraw) drawLandingMark3D(target, markToDraw)
        },
      ],
    },
  }
  const { plan } = await engineFor(definition).build({ content: null })
  const renderer = await openRenderer(plan, {
    host: own,
    manifest: { ...manifest, look3D: 'plain' },
    parent: document.body,
    canvas: document.createElement('canvas'),
    pixelArt: false,
    read: async (path) => (await fetch(path)).blob(),
  })
  const stage = renderer.shared(render3D)
  const game = gameFromPlan(definition, plan, renderer)
  try {
    stage.fit(640, 360)
    const recording = recordPlay(game, { players: 1, seed: 1 }, undefined, own)
    function advance(seconds: number, jump: boolean) {
      const step = () => recording.push([{ down: jump ? ['act'] : [], sticks: { move: [1, 0] } }])
      let state = step()
      while (state.tick < seconds * ticksPerSecond) state = step()
      const position = bodyPosition3D(own, 'player')
      const mark = landingMark3D(own, state.game, worldQuery3D(own))
      return { state, position, mark }
    }
    const walk = advance(0.5, false)
    const jump = advance(1, true)
    markToDraw = jump.mark
    drawFrame(game, jump.state)
    const { owner } = await stage.readTargets3D()
    const finish = advance(6, false)
    return {
      walking: walk.position,
      groundedMark: walk.mark?.position3D,
      jumping: jump.position,
      ringVisible: owner.some((id) => id > 7),
      mark: jump.mark?.position3D,
      finish: finish.position,
      same: replayPlay(game, recording.finish(), own).same,
    }
  } finally {
    plan.destroy()
    own.destroy()
  }
}
export type CourseReplay = typeof replayCourse
Object.assign(window, { replayCourse })
