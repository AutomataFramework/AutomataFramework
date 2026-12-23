import type { watchTurn } from '../turns/turn.ts'
import type { Events } from '../events/bus.ts'
import type { PageFile, Screen } from '../formats/screen-schemas.ts'
import { drawsWithoutGraphicsCard } from '../page/gpu.ts'
import type { watchSideways } from '../page/sideways.ts'
import type { Parts } from '../parts/parts.ts'
import type { createSettings } from '../settings/settings.ts'
import { askFlashing, askLanguage, runSteps, tellSlowDevice, waitSideways, type Step } from '../startup/startup.ts'

export async function firstSteps({
  safe,
  sideways,
  turn,
  languages,
  settings,
  show,
  events,
  page,
  parts,
  tip,
}: {
  safe: Step
  turn: ReturnType<typeof watchTurn>
  sideways: ReturnType<typeof watchSideways>
  languages: string[]
  settings: ReturnType<typeof createSettings>
  show(screen: Screen): void
  events: Events
  page: Partial<PageFile>
  parts: Parts
  tip: Step
}) {
  await runSteps([safe])
  turn.start()
  sideways.release()
  await runSteps([
    waitSideways(turn.asking),
    waitSideways(sideways.asking),
    askLanguage({
      languages,
      settings,
      show,
      picked: () =>
        new Promise((done) => {
          const heard = (event: string): void => {
            if (event !== 'language-picked') return
            events.off('send', heard)
            done()
          }
          events.on('send', heard)
        }),
    }),
    askFlashing({ on: page.flashingWarning !== false, settings, ask: (dialog) => parts.ask(dialog) }),
    tellSlowDevice({ on: page.gpuWarning !== false, settings, ask: parts.ask, slow: drawsWithoutGraphicsCard }),
    tip,
  ])
}
