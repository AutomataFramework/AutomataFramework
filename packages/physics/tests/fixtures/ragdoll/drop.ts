import { hashState, restoreState, serialize, step } from '@automataframework/core'
import {
  addBody3D,
  loadPhysics3D,
  startRagdoll3D,
  readRagdoll3D,
  stopRagdoll3D,
  type PhysicsEngine3D,
  type RagdollBone3D,
} from '../../../src/index.ts'
import { liveWorld } from '../../../src/world/world.ts'
import { emptyWorld, idle, point } from '../../lib/physics.ts'

const bones = Array.from({ length: 12 }, (_, index): RagdollBone3D => ({
  bone: 'segment' + index,
  ...(index && { parent: 'segment' + (index - 1) }),
  mass: 1,
  shape: { id: 'segment', shape: 'capsule', height: 0.32, radius: 0.06 },
  joint:
    index % 3 === 0
      ? { type: 'ball' }
      : {
          type: 'hinge',
          axis3D: { x: 1, y: 0, z: 0 },
          limits: index % 2 ? { min: -90, max: 0 } : { min: 0, max: 90 },
        },
}))
const pose = bones.map(({ bone }, index) => ({
  bone,
  position3D: point(6 - index * 0.34),
  rotation: { ...point(0), w: 1 },
}))

function drop(engine: PhysicsEngine3D, reload: boolean) {
  const run = emptyWorld(engine)
  const { own, game } = run
  let state = run.state
  try {
    addBody3D(
      own,
      'floor',
      { type: 'static', shapes: [{ id: 'floor', shape: 'box', size3D: { x: 30, y: 1, z: 30 } }] },
      point(-0.5),
    )
    startRagdoll3D(liveWorld(own), 'chain', bones, pose, { x: 0.3, y: 0, z: 2 })
    const hashes: string[] = []
    for (let tick = 1; tick <= 600; tick++) {
      state = step(game, state, [idle, idle])
      if (reload && tick === 300) {
        const before = readRagdoll3D(own, 'chain')
        const restored = restoreState<typeof state.game>(JSON.parse(JSON.stringify(serialize(state))), own)
        if (!restored.ok) throw Error(restored.missing)
        state = restored.state
        const after = readRagdoll3D(own, 'chain')
        if (after.length !== 12 || JSON.stringify(after) !== JSON.stringify(before))
          throw Error('Lost bone poses on load')
      }
      if (tick % 60 === 0) hashes.push(hashState(state))
    }
    const final = readRagdoll3D(own, 'chain')
    if (!final.every(({ position3D }) => position3D.y < 2 && position3D.y > 0)) throw Error('Ragdoll missed the floor')
    stopRagdoll3D(own, 'chain')
    const live = liveWorld(own)
    if (readRagdoll3D(own, 'chain').length || live.world.bodies.len() !== 1 || live.world.impulseJoints.len())
      throw Error('Ragdoll survived removal')
    return hashes
  } finally {
    own.destroy()
  }
}

export async function dropRagdoll() {
  const engine = await loadPhysics3D()
  return { straight: drop(engine, false), restored: drop(engine, true) }
}
