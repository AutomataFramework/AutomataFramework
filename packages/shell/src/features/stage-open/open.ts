import { createGraphics, pixelRatioCap } from '../graphics/graphics.ts'
import { type Context, type Stage, type OpenStage, provide } from '@automataframework/core'
import { fitStage } from '../fit/fit.ts'
import type { Api } from '../api/api.ts'
import type { Host } from '../host/host.ts'

type Setup = { own: Context; api: Api; setStage(stage: Stage): void }

export function stageHints(stage: Stage, { own, api }: Setup, tick: () => number): Host['hints'] {
  return {
    own,
    tick,
    suppressShake: () => !!stage.suppressShake?.(),
    view: () => api.view(),
    toPage: (place) => stage.toPage(place),
  }
}

export async function prepareStage(
  { own, api, setStage }: Setup,
  factory: OpenStage | undefined,
  options: Parameters<OpenStage>[0],
  page: boolean,
) {
  const open: OpenStage = factory ?? (await import('@automataframework/2d')).openStage2D
  const stage = await provide(own, () => open(options))
  const name = new URLSearchParams(globalThis.location?.search).get('look')
  if (name) stage.look?.(name)
  setStage(stage)
  const layout = fitStage(options.parent, stage, page, api)
  return { stage, ...layout }
}

export function stageGraphics(stage: Stage, api: Api, setting: () => number, playing: () => boolean) {
  const graphics = createGraphics({
    setting,
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches === true,
  })
  graphics.level.subscribe((level) => {
    stage.quality?.(level)
    stage.limitPixelRatio(pixelRatioCap(level))
  })
  // Only seconds of play count: loading and menus are no measure of the game’s speed.
  setInterval(() => {
    if (playing() && !document.hidden) graphics.second(stage.stats().fps)
  }, 1000)
  api.graphics = () => ({ level: graphics.level.get(), resolution: stage.resolution() })

  return graphics
}
