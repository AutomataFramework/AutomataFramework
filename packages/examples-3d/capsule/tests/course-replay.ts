import {
  gameFromPlan,
  createContext,
  provide,
  recordPlay,
  release,
  replayPlay,
  ticksPerSecond,
} from '@automataframework/core'
import { camera3D, drawLandingMark3D, openStage3D } from '@automataframework/3d'
import { bodyPosition3D, landingMark3D, worldQuery3D } from '../../../physics/src/index.ts'
import { course } from '../src/course.ts'

// Run the same sector game at exact ticks. A separate target isolates the landing ring from sector owners.
async function replayCourse() {
  const { game } = await course('capsule')
  const own = createContext()
  const manifest = await (await fetch('automata.json')).json()
  const stage = await provide(own, () =>
    openStage3D()({
      manifest: { ...manifest, look3D: 'plain' },
      parent: document.body,
      canvas: document.createElement('canvas'),
      pixelArt: false,
      read: async (path) => (await fetch(path)).blob(),
    }),
  )
  try {
    stage.fit(640, 360)
    const recording = provide(own, () => recordPlay(game, { players: 1, seed: 1 }))
    function advance(seconds: number, jump: boolean) {
      const step = () => recording.push([{ down: jump ? ['act'] : [], sticks: { move: [1, 0] } }])
      return provide(own, () => {
        let state = step()
        while (state.tick < seconds * ticksPerSecond) state = step()
        const position = bodyPosition3D('player')
        const mark = landingMark3D(state.game, worldQuery3D())
        return { state, position, mark }
      })
    }
    const walk = advance(0.5, false)
    const jump = advance(1, true)
    stage.draw(
      {
        ...gameFromPlan({ ...game, systems: {} }),
        draw() {
          camera3D({ position3D: { x: 4, y: 4, z: 9 }, target3D: { x: 4, y: 0, z: 5 } })
          if (jump.mark) drawLandingMark3D(jump.mark)
        },
      },
      jump.state,
    )
    const { owner } = await stage.readTargets3D()
    const finish = advance(6, false)
    return {
      walking: walk.position,
      groundedMark: walk.mark?.position3D,
      jumping: jump.position,
      ringVisible: owner.some((id) => id > 7),
      mark: jump.mark?.position3D,
      finish: finish.position,
      same: provide(own, () => replayPlay(game, recording.finish()).same),
    }
  } finally {
    stage.release()
    release(own)
  }
}
export type CourseReplay = typeof replayCourse
Object.assign(window, { replayCourse })
