import { createEngine } from '@automataframework/core'
import type { BoneRows, FigureCloth } from '@automataframework/3d'
import { fixtureRenderer } from '../../3d/tests/lib/renderer.ts'
import { bindCloth } from '../../3d/src/figure-draw/cloth/binding.ts'
import { setSecondaryMotion, stepSecondary } from '../../3d/src/figure-draw/deform/secondary.ts'
import { beginDeformation, deformFigure, frameFor } from '../../3d/src/figure-draw/deform/deformers.ts'
import { provider } from '../src/provider.ts'

export function outfitMotion(binding: Pick<FigureCloth, 'rig' | 'order' | 'particles'>) {
  const engine = createEngine()
  const renderer = fixtureRenderer()
  const surface = { vertices: new Float32Array() }
  bindCloth(surface, { ...binding, attributes: new Float32Array() })
  const prepared = { rig: binding.rig, order: binding.order, parts: [surface], layerMask: 1 }
  let wind = 0
  const motion = provider(
    undefined,
    () => wind,
    () => {},
  )
  setSecondaryMotion(engine, { id: 'cloth', ...motion })
  return {
    reset: motion.reset,
    step(bones: BoneRows, tick: number, speed = 0) {
      wind = speed
      beginDeformation(engine, renderer, tick)
      stepSecondary(renderer, prepared, 1, bones)
      deformFigure(renderer, 'outfit', prepared.parts, bones)
      return frameFor.get(bones)!.frame.offsets
    },
  }
}
