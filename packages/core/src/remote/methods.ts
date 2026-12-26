import { previews } from '../previews/methods.ts'
import { z } from 'zod'
import { attached, debugSession, timeTravel } from '../develop/module.ts'
import type { WorldSnapshot } from '../develop/travel.ts'
import { preset } from './preset.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { stopSimulation } from '../simulation/run.ts'
import { inspectionClient } from '../replay/inspection.ts'
import type { Renderer } from '../engine/types.ts'
import type { Command, SimulationHost } from '../world/host.ts'
import { viewMethods } from './view.ts'
import { edits } from './content.ts'

const schema = (value: z.ZodType) => z.toJSONSchema(value, { io: 'input', unrepresentable: 'any' })
export function activeSession(renderer: Renderer) {
  const own = rendererHost(renderer).parts.get(attached) as SimulationHost | undefined
  if (!own) throw Error('Draw a game before inspecting it.')
  return debugSession(own)
}
export function methods(renderer: Renderer, mayWrite: () => boolean) {
  const { plan } = renderer
  const time = renderer.shared(timeTravel)
  const session = () => activeSession(renderer)
  const { simulation } = session()
  const input = () => session().commands
  const director = () => session().director
  const client = inspectionClient(
    () => simulation.state,
    (inputs) => input().hold(inputs),
  )
  const content = edits(renderer, simulation, time)
  const command = (name: string) => (params: NonNullable<Command['params']>) => input().enqueue({ name, params })
  const preview = previews(renderer, simulation)
  const table = {
    ...preview.methods,
    'plan.order': () => ({ order: plan.order, monitors: session().monitors }),
    'plan.kinds': () => Array.from(plan.kinds.values(), ({ name, path, format }) => ({ name, path, format })),
    'plan.schema': (name: string) => {
      const kind = plan.kinds.get(name)
      if (!kind) throw Error('Unknown kind "' + name + '".')
      return schema(kind.schema)
    },
    'plan.actions': () =>
      Array.from(plan.actions.values(), ({ name, label, help, params }) => ({
        name,
        label,
        help,
        params: schema(params),
      })),
    'simulation.state': client.state,
    'simulation.query': (query?: { trait?: string }) => time.inspect.entities(query),
    'simulation.entity': (id: number) => time.inspect.entities().find((row) => row.entity === id),
    'simulation.rules': (since?: number) => time.inspect.rules(since),
    'simulation.hash': client.hash,
    'inspect.changes': (since?: number) => time.inspect.changes(since),
    'time.pause': () => time.pause(),
    'time.step': (ticks?: number) => time.step(ticks),
    'time.resume': () => time.resume(),
    'time.seek': (tick: number) => time.seek(tick),
    'time.snapshot': () => time.snapshot(),
    'time.restore': (snapshot: WorldSnapshot) => time.restore(snapshot),
    'time.preset': (value: unknown) => preset(renderer.parent, simulation, time, content, value, mayWrite),
    'time.stop': () => {
      content.cancel()
      stopSimulation(simulation)
      time.pause()
    },
    'time.play': () => time.play(),
    'input.command': (item: Command) => input().enqueue(item),
    'input.hold': client.feed,
    'develop.startSequence': command('develop.startSequence'),
    'develop.trigger': command('develop.trigger'),
    'develop.place': command('develop.place'),
    'director.state': () => director().state(),
    'sequence.state': () => director().running(),
    'sequence.breakpoints': (paths: string[][]) => director().mark(paths),
    'sequence.step': (lane?: string) => director().advance(time, lane),
    'sequence.continue': () => director().continue(time),
    ...viewMethods(renderer),
    ...content.methods,
  }
  return {
    simulation,
    table,
    close() {
      preview.close()
      if (session().simulation === simulation) {
        input().hold(null)
        director().mark([])
      }
      content.cancel()
    },
  }
}
