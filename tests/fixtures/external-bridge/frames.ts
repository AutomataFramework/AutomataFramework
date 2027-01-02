import { assetDigest } from '@automataframework/core'

export function frame(bytes: Uint8Array) {
  const pixels = new Set<number>()
  let left = 0,
    right = 0,
    red = 0,
    green = 0,
    greenLeft = 0
  const side = Math.sqrt(bytes.length / 4)
  for (let index = 0; index < bytes.length; index += 4) {
    const x = (index / 4) % side
    const r = bytes[index]!,
      g = bytes[index + 1]!,
      b = bytes[index + 2]!
    pixels.add(r * 65536 + g * 256 + b)
    if (r > 200 && b > 200 && g < 60) {
      if (x < side / 2) left++
      else right++
    }
    if (r > 170 && g < 80 && b < 80) red++
    if (g > 170 && r < 80 && b < 80) {
      green++
      if (x < side / 2) greenLeft++
    }
  }
  return { hash: assetDigest(bytes), colours: pixels.size, left, right, red, green, greenLeft, side }
}

export function difference(start: Uint8Array, end: Uint8Array) {
  if (start.length !== end.length) throw Error('Frame dimensions changed')
  const side = Math.sqrt(start.length / 4)
  const rows = [0, 0]
  let delta = 0,
    left = 0,
    right = 0,
    painted = 0,
    lost = 0
  for (let index = 0; index < start.length; index += 4) {
    const x = (index / 4) % side
    const y = Math.floor(index / 4 / side)
    const change = [0, 1, 2].reduce(
      (sum, channel) => sum + Math.abs(start[index + channel]! - end[index + channel]!),
      0,
    )
    if (!change) continue
    delta += change
    rows[y % 2]!++
    if (x < side / 2) left++
    else right++
    if (x > side * 0.69 && start[index]! > 120 && end[index]! < 60) lost++
    if (x > side / 2 && x < side * 0.69 && end[index]! > 150 && end[index + 1]! < 70 && end[index + 2]! < 70) painted++
  }
  return { delta, rows, left, right, painted, lost }
}
