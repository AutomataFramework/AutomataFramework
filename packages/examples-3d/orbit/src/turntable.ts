import * as scene from '@automataframework/3d/scene'
import { scale3D, type Vector3D, type WorldQuery3D } from '@automataframework/core'
import { startTurntable, turnView } from '../../shared/src/turntable.ts'

export function orbitRoom(framing: scene.TurntableSettings) {
  const { look, shoulder, orbit } = scene.cameras3D({
    shoulder: {
      headHeight: framing.target3D.y,
      restTier: 'far',
      tiers: { near: 1.4, middle: 2.6, far: framing.distance },
    },
  })
  const sensitivity = { ...look, stickSpeed: { x: orbit.turnSpeed, y: orbit.turnSpeed } }
  const initial = () => ({
    ...startTurntable(framing),
    length: framing.distance,
    tier: 'far' as scene.SpringArm['tier'],
    velocity: 0,
    fades: {} as scene.WallFades,
    holds: {} as scene.WallFades,
  })
  const camera = initial()
  function pivot(position3D: Vector3D) {
    return { ...position3D, y: position3D.y + shoulder.headHeight }
  }
  function shot(position3D: Vector3D) {
    return scene.turntableShot(camera, { ...framing, target3D: pivot(position3D), distance: camera.length })
  }
  return {
    camera,
    shot,
    reset: () => Object.assign(camera, initial()),
    step(input: scene.FollowLookInput, query: WorldQuery3D) {
      if (input.recenter) Object.assign(camera, startTurntable(framing))
      else turnView(input.look, camera, framing, sensitivity)
      const { target, fadeable } = input
      const target3D = pivot(target.position3D)
      const backward = scale3D(scene.forward(camera.yaw, camera.pitch), -1)
      scene.springArm(camera, target3D, backward, target, query, shoulder, fadeable)
      const blockers = scene.fadeSweep(query, input, shot(target.position3D).position3D, shoulder)
      Object.assign(camera, scene.wallFade(camera.fades, blockers, camera))
    },
  }
}
