import { type GameDefinition, type Renderer, defineGame, motionLevel, secondsFromTicks } from '@automataframework/core'
import { camera, module3D, render } from '@automataframework/3d'
import { type Film, modernLook } from '@automataframework/3d/modern'
import { drawAir } from './draw/air.ts'
import { drawHero } from './draw/hero.ts'
import { setStage } from './draw/stage.ts'
import { drawThings } from './draw/things.ts'
import { chase, lens } from './rules/chase.ts'
import { meet } from './rules/meet.ts'
import { move } from './rules/run.ts'
import { type Course, type PlayView, newCourse } from './rules/state.ts'
import { sing } from './rules/voices.ts'
import type { World } from './world/index.ts'

/** Run, roll and leap along the ridge, and carry the ember to the great kiln. */
export function tumblekiln(world?: World, lamp = 0): GameDefinition<Course> {
  const film: Film = {}
  function show(simulation: PlayView, renderer: Renderer) {
    film.time = secondsFromTicks(simulation.state.tick)
    const { canvas } = renderer.shared(render)
    camera(renderer, lens(simulation.game, canvas.width / canvas.height, motionLevel(renderer) > 0))
  }
  return defineGame<[], Course>({
    traits: [],
    kinds: [],
    versions: [],
    modules: [module3D({ looks: [modernLook({ ...world, film })] })],
    start: () => newCourse(lamp),
    systems: {
      onTick: [move, meet, chase, sing],
      onPrepare: [setStage, show, drawHero, drawThings, drawAir],
    },
  })
}
