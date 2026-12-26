import { z } from 'zod'
import type { Simulation, Renderer } from '../engine/types.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { stopAll } from '../lib/stop-all.ts'
import {
  previewPage,
  type PoseRequest,
  type ScreenSelection,
  type SoundPreviewRequest,
} from '../preview-ports/types.ts'
import type { Place } from '../view/stage.ts'
import { feelRow } from './feel.ts'
import { pose } from './pose.ts'

const level = z.int().min(0).max(2)
const settings = z
  .strictObject({
    motion: level,
    hitFlash: z.boolean(),
    shakeStrength: z.int().min(0).max(200),
    buzz: z.boolean(),
    rumbleStrength: z.int().min(0).max(100),
    textSize: level,
    contrast: level,
    palette: z.int().min(0).max(3),
  })
  .partial()
export function previews(renderer: Renderer, simulation: Simulation) {
  const page = previewPage(rendererHost(renderer))
  const controller = new AbortController()
  let access: (() => void) | undefined
  let feel: (() => void) | undefined
  let animation: (() => void) | undefined
  let audio: ReturnType<NonNullable<typeof page.audio>['open']> | undefined
  function player() {
    if (!page.audio) throw Error('Open the audio player first.')
    return (audio ??= page.audio.open(simulation))
  }
  return {
    methods: {
      'sound.preview': (request: SoundPreviewRequest | null) => player().play(request),
      'sound.heard': () => page.audio?.heard() ?? [],
      'sound.moveEar': (place: Place | null) => player().moveEar(place),
      'feel.preview': (request: Parameters<typeof feelRow>[2]) => {
        feel?.()
        feel = feelRow(renderer, simulation, request)
      },
      'animation.preview': (request: PoseRequest | null) => {
        animation?.()
        animation = request ? pose(renderer, simulation, request) : undefined
      },
      'access.preview': (request: unknown) => {
        if (!page.access) throw Error('Open the game shell first.')
        const value = request === null ? null : settings.parse(request)
        access?.()
        access = value ? page.access(value as Parameters<typeof page.access>[0]) : undefined
      },
      'screens.check': (selection: ScreenSelection = {}) => {
        if (!page.check) throw Error('Open the game shell first.')
        return page.check(selection, controller.signal)
      },
    },
    close() {
      stopAll([() => controller.abort(), () => audio?.close(), () => feel?.(), () => animation?.(), () => access?.()])
    },
  }
}
