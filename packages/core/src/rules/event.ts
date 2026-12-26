import type { Simulation, SimulationView } from '../engine/types.ts'
import type { RuleMemory } from './memory.ts'
export type ParametersByName = Record<string, unknown>
export type RuleOptions<Subject = undefined> = {
  player?: number
  tick: number
  subject?: Subject
  params?: ParametersByName
  view?: Simulation | SimulationView
  mode?: 'best' | 'all'
}
export type RuleEvent<Subject = undefined> = RuleOptions<Subject> & { trigger: string; memory: RuleMemory }
