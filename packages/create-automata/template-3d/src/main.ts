import { context, motionLevel, provide, wasPressed } from '@automataframework/core'
import { openStage3D, readBuiltScene3D, readLightField3D, type Stage3D } from '@automataframework/3d'
import { figureKinds3D } from '@automataframework/3d/scene'
import { sectorsKinds3D } from '@automataframework/build-3d/plan'
import { modernLook3D } from '@automataframework/modern-3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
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
    update(state, input) {
      if (wasPressed('switch-look')) stage.setLook3D(look() === 'modern' ? 'vintage' : 'modern')
      return game.update(state, input)
    },
    draw(state) {
      const lessMotion = !!motionLevel()
      if (lessMotion !== stage.look3D().lessMotion) stage.setLook3D({ lessMotion })
      vintage.update({
        contactPools: [{ position3D: state.game.previous, radius: 0.58, strength: 0.67 }, goalContact(state)],
      })
      game.draw?.(state)
    },
  },
  {
    kinds: { ...figureKinds3D, ...sectorsKinds3D },
    async stage(options) {
      // Keep the shell's figure registry across the asynchronous room loads.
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
      stage.hud = () => ({ look: look() })
      return stage
    },
  },
)
