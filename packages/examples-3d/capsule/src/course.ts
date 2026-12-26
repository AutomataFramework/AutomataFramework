import { gameTick } from '@automataframework/core'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import * as physics from '@automataframework/physics'
import { readBuiltWorld3D } from '@automataframework/worlds'
import {
  advanceMotion3D,
  jumpMotion3D,
  motion3D,
  proceduralLayer3D,
  type MotionIntent3D,
} from '@automataframework/characters-3d'

const at = (x: number, y: number, z: number) => ({ x, y, z })
type ReadAsset = (path: string) => Promise<Response>
export async function course(
  readAsset: ReadAsset,
  mode: 'pose' | 'capsule',
  direct?: (intent: MotionIntent3D) => void,
) {
  const read = async (file: string) => (await readAsset('built/course/' + file + '.json')).json()
  const engine = await physics.loadPhysics3D()
  const built = readBuiltWorld3D(await read('world'), await read('colliders'))
  const ground =
    (simulation: core.Simulation) =>
    ({ x, y, z }: core.Vector3D) =>
      physics.worldQuery3D(simulation).ground(at(x, y + 0.6, z), 1, { skip: ['player'] })?.position3D.y ?? null
  const id = mode === 'pose' ? 'watchman-figure' : 'keeper-figure'
  const aim = { height: 1.32, forward: true }
  let gait = 0
  let position = at(3, 0, 5),
    contact = position,
    started = false,
    action: '' | 'wave' | 'reach' | 'jump' = '',
    elapsed = 0
  const game = core.defineGame<[], physics.FloatingCapsule3D & { status: string }>({
    traits: [motion3D],
    modules: [physics.physicsModule3D(engine)],
    kinds: [],
    versions: [],
    start(_, simulation) {
      const world = simulation.entities
      started = false
      gait = elapsed = 0
      action = ''
      const start = core.findSubject(simulation, 'start')?.place
      contact = position = start && 'z' in start ? start : at(3, 0, 5)

      physics.addSceneBodies3D(simulation, built.scene)
      const actor = scene.spawnFigure3D(world, id)
      actor.add(motion3D)
      actor.get(motion3D)!.intent.position3D = position
      scene.stepFigures3D(world)
      return Object.assign(
        { status: 'statusIdle' },
        physics.addFloatingCapsule3D(simulation, 'player', at(position.x, position.y + 1.1, position.z), {
          heightTolerance: 0.02,
        }),
      )
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          const capsule = state.game
          if (mode === 'pose' && core.wasPressed(simulation, 'gait')) gait = (gait + 1) % 3
          const keys = Number(core.isDown(simulation, 'forward')) - Number(core.isDown(simulation, 'back'))
          const direction = keys || core.stick(simulation, 'move')[0]
          physics.updateFloatingCapsule3D(simulation, capsule)
          const jumpPressed = mode === 'capsule' && core.wasPressed(simulation, 'act')
          physics.moveFloatingCapsule3D(
            simulation,
            capsule,
            {
              direction3D: at(direction, 0, 0),
              jumpPressed,
              jumpHeld: mode === 'capsule' && core.isDown(simulation, 'act'),
              sprint: gait === 1,
            },
            gameTick(state),
            { speed: gait === 2 ? 0.78 : 1.45, sprint: 2 },
          )
          position = physics.capsuleFeet3D(simulation, capsule)
          contact = physics.landingMark3D(simulation, capsule, physics.worldQuery3D(simulation))?.position3D ?? position
          const { intent } = [...simulation.entities.query(motion3D)][0]!.get(motion3D)!
          intent.crouch = Number(gait === 2)
          advanceMotion3D(intent, position, mode === 'pose' ? 0.845 : 0.78)
          if (capsule.grounded) started = true
          if (started && mode === 'capsule')
            jumpMotion3D(intent, capsule.grounded, physics.bodyVelocity3D(simulation, 'player').y)
          if (direction) intent.facing3D = at(Math.sign(direction), 0, 0)
          if (core.wasPressed(simulation, 'act') || core.wasPressed(simulation, 'wave')) {
            action = core.wasPressed(simulation, 'wave') ? 'wave' : mode === 'pose' ? 'reach' : 'jump'
            elapsed = 0
          }
          elapsed++
          if (action === 'jump' ? capsule.grounded : elapsed > 110) action = ''
          delete intent.action
          delete intent.right.target3D
          delete intent.lookAt3D
          if (action === 'reach' || action === 'wave') {
            intent.action = { kind: action, progress: elapsed / 111 }
            const { x, y, z } = position
            const { x: across, z: forward } = intent.facing3D
            aim.forward = forward > 0
            const target = at(x + 0.565 * across - 0.22 * forward, y + aim.height, z + 0.565 * forward + 0.22 * across)
            // Place the box against the palm, one hand length beyond the wrist.
            intent.lookAt3D =
              action === 'reach'
                ? at(target.x + 0.105 * across + 0.046 * forward, target.y, target.z + 0.105 * forward - 0.046 * across)
                : target
            if (action === 'reach') intent.right.target3D = target
          }
          direct?.(intent)
          scene.stepFigures3D(simulation.entities, (entity, figure) => [
            proceduralLayer3D(entity, figure, ground(simulation)),
          ])
          const stride =
            mode === 'pose'
              ? ['statusWalk', 'statusRun', 'statusCrouch'][gait]!
              : direction
                ? 'statusWalk'
                : 'statusIdle'
          const labels = { reach: 'statusReach', wave: 'statusWave', jump: 'statusJump' }
          capsule.status = action ? labels[action] : stride
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const { intent } = [...simulation.query(motion3D)][0]!.get(motion3D)!
          const target = intent.right.target3D && intent.lookAt3D
          if (target)
            studio.drawBox3D(renderer, {
              position3D: target,
              scale3D: at(0.1, 0.1, 0.1),
              color: '#ffce54',
              owner: 60002,
            })
          studio.drawFigure3D(renderer, id, [...simulation.query(scene.pose3D)][0]!.get(scene.pose3D)!, {
            owner: 60001,
          })
        },
      ],
    },
  })
  return { game, aim, position: () => position, contact: () => contact, action: () => action }
}
