import type { Renderer, Simulation, SimulationView } from '@automataframework/core'
import { camera3D, drawBox3D, drawContactPool3D, drawFigure3D, module3D, render3D } from '@automataframework/3d'
import { modernLook3D } from '@automataframework/3d/modern'
import { pose3D, shoulderShot3D, spawnFigure3D } from '@automataframework/3d/scene'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { automataBase3D } from '@automataframework/base-3d'
import { Events, cosine, defineGame, motionLevel, observe, sine } from '@automataframework/core'
import { camera, cameraSettings, followPlayer, moveFigure } from './camera.ts'
import { styleButton } from './look.ts'
import { movePlayer, reachCoin, showCoin } from './rules.ts'
import { placeThings, placeThingsAgain, previous, yard } from './things.ts'

// Walk to the gold cube, three times. Use WASD or the left stick.

const figure = automataBase3D[0].id

function addFigure(simulation: Simulation) {
  spawnFigure3D(simulation.entities, figure)
}

function useLessMotion(_simulation: SimulationView, renderer: Renderer) {
  const stage = renderer.shared(render3D)
  const lessMotion = motionLevel(renderer) > 0
  if (stage.look().lessMotion !== lessMotion) stage.setLook({ lessMotion })
}

function drawPlayer(simulation: SimulationView, renderer: Renderer) {
  const { position3D } = simulation.shared(yard).player
  drawContactPool3D(renderer, { position3D, radius: 0.58, strength: 0.67 })
  camera3D(renderer, shoulderShot3D(simulation.shared(camera), cameraSettings, motionLevel(renderer)))
  drawFigure3D(renderer, figure, simulation.query(pose3D)[0]!, { owner: 60001 })
}

function drawCoin(simulation: SimulationView, renderer: Renderer) {
  const { position3D } = simulation.shared(yard).coin
  drawContactPool3D(renderer, { position3D, radius: 1.05, strength: 0.9 })
  drawBox3D(renderer, {
    position3D: { ...position3D, y: 0.5 },
    rotation3D: { x: 0, y: sine(0.2), z: 0, w: cosine(0.2) },
    material: 'brass',
    color: '#c87219',
    owner: 60002,
  })
}

export const game = defineGame({
  modules: [module3D({ scene: 'room', looks: [vintageLook3D(), modernLook3D()] }), styleButton],
  shared: [yard, previous, camera],
  systems: {
    onStart: [placeThings, addFigure, moveFigure, followPlayer],
    onTick: [movePlayer, moveFigure, followPlayer, reachCoin, showCoin],
    onPrepare: [useLessMotion, drawPlayer, drawCoin],
  },
  observers: [observe(Events.contentReloaded, placeThingsAgain)],
})
