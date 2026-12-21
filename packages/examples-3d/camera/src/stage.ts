import type { OpenStage } from '@automataframework/core'
import { figureKinds3D } from '@automataframework/3d/scene'
import type { Stage3D } from '@automataframework/3d'
import { sectorsKinds3D } from '../../../build-3d/src/features/plan-schema/schema.ts'

export function studioShell(open: (options: Parameters<OpenStage>[0]) => Promise<Stage3D>, tools: object) {
  return {
    extensions: [{ name: 'studio', kinds: { ...figureKinds3D, ...sectorsKinds3D } }],
    stage: async (options: Parameters<OpenStage>[0]) => {
      const stage = await open(options)
      Object.assign(globalThis, {
        __automata3D: { ...tools, read: stage.readTargets3D, rendererName3D: stage.rendererName3D },
      })
      return stage
    },
  }
}

// On short phones the outer arc of six touch controls reaches the centre of the canvas.
export const shortLandscape = () => innerHeight <= 420 && innerWidth > innerHeight && navigator.maxTouchPoints > 0
