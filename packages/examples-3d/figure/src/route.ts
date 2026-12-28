import { cosine, gameTick, secondsFromTicks, sine, type Simulation } from '@automataframework/core'
import {
  placeFigure,
  playAnimation3D,
  playClip3D,
  pose,
  rig,
  setAnimation3D,
  stepFigures,
} from '@automataframework/3d/scene'

export const duo = { sides: [-0.55, 0.55], height: 0.88, distance: 2.65, slope: 0.1 } as const

export function selectedTake(query: URLSearchParams) {
  const takes = ['route', 'idle', 'walk', 'run', 'walk-back', 'run-back', 'sidestep-walk', 'sidestep-run']
  return takes.find((name) => name === query.get('motion'))
}

// Integrate the same speed curve the blend samples. One cycle takes eight seconds.
export function route(tick: number) {
  const seconds = secondsFromTicks(tick)
  const rate = Math.PI / 4
  return { speed: 1.35 - 0.35 * cosine(rate * seconds), z: 1.35 * seconds - (0.35 * sine(rate * seconds)) / rate }
}

export function movePair(simulation: Simulation, figures: readonly string[], take: string, start = false) {
  const { speed, z } = route(gameTick(simulation) + (start ? 0 : 1))
  for (const actor of simulation.query(pose, rig)) {
    if (!figures.includes(actor.get(rig)!.figure)) continue
    if (take === 'route') {
      if (start) playAnimation3D(simulation, actor, 'locomotion')
      setAnimation3D(simulation, actor, 'speed', speed)
      placeFigure(actor, { position3D: { x: actor.get(pose)!.root[12]!, y: 0, z } })
    } else if (start) playClip3D(simulation.entities, actor, take)
  }
  stepFigures(simulation.entities)
}
