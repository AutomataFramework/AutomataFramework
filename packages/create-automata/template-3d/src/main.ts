import type { Progress } from './things.ts'
import { context, set, type Simulation, motionLevel, provide, wasPressed } from '@automataframework/core'
import { openStage3D, readBuiltScene3D, readLightField3D, type Stage3D } from '@automataframework/3d'
import { modernLook3D } from '@automataframework/3d/modern'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'
import { game, goalContact } from './game.ts'

async function built(name: string) {
  const response = await fetch('built/room/' + name)
  if (!response.ok) throw Error('Run npm run prepare to build the room.')
  return new Uint8Array(await response.arrayBuffer())
}

let vintage: ReturnType<typeof vintageLook3D>
let stage: Stage3D
const look = () => (stage.look3D().lighting === 'physical' ? 'modern' : 'vintage')

startGame(
  {
    ...game,
    systems: {
      ...game.systems,
      onTick: [
        (simulation) => {
          if (wasPressed(simulation, 'switch-look')) stage.setLook3D(look() === 'modern' ? 'vintage' : 'modern')
        },
        ...(game.systems?.onTick ?? []),
      ],
      draw: [
        set<Progress, Simulation<Progress>>('look', [
          (state, _inputs, simulation) => {
            const lessMotion = !!motionLevel()
            if (lessMotion !== stage.look3D().lessMotion) stage.setLook3D({ lessMotion })
            vintage.update({
              contactPools: [
                { position3D: state.game.previous, radius: 0.58, strength: 0.67 },
                goalContact(simulation),
              ],
            })
          },
        ]),
        ...(game.systems?.draw ?? []),
      ],
    },
  },
  {
    async stage(options) {
      const own = context()
      const lightField = readLightField3D(await built('light.bin'))
      const scene = readBuiltScene3D(await built('shell.glb'), {
        light: lightField,
        anatomy: await built('anatomy.glb'),
      })
      vintage = vintageLook3D({ lightField })
      const modern = modernLook3D({ lightField })
      const open = openStage3D({ scene, looks: [vintage, modern] })
      stage = await provide(own, () => open(options))
      stage.hudValues = () => ({ look: look() })
      return stage
    },
  },
)
