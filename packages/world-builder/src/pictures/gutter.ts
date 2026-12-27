import type { Mesh } from '@automataframework/3d/scene'
import { clamp } from '@automataframework/core'
import { checkPixels, type Picture } from './picture.ts'

type Surface = Pick<Mesh, 'indices' | 'coordinates'>
/**
 * Builds a mask of texels covered by mesh triangles.
 * @param meshes - Surfaces with texture coordinates.
 */
export function uvCoverage({ width, height }: Pick<Picture, 'width' | 'height'>, meshes: readonly Surface[]) {
  const mask = new Uint8Array(width * height)
  for (const { indices, coordinates } of meshes) {
    for (let start = 0; start < indices.length; start += 3) {
      const triangle = indices.slice(start, start + 3).map((index) => ({
        x: coordinates[2 * index]! * width,
        y: coordinates[2 * index + 1]! * height,
      }))
      const xs = triangle.map((point) => clamp(Math.floor(point.x), 0, width - 1))
      const ys = triangle.map((point) => clamp(Math.floor(point.y), 0, height - 1))
      const left = Math.min(...xs),
        right = Math.max(...xs)
      const top = Math.min(...ys),
        bottom = Math.max(...ys)
      const edges = triangle.map((point, index) => {
        const next = triangle[(index + 1) % 3]!
        return (x: number, y: number) => (next.x - point.x) * (y - point.y) - (next.y - point.y) * (x - point.x)
      })
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
          if (edges.every((edge) => edge(x + 0.5, y + 0.5) >= 0) || edges.every((edge) => edge(x + 0.5, y + 0.5) <= 0))
            mask[y * width + x] = 1
        }
      // Some faces sample a single texel.
      for (let corner = 0; corner < 3; corner++) mask[ys[corner]! * width + xs[corner]!] = 1
    }
  }
  return mask
}

/**
 * Paint eight rings from a coverage mask, leaving both inputs unchanged.
 * @param image - Source picture.
 * @param coverage - Mask of covered texels.
 */
export function dilateGutter(image: Picture, coverage: Uint8Array): Picture {
  checkPixels(image)
  const { width, height } = image
  if (coverage.length !== width * height) throw new Error('Supply one coverage value per texel.')
  const mask = coverage.map((value) => (value ? 1 : 0))
  const pixels = new Uint8Array(image.pixels)
  const neighbors = (index: number, visit: (other: number) => void) => {
    const x = index % width
    for (let row = index - width; row <= index + width; row += width) {
      if (row < 0 || row >= mask.length) continue
      if (x > 0) visit(row - 1)
      if (row !== index) visit(row)
      if (x < width - 1) visit(row + 1)
    }
  }
  let frontier: number[] = []
  function enqueue(index: number) {
    if (!mask[index]) {
      mask[index] = 2
      frontier.push(index)
    }
  }
  for (let index = 0; index < mask.length; index++) if (mask[index] === 1) neighbors(index, enqueue)
  for (let pass = 0; pass < 8; pass++) {
    const layer = frontier
    frontier = []
    for (const index of layer) {
      const offset = index * 4
      const sums = [0, 0, 0, 0]
      let count = 0
      neighbors(index, (other) => {
        if (mask[other] !== 1) return
        count++
        for (let channel = 0; channel < 4; channel++) sums[channel] = sums[channel]! + pixels[other * 4 + channel]!
      })
      for (let channel = 0; channel < 4; channel++) pixels[offset + channel] = Math.round(sums[channel]! / count)
    }
    for (const index of layer) {
      mask[index] = 1
      neighbors(index, enqueue)
    }
  }
  return { width, height, pixels }
}
