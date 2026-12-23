import { createGraphics, pixelRatioCap, qualityName } from '../page/graphics.ts'
import {
  type Context,
  type Stage,
  type OpenStage,
  type EnginePlan,
  drawFrame,
  openRenderer,
  provide,
} from '@automataframework/core'
import { fitStage } from '../display/fit.ts'
import type { Api } from '../api/api.ts'
import type { Host } from '../host/host.ts'

export const missingStage = 'Add module2D() or module3D().'

type Setup = { own: Context; api: Api; setStage(stage: Stage): void }

export function stageHints(stage: Stage, { own, api }: Setup, tick: () => number): Host['hints'] {
  return {
    own,
    tick,
    shakesItself: () => !!stage.shakesItself?.(),
    view: () => api.view(),
    toPage: (place) => stage.toPage(place),
  }
}

export async function prepareStage(
  { own, api, setStage }: Setup,
  options: Parameters<OpenStage>[0],
  page: boolean,
  plan?: EnginePlan,
) {
  // Inspection tools can redraw a paused game outside the shell's frame loop.
  const draw: Awaited<ReturnType<OpenStage>>['draw'] = (game, state, progress) =>
    provide(own, () => drawFrame(game, state, 0, progress))
  let stage: Awaited<ReturnType<OpenStage>> | undefined
  const renderer =
    plan &&
    (await provide(own, () =>
      openRenderer(plan, {
        ...options,
        setStage(opened, timeUpdate) {
          if (stage) throw Error('Choose only one stage module.')
          stage = Object.assign(opened, { timeUpdate, draw })
        },
      }),
    ))
  if (!stage) {
    renderer?.destroy()
    throw Error(missingStage)
  }
  const name = new URLSearchParams(globalThis.location?.search).get('look')
  if (name) stage.looks?.choose(name)
  setStage(stage)
  const layout = fitStage(options.parent, stage, page, api)
  return { stage, renderer, ...layout }
}

export function stageGraphics(stage: Stage, api: Api, setting: () => number, playing: () => boolean) {
  const graphics = createGraphics({
    setting,
    qualities: stage.looks?.qualities(),
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches === true,
  })
  graphics.level.subscribe((level) => {
    stage.looks?.setQuality(qualityName(level))
    stage.limitPixelRatio(pixelRatioCap(level))
  })
  // Only seconds of play count: loading and menus are no measure of the game’s speed.
  setInterval(() => {
    if (playing() && !document.hidden) graphics.second(stage.stats().fps)
  }, 1000)
  api.graphics = () => ({ level: graphics.level.get(), resolution: stage.resolution() })

  return graphics
}
