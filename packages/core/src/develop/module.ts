import { rendererShared } from '../engine/keys.ts'
import type { Module, RendererKey } from '../engine/types.ts'
import { tickListener } from '../schedule/changes.ts'
import { hostOf } from '../world/host.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { timeline, type TimeTravel, type TravelOptions } from './travel.ts'

const openTimeline = Symbol('open timeline')
const current = Symbol('current timeline')
const attached = Symbol('renderer timeline')
export const timeTravel: RendererKey<TimeTravel> = /* @__PURE__ */ rendererShared<TimeTravel>('timeTravel', {
  create(renderer) {
    const { parts } = rendererHost(renderer)
    return new Proxy({} as TimeTravel, {
      get(_, key) {
        const travel = parts.get(attached) as TimeTravel | undefined
        if (!travel) throw Error('Draw a game before inspecting its timeline.')
        return Reflect.get(travel, key)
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

export function developModule(options: TravelOptions = {}): Module {
  return {
    name: 'develop',
    build(engine) {
      engine.shared(timeTravel).systems({
        onStart: [
          (simulation, start) => {
            const own = hostOf(simulation.state)
            const previous = own.parts.get(current) as ReturnType<typeof timeline> | undefined
            previous?.stop()
            // Other start systems can still spawn things. Capture tick zero only once they finish.
            function active() {
              let activeRun = own.parts.get(current) as ReturnType<typeof timeline> | undefined
              if (!activeRun) {
                activeRun = timeline(
                  simulation,
                  start,
                  { game: simulation.plan.id, build: '' },
                  { offer: (file) => download(own.parts.get(page) as HTMLElement | undefined, file), ...options },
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
            const open = own.parts.get(openTimeline) as () => ReturnType<typeof timeline>
            rendererHost(renderer).parts.set(attached, open().travel)
          },
        ],
      })
    },
  }
}
