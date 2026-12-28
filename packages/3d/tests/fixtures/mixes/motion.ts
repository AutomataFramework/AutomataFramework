import { cross, normalize3D, type QualityLevel } from '@automataframework/core'
import { atmospherePresets, qualityPresets } from '../../../src/look/appearance-settings.ts'
import type { Shot } from '../../../src/index.ts'
import { dimensions } from './mixes.ts'

const looks = ['plain', 'vintage', 'modern'] as const
export type Motion = { name: (typeof looks)[number]; quality: QualityLevel }
export const motions = looks.flatMap((name) => dimensions.quality.map((quality) => ({ name, quality })))

export function station(index: number): Shot {
  const x = index - 2.5
  return { position3D: { x, y: 2.4, z: 6 - index * 0.6 }, target3D: { x: x * 0.35, y: 0.9, z: 0 } }
}

function turn(degrees: number): Shot {
  const angle = (degrees * Math.PI) / 180
  return {
    position3D: { x: 0, y: 1.8, z: 3 },
    target3D: { x: Math.sin(angle), y: 1.65, z: 3 - Math.cos(angle) },
  }
}

// Move along the light's horizontal axis. The Vintage map follows the target,
// the first Modern cascade follows the eye. Plain follows the Modern path as a control.
function crossing({ name, quality }: Motion, offset: number, webgl: boolean): Shot {
  const vintage = name === 'vintage'
  const sun = vintage ? { x: -0.58, y: 0.76, z: 0.45 } : atmospherePresets.day!.sun!.direction3D
  const right = normalize3D(cross({ x: 0, y: 1, z: 0 }, sun))
  const radius = vintage ? 8 : qualityPresets[webgl ? 'low' : quality].shadowReach
  const distance = radius + offset + Number(vintage)
  return {
    position3D: { x: distance * right.x, y: 2, z: distance * right.z },
    target3D: { x: (distance - 1) * right.x, y: 1.9, z: (distance - 1) * right.z },
  }
}

type Exposure = { pose: Shot; frames: number; tile?: number }

export function motionFrames(motion: Motion, webgl: boolean) {
  const steps: Exposure[] = []
  for (let index = 0; index < 6; index++) steps.push({ pose: station(index), frames: 1, tile: index })
  steps.push({ pose: turn(0), frames: 1 })
  for (let index = 0; index < 12; index++) {
    steps.push({ pose: turn(index * 30 + 28), frames: 1 })
    steps.push({ pose: turn(index * 30 + 30), frames: 1, tile: 6 + index })
  }
  for (let index = 0; index < 6; index++) {
    const offset = (index - 2.5) * 0.4
    const pose = crossing(motion, offset, webgl)
    steps.push({ pose: crossing(motion, offset - 0.08, webgl), frames: 1 })
    steps.push({ pose, frames: 1, tile: 18 + index })
    steps.push({ pose, frames: 12, tile: 24 + index })
  }
  return steps
}
