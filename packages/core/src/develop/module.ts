import { liveRevisions } from './revisions.ts'
import { loadedIn } from '../content/load-game-content.ts'
import { runOf } from '../simulation/run.ts'
import { mode } from '../lib/development.ts'
import { commandSource } from '../input-frame/input.ts'
import { commands, type PlaceSubject } from '../development-input/commands.ts'
import { directors } from '../development-input/directors.ts'
import { samples } from '../development-input/monitor.ts'
import { planOf } from '../engine/plan.ts'
import { rendererShared } from '../engine/keys.ts'
import type { Module, MonitorChannel, RendererKey } from '../engine/types.ts'
import { tickListener } from '../schedule/changes.ts'
import { hostOf, type SimulationHost, type Inputs } from '../world/host.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { timeline, type TimeTravel, type TravelOptions } from './travel.ts'

const openTimeline = Symbol('open timeline')
const current = Symbol('current timeline')
export function advanceRecorded(own: SimulationHost, inputs: Inputs) {
  const active = own.parts.get(current) as ReturnType<typeof timeline>
  active.advance(inputs)
}
export const attached = Symbol('rendered host')
/** Identifies the time travel service. */
export const timeTravel: RendererKey<TimeTravel> = /* @__PURE__ */ rendererShared<TimeTravel>('timeTravel', {
  create(renderer) {
    const { parts } = rendererHost(renderer)
    return new Proxy({} as TimeTravel, {
      get(_, key) {
        // The host can start a new run between draws.
        const own = parts.get(attached) as SimulationHost | undefined
        const open = own?.parts.get(openTimeline) as (() => ReturnType<typeof timeline>) | undefined
        if (!open) throw Error('Draw a game before inspecting its timeline.')
        return Reflect.get(open().travel, key)
      },
    })
  },
})

const page = Symbol('timeline page')
function download(parent: HTMLElement | undefined, play: unknown) {
  const link = parent?.ownerDocument?.createElement('a')
  if (!link) return
  link.download = 'branch.json'
  link.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(play))
  link.click()
}

const debugging = Symbol('development session')
export function debugSession(own: SimulationHost) {
  const session = own.parts.get(debugging) as ReturnType<typeof attach> | undefined
  if (!session) throw Error('Draw a game with developModule() before inspecting it.')
  return session
}
type Options = TravelOptions & { placeSubject?: PlaceSubject; monitors?: readonly MonitorChannel[] }
function attach(simulation: Parameters<typeof directors>[0], options: Options) {
  const director = directors(simulation)
  const monitors = [
    ...(options.monitors ?? []),
    ...planOf(simulation.plan).modules.flatMap((module) => (module.name === 'develop' ? [] : (module.monitors ?? []))),
  ]
  return {
    simulation,
    files: liveRevisions(runOf(simulation).contentSet),
    director,
    monitors,
    samples: samples(simulation, monitors),
    commands: commands(simulation, director, options.placeSubject),
  }
}

/**
 * Adds development monitors and inspection services to an engine.
 * @param options - Monitor definitions and development settings.
 */
export function developModule(options: Options = {}): Module {
  return {
    name: 'develop',
    monitors: options.monitors ?? [],
    build(engine) {
      engine.shared(timeTravel).systems({
        onStart: [
          (simulation, start) => {
            const own = hostOf(simulation.state)
            if (mode === 'production' || (import.meta as { env?: { PROD?: boolean } }).env?.PROD) return
            const prior = own.parts.get(debugging) as ReturnType<typeof attach> | undefined
            const session = attach(simulation, options)
            if (prior) session.director.mark(prior.director.marks)
            for (const listener of prior?.samples.listeners ?? []) session.samples.listeners.add(listener)
            own.parts.set(debugging, session)
            own.parts.set(commandSource, session.commands)
            const previous = own.parts.get(current) as ReturnType<typeof timeline> | undefined
            previous?.stop()
            // Other start systems can still spawn things. Capture tick zero only once they finish.
            function active() {
              let activeRun = own.parts.get(current) as ReturnType<typeof timeline> | undefined
              if (!activeRun) {
                activeRun = timeline(
                  simulation,
                  start,
                  { game: loadedIn(own)?.manifest.id ?? simulation.plan.id, build: '' },
                  {
                    beforeTick: (travel) => {
                      session.samples.beforeTick()
                      session.files.before(travel.tick)
                      const check = session.director.watch(travel)
                      return () => {
                        session.samples.flush(travel.tick)
                        check?.()
                      }
                    },
                    offer: (file) => download(own.parts.get(page) as HTMLElement | undefined, file),
                    ...options,
                  },
                  session.files,
                )
                own.parts.set(current, activeRun)
              }
              return activeRun
            }
            own.parts.delete(current)
            own.parts.set(tickListener, () => active().beforeStep())
            own.parts.set(openTimeline, active)
          },
        ],
        onPrepare: [
          (view, renderer) => {
            const own = hostOf(view.state)
            own.parts.set(page, renderer.parent)
            rendererHost(renderer).parts.set(attached, own)
          },
        ],
      })
    },
  }
}
