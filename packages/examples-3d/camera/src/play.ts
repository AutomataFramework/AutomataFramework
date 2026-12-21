import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import * as scene from '@automataframework/3d/scene'
import { worldQuery3D } from '../../../physics/src/index.ts'
import { room, at } from '../../orbit/src/room.ts'
export async function play(orbit: boolean) {
  const settings = scene.cameras3D({
    shoulder: { shoulder: 0.2, headHeight: 1.1, tiers: { near: 1.4, middle: 2.6, far: 4 } },
    orbit: { distance: 4.6, pitch: -16 },
  })
  const shoulder = scene.createShoulderCamera3D(settings),
    around = scene.createOrbitCamera3D(settings)
  const camera = orbit ? around : shoulder
  const { own, parent, stage, input, init, fadeable } = await room((id) => camera.fades[id] ?? 1)
  const position3D = at(-3.5, 0, 0)
  const button = document.querySelector('button')!
  let direction = 0
  function walk() {
    direction = position3D.x < 0 ? 1 : -1
    button.disabled = true
    button.textContent = 'Walking…'
  }
  button.addEventListener('click', walk)
  const id = 'automata-boy'
  const game: core.Game<number> = {
    init(_, world) {
      init()
      scene.spawnFigure3D(world, id, { position3D })
      return 0
    },
    update(state) {
      if (core.wasPressed('walk') && !direction) walk()
      position3D.x += direction * 0.035
      if (direction * position3D.x >= 3.5) {
        direction = 0
        button.disabled = false
        button.textContent = 'Walk back'
      }
      const entity = [...state.world.query(scene.pose3D)][0]!
      const facing = (direction * Math.PI) / 4
      scene.placeFigure3D(entity, { position3D, rotation3D: { x: 0, y: Math.sin(facing), z: 0, w: Math.cos(facing) } })
      scene.stepFigures3D(state.world, () => [
        ({ rotations }, rig) => {
          for (const [i, joint] of rig.joints.entries()) {
            if (!joint.name.startsWith('upperLeg')) continue
            const angle = direction * Math.sin(position3D.x * 5) * (joint.name.endsWith('Left') ? 0.22 : -0.22)
            const { x, y, z, w } = joint.rotation3D,
              c = Math.cos(angle),
              s = Math.sin(angle)
            rotations.splice(i * 4, 4, c * x + s * w, c * y - s * z, c * z + s * y, c * w - s * x)
          }
        },
      ])
      const target = {
        body: id,
        position3D,
        velocity3D: at(direction * 2.1, 0, 0),
        facing3D: at(0, 0, -1),
        grounded: true,
        landed: 0,
      }
      const controls = { target, fadeable, look: scene.readLook3D(), recenter: core.wasPressed('recenter') }
      if (orbit) scene.updateOrbitCamera3D(around, controls, worldQuery3D(), state.tick, settings)
      else scene.updateShoulderCamera3D(shoulder, controls, worldQuery3D(), state.tick, settings)
      return state
    },
    draw({ world }) {
      studio.camera3D(orbit ? scene.orbitShot3D(around, settings) : scene.shoulderShot3D(shoulder, settings))
      studio.drawFigure3D(id, [...world.query(scene.pose3D)][0]!.get(scene.pose3D)!, { owner: 60001 })
    },
  }
  let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
  let previous = performance.now()
  function live(now: number) {
    previous = Math.max(previous, now - 250)
    for (; previous <= now; previous += 1000 / core.ticksPerSecond)
      state = core.provide(own, () => core.step(game, state, input.real()))
    stage.draw(game, state)
    requestAnimationFrame(live)
  }
  stage.limitPixelRatio(1)
  onresize = () => stage.fit(parent.clientWidth, parent.clientHeight)
  dispatchEvent(new Event('resize'))
  live(previous)
  Object.assign(globalThis, { __automata3D: { read: stage.readTargets3D, camera, position3D } })
}
