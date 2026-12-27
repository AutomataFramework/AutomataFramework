import { Events, gameTick, type Simulation } from '@automataframework/core'
import { footsteps, travel } from '../shared/characters.ts'
import { liveWorld } from '../world/world.ts'
import { movement3D } from '../world/movement.ts'
import { bodyPosition3D } from '../bodies/bodies.ts'
import { updateFloatingCapsule } from './capsule.ts'
import { moveCapsule, type CharacterInput3D } from './movement.ts'

/**
 * Moves a named 3D character using controller input.
 * @param simulation - Simulation that owns the state.
 * @param name - Character identifier.
 * @param input - Requested movement.
 */
export function moveCharacter3D(simulation: Simulation, name: string, input: CharacterInput3D): void {
  const live = liveWorld(simulation)
  const character = live.characters.get(name)
  if (!character) throw Error('Add characterController3D to ' + name + ' before moving it.')
  const file = live.movementFiles.get(name)
  const { movement } = movement3D(file ? simulation.content('movement3D', file) : {})
  const { capsule } = character
  updateFloatingCapsule(simulation, capsule)
  const { jumped, velocity } = moveCapsule(simulation, capsule, input, gameTick(simulation), movement)
  const start = bodyPosition3D(simulation, name)
  const impact = { target: name, position3D: start }
  if (capsule.landed)
    simulation.trigger(Events.land, {
      target: name,
      position3D: capsule.landed.position3D,
      strength: capsule.landed.drop,
    })
  if (jumped) simulation.trigger(Events.jump, impact)
  if (capsule.grounded)
    live.walks.set(name, () => {
      const position3D = bodyPosition3D(simulation, name)
      const x = travel(start.x, position3D.x, velocity.x),
        z = travel(start.z, position3D.z, velocity.z)
      footsteps(simulation, character, Math.sqrt(x * x + z * z), movement.stepDistance ?? 1.4, {
        target: name,
        position3D,
      })
    })
}
