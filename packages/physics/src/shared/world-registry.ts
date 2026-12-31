import { gameTick, secondsFromTicks, type Simulation, type SimulationHost } from '@automataframework/core'
import {
  physicsHost,
  restoreSnapshot,
  saveSnapshot,
  type EngineWorld,
  type Handles,
  type PhysicsSource,
  type WorldSnapshot,
} from './snapshot.ts'
import { roster } from './characters.ts'

type World = EngineWorld & { timestep: number; step(): void }

export function worldRegistry<
  Engine,
  Backend extends World,
  Raw extends { free(): void },
  Character,
  Options extends unknown[],
  Extra extends object,
>(
  name: string,
  adapter: {
    missing: string
    create: (...options: Options) => { world: Backend; layers: string[] } & Extra
    count: (engine: Engine, change: 1 | -1) => void
    deserialize: (world: Backend, data: Uint8Array) => Raw | undefined
    fromRaw: (raw: Raw) => Backend
    roster: () => ReturnType<typeof roster<Character>>
  },
) {
  const key = Symbol(name)
  function make(simulation: Simulation, engine: Engine, options: Options, owner: SimulationHost) {
    const created = adapter.create(...options)
    created.world.timestep = secondsFromTicks(1)
    return {
      ...created,
      engine,
      owner,
      ...adapter.roster(),
      content: simulation.content,
      now: () => gameTick(simulation),
      bodies: new Map<string, number>(),
      colliders: new Map<string, number>(),
      grounds: new Map<string, string>(),
    }
  }
  type Live = ReturnType<typeof make> & Handles & { onStop?: () => void }
  function slot(source: PhysicsSource) {
    return physicsHost(source) as SimulationHost & { [key]?: Live }
  }
  function live(source: PhysicsSource) {
    const current = slot(source)[key]
    if (!current) throw new Error(adapter.missing)
    return current
  }
  function stop(source: PhysicsSource) {
    const owner = slot(source)
    const current = owner[key]
    if (!current) return
    current.onStop?.()
    current.world.free()
    adapter.count(current.engine, -1)
    delete owner[key]
  }
  function start(
    source: Simulation | { simulation: Simulation; owner: SimulationHost },
    engine: Engine,
    ...options: Options
  ): SimulationHost {
    const simulation = 'simulation' in source ? source.simulation : source
    const owner = slot('owner' in source ? source.owner : simulation)
    const current = make(simulation, engine, options, owner)
    stop(owner)
    owner[key] = current
    adapter.count(engine, 1)
    return owner
  }
  function step(source: PhysicsSource) {
    const current = live(source)
    current.world.step()
    delete current.saved
    return current
  }
  function save(source: PhysicsSource) {
    return saveSnapshot(live(source))
  }
  function restore(source: PhysicsSource, saved: WorldSnapshot) {
    const current = live(source)
    restoreSnapshot(current, saved, (data) => adapter.deserialize(current.world, data), adapter.fromRaw)
    return current
  }
  return { live, start, stop, step, save, restore }
}
