import type { HumanBone } from '../rig/human.ts'

// Rounded from the CDC Normal Joint Range of Motion Study and 38 CFR §4.71, Plates I and II,
// and §4.71a, Plate V. Split trunk and cervical excursions between the rig's successive joints.
// The supplied rigs run along local X, with opposite signs on paired limbs.
const shoulder = { y: [-15, 30], z: [-20, 20] } as const
const hand = { y: [-20, 45], z: [-70, 80] } as const
const foot = { y: [-15, 30], z: [-20, 45] } as const

/** Least and greatest local turns in degrees for each human part, in check order. */
export const bendLimits: Readonly<
  Record<HumanBone, Readonly<Partial<Record<'x' | 'y' | 'z', readonly [number, number]>>>>
> = {
  hips: { x: [-15, 15], y: [-10, 10], z: [-15, 15] },
  spine: { x: [-10, 10], y: [-15, 15], z: [-20, 45] },
  chest: { x: [-20, 20], y: [-15, 15], z: [-10, 45] },
  neck: { x: [-40, 40], y: [-25, 25], z: [-30, 25] },
  head: { x: [-40, 40], y: [-20, 20], z: [-15, 20] },
  leftShoulder: shoulder,
  leftUpperArm: { x: [-90, 90], y: [-45, 150], z: [-45, 150] },
  leftLowerArm: { x: [-80, 85], z: [-5, 145] },
  leftHand: hand,
  rightShoulder: shoulder,
  rightUpperArm: { x: [-90, 90], y: [-150, 45], z: [-150, 45] },
  rightLowerArm: { x: [-85, 80], z: [-145, 5] },
  rightHand: hand,
  leftUpperLeg: { x: [-40, 45], y: [-20, 45], z: [-20, 125] },
  leftLowerLeg: { z: [-140, 5] },
  leftFoot: foot,
  leftToes: { z: [-30, 65] },
  rightUpperLeg: { x: [-45, 40], y: [-45, 20], z: [-125, 20] },
  rightLowerLeg: { z: [-5, 140] },
  rightFoot: foot,
  rightToes: { z: [-65, 30] },
}

export function reportPicture(bakeMilliseconds: number, measure: (width: number) => number) {
  const budget = bakeMilliseconds / 4
  for (let width = 256; ; width /= 2) {
    const milliseconds = measure(width)
    if (milliseconds <= budget || width === 64)
      return { width, height: 2 * width, milliseconds, budget, withinBudget: milliseconds <= budget }
  }
}

// Reading a wall clock during a bake would change the report under load.
// Calibrate all callers against the shortest dressed A-01 bake and the slowest
// 95-pose sweep at each resolution (scripts/measure-layer-leaks.ts).
export function automaticWidth(poses: number) {
  const sweep = new Map([
    [256, 39593.2],
    [128, 14116.5],
    [64, 8784],
  ])
  return reportPicture(10518, (width) => (sweep.get(width)! * poses) / 95).width
}
