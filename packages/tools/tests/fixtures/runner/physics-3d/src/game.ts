import { defineGame } from '@automataframework/core'

const physicsPackage = '@automataframework/physics'

export async function createGame() {
  const { addBody3D, bodyPosition3D, loadPhysics3D, physicsModule3D } = await import(physicsPackage)
  const engine = await loadPhysics3D()
  return defineGame({
    modules: [physicsModule3D(engine)],
    start(_options, simulation) {
      addBody3D(
        simulation,
        'ball',
        { type: 'rigidbody', shapes: [{ shape: 'sphere', radius: 0.25 }] },
        { x: 0, y: 2, z: 0 },
      )
      return { height: 2 }
    },
    update(_game, simulation) {
      simulation.game.height = bodyPosition3D(simulation, 'ball').y
    },
  })
}
