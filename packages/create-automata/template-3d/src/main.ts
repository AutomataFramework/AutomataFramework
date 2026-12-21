import { motionLevel, wasPressed } from '@automataframework/core'
import { openStage3D, readBuiltScene3D, readLightField3D, type Stage3D } from '@automataframework/3d'
import { figureKinds3D } from '@automataframework/3d/scene'
import { sectorsKinds3D } from '@automataframework/build-3d/plan'
import { modernLook3D } from '@automataframework/modern-3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { startGame } from '@automataframework/shell'
import { game } from './game.ts'

async function built(name: string) {
  const response = await fetch('built/room/' + name)
  if (!response.ok) throw Error('Run npm run prepare to build the room.')
  return new Uint8Array(await response.arrayBuffer())
}

const lightField = readLightField3D(await built('light.bin'))
const scene = readBuiltScene3D(await built('shell.glb'), { light: lightField, anatomy: await built('anatomy.glb') })
const vintage = vintageLook3D({ lightField })
const modern = modernLook3D({ lightField, mood: 'day', lessMotion: () => !!motionLevel() })
const open = openStage3D({ scene, looks: [vintage, modern] })
let stage: Stage3D
let look: string

startGame(
  {
    ...game,
    update(state, input) {
      if (wasPressed('switch-look')) {
        look = look === 'modern' ? 'vintage' : 'modern'
        stage.look(look)
      }
      vintage.update({ lessMotion: !!motionLevel() })
      return game.update(state, input)
    },
  },
  {
    kinds: { ...figureKinds3D, ...sectorsKinds3D },
    async stage(options) {
      stage = await open(options)
      look = new URLSearchParams(location.search).get('look') || options.manifest.look3D || 'vintage'
      stage.hud = () => ({ look })
      return stage
    },
  },
)
