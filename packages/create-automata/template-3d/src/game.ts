import type { Renderer, Simulation, SimulationView } from '@automataframework/core'
import { camera as drawCamera, drawBox, drawContactPool, drawFigure, module3D } from '@automataframework/3d'
import { modernLook } from '@automataframework/3d/modern'
import { pose, shoulderShot, spawnFigure } from '@automataframework/3d/scene'
import { vintageLook } from '@automataframework/3d/vintage'
import { automataBase } from '@automataframework/base-figures'
import { Events, cosine, defineGame, motionLevel, observe, sine } from '@automataframework/core'
import { camera, cameraSettings, followPlayer, moveFigure } from './camera.ts'
import { styleButton } from './look.ts'
import { movePlayer, reachCoin, showCoin } from './rules.ts'
import { placeThings, placeThingsAgain, previous, yard } from './things.ts'

// Walk to the gold cube, three times. Use WASD or the left stick.

const figure = automataBase[0].id

function addFigure(simulation: Simulation) {
  spawnFigure(simulation.entities, figure)
}

function drawPlayer(simulation: SimulationView, renderer: Renderer) {
  const { position3D } = simulation.shared(yard).get().player
  drawContactPool(renderer, { position3D, radius: 0.58, strength: 0.67 })
  drawCamera(renderer, shoulderShot(simulation.shared(camera).get(), cameraSettings, motionLevel(renderer)))
  drawFigure(renderer, figure, simulation.query(pose)[0]!, { owner: 60001 })
}

function drawCoin(simulation: SimulationView, renderer: Renderer) {
  const { position3D } = simulation.shared(yard).get().coin
  drawContactPool(renderer, { position3D, radius: 1.05, strength: 0.9 })
  drawBox(renderer, {
    position3D: { ...position3D, y: 0.5 },
    rotation3D: { x: 0, y: sine(0.2), z: 0, w: cosine(0.2) },
    material: 'brass',
    color: '#c87219',
    owner: 60002,
  })
}

export const game = defineGame({
  modules: [module3D({ scene: 'room', looks: [vintageLook(), modernLook()] }), styleButton],
  shared: [yard, previous, camera],
  systems: {
    onStart: [placeThings, addFigure, moveFigure, followPlayer],
    onTick: [movePlayer, moveFigure, followPlayer, reachCoin, showCoin],
    onPrepare: [drawPlayer, drawCoin],
  },
  observers: [observe(Events.contentReloaded, placeThingsAgain)],
})
