import { cameraRig2D, module2D, useCamera2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'
import { createFeel, defineGame, group } from '@automataframework/core'
import { difficulty } from '@automataframework/extensions/difficulty'
import { goals } from '@automataframework/extensions/goals'
import { journal } from '@automataframework/extensions/journal'
import { canAutosave, door, levels, savePoint } from '@automataframework/extensions/levels'
import { keepDeaths, life } from '@automataframework/extensions/life'
import { stats } from '@automataframework/extensions/stats'
import { tips } from '@automataframework/extensions/tips'
import { type PhysicsEngine2D, physicsModule2D } from '@automataframework/physics/2d'
import { moveCrabs, moveJellies, touchCreatures } from './creatures.ts'
import { drawing } from './draw/draw.ts'
import { followBody, gravity, moveKeepers } from './keeper.ts'
import { command } from './rules.ts'
import {
  type Play,
  type Voyage,
  crab,
  eye,
  gate,
  jelly,
  keeper,
  lastBell,
  newVoyage,
  page,
  pearl,
  placed,
  raft,
  tip,
  urchin,
} from './things.ts'
import { moveGates, moveRafts, moveSea } from './tide.ts'
import { chase, moveEye, startVoyage, touchPlaces, travel } from './voyage.ts'

/** The extensions add their file kinds, lose no checks, and share `life`, `levels` and `rules` in the save. */
export const extensions = [life, levels, goals, journal, tips, difficulty, stats]

const aim = (simulation: Play) => void cameraRig2D(simulation, 'camera')
function followEye(simulation: Play) {
  const [target] = simulation.query(eye)
  if (target !== undefined) useCamera2D(simulation, { target })
  aim(simulation)
}

// Ring the bell to raise or lower the whole sea, and let the tide carry you to the next lamp.
export const tidebell = (engine: PhysicsEngine2D) =>
  defineGame<[], Voyage>({
    modules: [
      module2D({ scene: 'coast', shading: 'lit', pixelArt: true }),
      lightModule2D(),
      physicsModule2D(engine, () => ({ gravity2D: { x: 0, y: gravity } })),
      createFeel(),
    ],
    traits: [keeper, placed, crab, jelly, raft, gate, urchin, pearl, page, tip, lastBell, eye, door, savePoint],
    start: newVoyage,
    command,
    canAutosave: (simulation) => canAutosave(simulation.state),
    retry: (checkpoint, lost) => keepDeaths(checkpoint.life, lost.life as Voyage['life']),
    systems: {
      onStart: [startVoyage, followEye],
      onTick: [
        moveSea,
        moveRafts,
        moveGates,
        moveKeepers,
        moveCrabs,
        moveJellies,
        touchCreatures,
        touchPlaces,
        chase,
        travel,
        group('afterPhysics', [followBody, moveEye, aim], { phase: 'late' }),
      ],
      onPrepare: drawing,
    },
  })
