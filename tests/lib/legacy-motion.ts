import type { SecondaryFigure, BoneRows } from '@automataframework/3d'
import { simulateCloth } from '../../packages/characters/src/cloth/secondary.ts'

// Compare both solvers on the same fitted guides. The original solver only accepts lateral wind.
export function legacyMotion(figure: SecondaryFigure) {
  const legacy = simulateCloth({ particles: [...figure.springs], order: [...figure.order], rig: figure.rig })
  return (bones: BoneRows, tick: number, wind: number, offsets: Float32Array) => {
    const rows = legacy.step(bones, tick, wind)
    for (let i = 0; i < figure.springs.length; i++) offsets.set(rows.subarray(i * 4, i * 4 + 3), i * 3)
  }
}
