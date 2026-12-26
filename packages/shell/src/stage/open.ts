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
import type { SafeBox } from '../page/safe-box.ts'
import type { ReadableAtom } from 'nanostores'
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

// Menus, saves and inspection can still read the last frame while the device is unavailable.
function pausedStage(stage: Stage): Awaited<ReturnType<OpenStage>> {
  const view = stage.view()
  const area = stage.visibleArea()
  const resolution = stage.resolution()
  const name = stage.rendererName()
  const background = stage.background()
  const stats = stage.stats()
  return {
    canvas: stage.canvas,
    view: () => view,
    visibleArea: () => area,
    resolution: () => resolution,
    rendererName: () => name,
    background: () => background,
    stats: () => stats,
    pointAt: () => [0, 0],
    toPage: () => ({ x: 0, y: 0, visible: false }),
    draw() {},
    timeUpdate() {},
    fit() {},
    setUncoveredArea() {},
    limitPixelRatio() {},
  }
}

export async function prepareStage(
  { own, api, setStage }: Setup,
  options: Parameters<OpenStage>[0],
  safeBox: ReadableAtom<SafeBox>,
  plan: EnginePlan,
) {
  let current = await openStage(own, options, plan)
  const anchor = document.createComment('stage')
  current.stage.canvas.after(anchor)
  const name = new URLSearchParams(globalThis.location?.search).get('look')
  if (name) current.stage.looks?.choose(name)
  // The shell keeps this view across device loss. Each renderer owns a different canvas.
  const stage = new Proxy({} as typeof current.stage, {
    get: (_, key) => Reflect.get(current.stage, key),
  })
  setStage(stage)
  let recovering = false
  let retry: (() => void) | undefined
  const unavailable = () => recovering || !!retry
  const layout = fitStage(options.parent, stage, safeBox, api, unavailable)
  function recover(
    loop: { pause(): void; resume(): void },
    restored: () => void,
    canResume: () => boolean,
    failed: (error: unknown) => void,
  ) {
    async function replace(look: string | undefined) {
      loop.pause()
      recovering = true
      retry = undefined
      try {
        current.renderer.destroy()
        current = await openStage(own, options, plan)
      } catch (error) {
        retry = () => void replace(look)
        failed(error)
        return
      } finally {
        recovering = false
      }
      anchor.before(current.stage.canvas)
      if (look) stage.looks?.choose(look)
      listen()
      restored()
      layout.refit()
      if (canResume()) loop.resume()
    }
    function lost() {
      const look = stage.looks?.current()
      current.stage = pausedStage(stage)
      void replace(look)
    }
    function listen() {
      stage.canvas.addEventListener('automata-device-lost', lost, { once: true })
    }
    listen()
    return () => retry?.()
  }
  return { stage, renderer: () => current.renderer, recover, recovering: unavailable, ...layout }
}

export function stageGraphics(
  stage: Stage,
  api: Api,
  setting: () => number,
  playing: () => boolean,
  recovering = () => false,
) {
  const graphics = createGraphics({
    setting,
    qualities: stage.looks?.qualities(),
    coarse: globalThis.matchMedia?.('(pointer: coarse)').matches === true,
  })
  function apply(level = graphics.level.get()) {
    if (recovering()) return
    stage.looks?.setQuality(qualityName(level))
    stage.limitPixelRatio(pixelRatioCap(level))
  }
  graphics.level.subscribe(apply)
  // Only seconds of play count: loading and menus are no measure of the game’s speed.
  setInterval(() => {
    if (!recovering() && playing()) graphics.second(stage.stats().fps)
  }, 1000)
  api.graphics = () => ({ level: graphics.level.get(), resolution: stage.resolution() })

  return { ...graphics, apply }
}
