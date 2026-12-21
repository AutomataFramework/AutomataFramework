import { type Game } from '@automataframework/core'
import { run3D, drawBox3D, clear3D, camera3D, drawFigure3D } from '../../../src/index.ts'
import {
  type Rig3D,
  jointWorld3D,
  createPoseSolver3D,
  poseSolverLayer3D,
  pose3D,
  stepFigures3D,
  spawnFigure3D,
} from '../../../src/scene.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { ramp, lift, angle } from './ramp.ts'
const solver = createPoseSolver3D()
let tick = 0
let goal = 1
let rig: Rig3D
let matrices: number[]
const game: Game<number> = {
  init(_, world) {
    spawnFigure3D(world, 'hero', { position3D: { x: 0, y: 1.32, z: 0 } })
    return 0
  },
  update: (state) => state,
  draw({ world }) {
    while (tick < goal) {
      const { pose } = lift(++tick)
      stepFigures3D(world, (_, figure) => {
        rig = figure.rig
        return [poseSolverLayer3D(pose, ramp, solver, { ankleHeight: 0.07 })]
      })
    }
    clear3D('#15253b')
    camera3D({ position3D: { x: 2.5, y: 2.1, z: 4.6 }, target3D: { x: 0, y: 1.4, z: 0 }, near: 0.1, far: 15 })
    drawBox3D({
      position3D: { x: 0, y: -0.1 / Math.cos(angle), z: 0 },
      rotation3D: { x: 0, y: 0, z: -Math.sin(angle / 2), w: Math.cos(angle / 2) },
      scale3D: { x: 4.5, y: 0.2, z: 1.7 },
      color: '#568890',
      owner: 1,
    })
    drawBox3D({
      position3D: lift(tick).box,
      scale3D: { x: 0.36, y: 0.36, z: 0.36 },
      color: '#ffb444',
      owner: 2,
    })
    const hero = world.queryFirst(pose3D)!.get(pose3D)!
    matrices = hero.matrices
    drawFigure3D('hero', hero, { owner: 3, color: 0xffffff })
  },
}
const stage = await run3D(game, {
  manifest: {
    ...manifest,
    size: innerHeight > innerWidth ? [240, 220] : manifest.size,
    look3D: 'plain',
    content: [{ id: 'hero', kind: 'figure3D', path: 'hero.json' }],
    assets: [{ id: 'body', kind: 'model3D', role: 'figure', path: 'bendy.glb' }],
  },
})
stage.pause()
stage.fit(innerWidth, innerHeight)
function draw(ticks: number) {
  goal = ticks
  stage.drawNow()
  return tick
}
const joint = (name: string) => jointWorld3D(rig, matrices, name, new Float32Array(16))
async function inspect(ticks: number) {
  draw(ticks)
  const { owner } = await stage.readTargets3D()
  return {
    tick,
    boxCenter: (owner.indexOf(2) + owner.lastIndexOf(2)) / (2 * owner.length),
    handHeight: joint('handRight')[13]!,
    facingUp: joint('head')[9]!,
    feet: ['footLeft', 'footRight'].map((name) => joint(name)[13]!),
    visible: [1, 2, 3].map((id) => owner.includes(id)),
  }
}
export type PoseDemo = typeof inspect
Object.assign(window, { poseDemo: inspect })
if (!new URLSearchParams(location.search).has('manual')) {
  const start = performance.now()
  function animate() {
    if (draw(1 + Math.floor((performance.now() - start) * 0.06)) < 180) requestAnimationFrame(animate)
  }
  animate()
}
