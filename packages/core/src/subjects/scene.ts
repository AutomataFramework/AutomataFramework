import type { Simulation, SimulationView, SubjectFinder, Json } from '../engine/types.ts'
/** Provides access to objects belonging to a scene. */
export type SceneObjects = SubjectFinder & {
  lamp(simulation: Simulation, id: string): unknown
  change(simulation: Simulation, id: string, fields: { visible?: boolean; components?: Record<string, Json> }): void
}
export function scene(simulation: Simulation, name: string) {
  const found = simulation.plan.subjects.find(
    (entry): entry is SceneObjects => 'change' in entry && !!entry.find(simulation as unknown as SimulationView, name),
  )
  if (!found) throw Error('No scene object named "' + name + '".')
  return found
}
