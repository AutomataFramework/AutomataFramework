import { createGraphics, pixelRatioCap, qualityName } from '../page/graphics.ts'
import {
  type SimulationHost,
  type Stage,
  type OpenStage,
  type EnginePlan,
  drawFrame,
  openRenderer,
} from '@automataframework/core'
import { fitStage } from '../display/fit.ts'
import type { Api } from '../api/api.ts'
import type { Host } from '../host/host.ts'

export const missingStage = 'Add module2D() or module3D().'

type Setup = { own: SimulationHost; api: Api; setStage(stage: Stage): void }

export function stageHints(stage: Stage, { own, api }: Setup, tick: () => number): Host['hints'] {
  return {
    own,
    tick,
    shakesItself: () => !!stage.shakesItself?.(),
    view: () => api.view(),
    toPage: (place) => stage.toPage(place),
  }
}

// Inspection tools can redraw a paused game outside the shell's frame loop.
const draw: Awaited<ReturnType<OpenStage>>['draw'] = (game, state, progress) => drawFrame(game, state, 0, progress)

async function openStage(own: SimulationHost, options: Parameters<OpenStage>[0], plan: EnginePlan) {
  let stage: Awaited<ReturnType<OpenStage>> | undefined
  const renderer = await openRenderer(plan, {
    host: own,
    now: () => performance.now(),
    ...options,
    setStage(opened, timeUpdate) {
      if (stage) throw Error('Choose only one stage module.')
      stage = Object.assign(opened, { timeUpdate, draw })
    },
  })
  if (!stage) {
    renderer.destroy()
    throw Error(missingStage)
  }
  return { stage, renderer }
}

export async function prepareStage(
  { own, api, setStage }: Setup,
  options: Parameters<OpenStage>[0],
  page: boolean,
  plan: EnginePlan,
) {
  let current = await openStage(own, options, plan)
  const name = new URLSearchParams(globalThis.location?.search).get('look')
  if (name) current.stage.looks?.choose(name)
  // The shell keeps this view across device loss. Each renderer owns a different canvas.
  const stage = new Proxy({} as typeof current.stage, {
    get: (_, key) => Reflect.get(current.stage, key),
  })
  setStage(stage)
  const layout = fitStage(options.parent, stage, page, api)
  function recover(loop: { pause(): void; resume(): void }, restored: () => void, paused: () => boolean) {
    async function lost() {
      loop.pause()
      const previous = current
      const look = stage.looks?.current()
      current = await openStage(own, options, plan)
      previous.renderer.destroy()
      if (look) stage.looks?.choose(look)
      listen()
      restored()
      layout.refit()
      if (!paused()) loop.resume()
    }
    function listen() {
      stage.canvas.addEventListener('automata-device-lost', lost, { once: true })
    }
    listen()
  }
  return { stage, renderer: () => current.renderer, recover, ...layout }
}

export function stageGraphics(stage: Stage, api: Api, setting: () => number, playing: () => boolean) {
  const graphics = createGraphics({
    setting,
    qualities: stage.looks?.qualities(),
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches === true,
  })
  function apply(level = graphics.level.get()) {
    stage.looks?.setQuality(qualityName(level))
    stage.limitPixelRatio(pixelRatioCap(level))
  }
  graphics.level.subscribe(apply)
  // Only seconds of play count: loading and menus are no measure of the game’s speed.
  setInterval(() => {
    if (playing()) graphics.second(stage.stats().fps)
  }, 1000)
  api.graphics = () => ({ level: graphics.level.get(), resolution: stage.resolution() })

  return { ...graphics, apply }
}
