import { clamp } from '@automataframework/core'
import {
  splatClamp,
  splatExtent,
  splatFootprintCap,
  splatFootprintFloor,
  splatNearCull,
  splatReach,
  splatSolidOpacity,
} from '../../src/shaders/splat/constants.ts'

type Clip = { x: number; y: number; w: number }

/** Perspective slopes in output pixels. The raster counts rows downwards. */
export function footprint(
  centre: Clip,
  directions: Clip[],
  width: number,
  height: number,
  near: number,
  orthographic: boolean,
  opacity: number,
  bakedSkin = false,
) {
  const depthRadius = splatExtent * Math.sqrt(directions.reduce((sum, axis) => sum + axis.w ** 2, 0))
  const fade = orthographic ? 1 : clamp((centre.w - Math.max(near, splatNearCull)) / Math.max(depthRadius, 1e-6))
  if (!fade || Math.max(Math.abs(centre.x), Math.abs(centre.y)) > centre.w * splatReach) return
  const horizontal = clamp(centre.x / centre.w, -splatClamp, splatClamp)
  const vertical = clamp(centre.y / centre.w, -splatClamp, splatClamp)
  const radius = opacity >= Math.fround(splatSolidOpacity) ? (bakedSkin ? splatExtent : 1) / Math.sqrt(0.75) : 1
  const axes = directions.map((axis) => ({
    x: ((axis.x - horizontal * axis.w) * radius * width) / (2 * centre.w),
    y: ((vertical * axis.w - axis.y) * radius * height) / (2 * centre.w),
  }))
  const rawX = axes.reduce((sum, axis) => sum + axis.x ** 2, 0)
  const rawY = axes.reduce((sum, axis) => sum + axis.y ** 2, 0)
  const rawCross = axes.reduce((sum, axis) => sum + axis.x * axis.y, 0)
  const a = (4 * rawX) / width ** 2,
    b = (4 * rawY) / height ** 2,
    c = (4 * rawCross) / (width * height)
  const largest = (a + b + Math.sqrt((a - b) ** 2 + 4 * c * c)) / 2
  const floor = (splatFootprintFloor * 2) / Math.min(width, height)
  const gain = clamp((splatFootprintCap ** 2 - floor ** 2) / Math.max(largest, 1e-20))
  const variance = (raw: number, size: number) =>
    raw * gain + Math.min(splatFootprintFloor, (splatFootprintCap * size) / 2) ** 2
  const xx = variance(rawX, width)
  const yy = variance(rawY, height)
  const xy = rawCross * gain
  const determinant = xx * yy - xy * xy
  const k = Math.sqrt(clamp((gain ** 2 * (rawX * rawY - rawCross ** 2)) / determinant))
  return { axes, xx, yy, xy, determinant, fade, k }
}

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export function covers(radiusSquared: number, opacity: number, fade: number, k: number, column: number, row: number) {
  const threshold = (bayer[(column % 4) + 4 * (row % 4)]! + 0.5) / 16
  const t = clamp(2 * radiusSquared - 1)
  const coverage = 1 - t * t * (3 - 2 * t)
  return opacity >= Math.fround(splatSolidOpacity)
    ? coverage >= 0.5 && fade > threshold
    : coverage * opacity * k * fade > threshold
}
