import { cameraShakeLimits, clamp, type CameraShakeSample, type Rectangle } from '@automataframework/core'
import type { Camera2D } from '../scene/cameras.ts'
import { withinLimits } from './follow.ts'

export function shakenCamera({ position2D, zoom }: Camera2D, sample: CameraShakeSample, limits?: Rectangle): Camera2D {
  const { offsetPixels, kickPixels } = cameraShakeLimits
  const move = (noise: number, kick: number, offset: number) =>
    clamp(noise * offset + kick * kickPixels, -2 * offset, 2 * offset) / zoom
  const x = position2D.x + move(sample.across, sample.kick2D.x, offsetPixels.x)
  const y = position2D.y - move(sample.up, sample.kick2D.y, offsetPixels.y)
  return { position2D: withinLimits({ x, y }, limits), zoom }
}
