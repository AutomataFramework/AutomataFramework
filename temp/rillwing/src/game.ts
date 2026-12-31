import { type GameDefinition, type Renderer, defineGame, motionLevel, secondsFromTicks } from '@automataframework/core'
import { type BuiltScene, camera, module3D, render } from '@automataframework/3d'
import { type Film, type Water, modernLook } from '@automataframework/3d/modern'
import { drawAir } from './draw/air.ts'
import { drawBird } from './draw/bird.ts'
import { setStage } from './draw/stage.ts'
import { chase, lens } from './rules/chase.ts'
import { type Flight, type PlayView, fly, newFlight } from './rules/flight.ts'
import { sing } from './rules/voices.ts'

/** The still world, which only a screen needs. */
export type World = { scene: BuiltScene; water: Water }

/** Fly a roller down a canyon, gather down for its nest, and reach the nest with feathers to spare. */
export function rillwing(world?: World, from?: number): GameDefinition<Flight> {
  const film: Film = {}
  function show(simulation: PlayView, renderer: Renderer) {
    film.time = secondsFromTicks(simulation.state.tick)
    const { canvas } = renderer.shared(render)
    camera(renderer, lens(simulation.game, canvas.width / canvas.height, motionLevel(renderer) > 0))
  }
  return defineGame<[], Flight>({
    traits: [],
    kinds: [],
    versions: [],
    modules: [module3D({ looks: [modernLook({ ...world, film })] })],
    start: () => newFlight(from),
    systems: {
      onTick: [fly, chase, sing],
      onPrepare: [setStage, show, drawBird, drawAir],
    },
  })
}
