import type { HumanBone } from '../rig/human.ts'

// Rounded from the CDC Normal Joint Range of Motion Study and 38 CFR §4.71, Plates I and II,
// and §4.71a, Plate V. Split trunk and cervical excursions between the rig's successive joints.
// The mirrored limb bases on both supplied rigs use the same local turns.
const shoulder = { y: [-30, 15], z: [-20, 20] } as const
const hand = { y: [-20, 45], z: [-70, 80] } as const
const foot = { y: [-15, 30], z: [-45, 20] } as const
const upperArm = { x: [-90, 90], y: [-150, 45], z: [-150, 45] } as const
const lowerArm = { x: [-80, 85], z: [-145, 5] } as const
const upperLeg = { x: [-45, 40], y: [-45, 20], z: [-20, 125] } as const
const lowerLeg = { z: [-140, 5] } as const
const toes = { z: [-30, 65] } as const

/** Least and greatest local turns in degrees for each human part, in check order. */
export const bendLimits: Readonly<
  Record<HumanBone, Readonly<Partial<Record<'x' | 'y' | 'z', readonly [number, number]>>>>
> = {
  hips: { x: [-15, 15], y: [-10, 10], z: [-15, 15] },
  spine: { x: [-10, 10], y: [-15, 15], z: [-45, 20] },
  chest: { x: [-20, 20], y: [-15, 15], z: [-45, 10] },
  neck: { x: [-40, 40], y: [-25, 25], z: [-30, 25] },
  head: { x: [-40, 40], y: [-20, 20], z: [-15, 20] },
  leftShoulder: shoulder,
  leftUpperArm: upperArm,
  leftLowerArm: lowerArm,
  leftHand: hand,
  rightShoulder: shoulder,
  rightUpperArm: upperArm,
  rightLowerArm: lowerArm,
  rightHand: hand,
  leftUpperLeg: upperLeg,
  leftLowerLeg: lowerLeg,
  leftFoot: foot,
  leftToes: toes,
  rightUpperLeg: upperLeg,
  rightLowerLeg: lowerLeg,
  rightFoot: foot,
  rightToes: toes,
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
