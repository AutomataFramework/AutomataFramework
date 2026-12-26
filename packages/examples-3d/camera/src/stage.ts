import {
  findSubject,
  type Simulation,
  type SimulationView,
  type Module,
  type OpenStage,
  type Manifest,
} from '@automataframework/core'
import { render, type Stage3D, type Targets } from '@automataframework/3d'

export function stagePlace3D(simulation: Simulation | SimulationView, name: string) {
  const place = findSubject(simulation, name)?.place
  if (!place || !('z' in place)) throw Error('Missing stage object ' + name)
  return place
}

type Options = Parameters<OpenStage>[0]
export type GalleryStage = Stage3D & Pick<Awaited<ReturnType<OpenStage>>, 'draw'>
export function extraAssets(assets: Manifest['assets']): Module {
  return {
    name: 'gallery assets',
    build() {},
    async openRenderer(renderer) {
      renderer.manifest!.assets.push(...assets)
    },
  }
}
export function galleryTools(
  tools: object,
  setup?: (stage: GalleryStage, options: Options) => void | Promise<void>,
): Module {
  return {
    name: 'gallery tools',
    needs: ['3d'],
    build() {},
    async openRenderer(renderer) {
      const stage = renderer.shared(render) as GalleryStage
      await setup?.(stage, {
        parent: renderer.parent,
        manifest: renderer.manifest!,
        read: renderer.read!,
        pixelArt: false,
      })
      // A shell layout change can replace the targets between frames. Read immediately after drawing.
      const pending = new Map<(frame: Promise<Targets>) => void, () => boolean>()
      const read = (when = () => true) => new Promise<Targets>((resolve) => pending.set(resolve, when))
      const draw = stage.draw
      stage.draw = (game, state) => {
        draw(game, state)
        let frame: Promise<Targets> | undefined
        for (const [resolve, when] of pending) {
          if (!when()) continue
          pending.delete(resolve)
          resolve((frame ??= stage.readTargets3D()))
        }
      }
      Object.assign(globalThis, {
        __automata3D: { stage, read, rendererName3D: stage.rendererName3D, ...tools },
      })
    },
  }
}

// On short phones the outer arc of six touch controls reaches the centre of the canvas.
export const shortLandscape = () => innerHeight <= 420 && innerWidth > innerHeight && navigator.maxTouchPoints > 0
