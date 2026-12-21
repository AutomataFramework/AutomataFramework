import type { Picture } from '../pictures/picture.ts'

export function checkSeams({ width, height, pixels }: Picture) {
  const histogram = new Uint32Array(256)
  function step(a: number, b: number) {
    let worst = 0
    for (let channel = 0; channel < 4; channel++)
      worst = Math.max(worst, Math.abs(pixels[a * 4 + channel]! - pixels[b * 4 + channel]!))
    return worst
  }
  let horizontal = 0,
    vertical = 0
  for (let index = 0; index < width * height; index++) {
    if (index % width) histogram[step(index, index - 1)]!++
    else horizontal = Math.max(horizontal, step(index, index + width - 1))
    if (index >= width) histogram[step(index, index - width)]!++
    else vertical = Math.max(vertical, step(index, index + width * (height - 1)))
  }
  let remaining = Math.ceil(0.95 * (2 * width * height - width - height))
  let limit = 0
  while (remaining > histogram[limit]!) remaining -= histogram[limit++]!
  if (Math.max(horizontal, vertical) > limit)
    throw Error('Match the ' + (horizontal >= vertical ? 'left and right' : 'top and bottom') + ' edges before tiling.')
}
