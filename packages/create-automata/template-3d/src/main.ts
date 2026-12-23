import { wasPressed, type Module } from '@automataframework/core'
import { render3D, type Render3D } from '@automataframework/3d'
import { startGame } from '@automataframework/shell'
import { game } from './game.ts'

let stage: Render3D
const look = () => (stage.look().lighting === 'physical' ? 'modern' : 'vintage')
const controls: Module = {
  name: 'look controls',
  build(engine) {
    engine.systems({
      onTick: [
        (simulation) => {
          if (wasPressed(simulation, 'switch-look')) stage.setLook(look() === 'modern' ? 'vintage' : 'modern')
        },
      ],
    })
  },
  async openRenderer(renderer) {
    stage = renderer.shared(render3D)
    stage.hudValues = () => ({ look: look() })
  },
}
startGame({ ...game, modules: [...game.modules!, controls] })
