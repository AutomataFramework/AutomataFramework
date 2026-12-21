import type { OpenStage } from '@automataframework/core'
import { figureKinds3D } from '@automataframework/3d/scene'
import type { Stage3D, Targets3D } from '@automataframework/3d'
import { sectorsKinds3D } from '../../../build-3d/src/features/plan-schema/schema.ts'

export function studioShell(open: (options: Parameters<OpenStage>[0]) => Promise<Stage3D>, tools: object) {
  return {
    extensions: [{ name: 'studio', kinds: { ...figureKinds3D, ...sectorsKinds3D } }],
    stage: async (options: Parameters<OpenStage>[0]) => {
      const stage = await open(options)
      // A shell layout change can replace the targets between frames. Read immediately after drawing.
      const pending: Array<(frame: Promise<Targets3D>) => void> = []
      const read = () => new Promise<Targets3D>((resolve) => pending.push(resolve))
      const draw = stage.draw
      stage.draw = (game, state) => {
        draw(game, state)
        if (pending.length) {
          const frame = stage.readTargets3D()
          for (const resolve of pending.splice(0)) resolve(frame)
        }
      }
      Object.assign(globalThis, {
        __automata3D: { ...tools, read, rendererName3D: stage.rendererName3D },
      })
      return stage
    },
  }
}

// On short phones the outer arc of six touch controls reaches the centre of the canvas.
export const shortLandscape = () => innerHeight <= 420 && innerWidth > innerHeight && navigator.maxTouchPoints > 0
