import { module2D } from '@automataframework/2d'
import { createFeel, defineGame, group } from '@automataframework/core'
import { type PhysicsEngine2D, loadPhysics2D, physicsModule2D } from '@automataframework/physics/2d'
import { type Colours, drawing } from './draw.ts'
import { bringFish, meltIce } from './ice.ts'
import { newFloe, referee, setOut, waitForEveryone } from './match.ts'
import { followBodies, movePenguins, shovePenguins } from './penguins.ts'
import { type Floe, penguin } from './state.ts'

// Two penguins, one melting floe. Slide into the other one before the ice runs out.
export const slipfloe = (engine: PhysicsEngine2D, colours: Colours = () => []) =>
  defineGame<[], Floe>({
    modules: [module2D(), physicsModule2D(engine, () => ({ gravity2D: { x: 0, y: 0 } })), createFeel()],
    traits: [penguin],
    start: newFloe,
    systems: {
      onStart: [setOut],
      onTick: [
        waitForEveryone,
        referee,
        meltIce,
        bringFish,
        movePenguins,
        shovePenguins,
        group('afterPhysics', [followBodies], { phase: 'late' }),
      ],
      onPrepare: drawing(colours),
    },
  })

/** With no page, for the tests and for `automata replay`. */
export const game = slipfloe(await loadPhysics2D())
