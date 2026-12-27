export const stone = [0x5c5a72, 0x6a687f, 0x77758c, 0x86849a, 0xa3a1b4] as const
export const wood = [0x5a3a26, 0x7d5234, 0x9a6a42, 0xb98552] as const
export const iron = 0x3a3542,
  night = 0x1b1828
const mortar = 0x2a2838

export function grain(x: number, y: number, seed: number) {
  let value = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9)
  value = Math.imul(value ^ (value >>> 15), 0x85ebca6b)
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}
function mix(a: number, b: number, t: number) {
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t)
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}
export function bricks(
  x: number,
  y: number,
  width: number,
  height: number,
  seed: number,
  tones: number[],
  gap: number,
) {
  const row = Math.floor(y / height)
  const across = x + (row % 2 ? width / 2 : 0)
  if (!(across % width) || !(y % height)) return gap
  let colour = tones[Math.floor(grain(Math.floor(across / width), row, seed) * tones.length)]!
  if (y % height === 1) colour = mix(colour, 0xffffff, 0.08)
  if (y % height === height - 1) colour = mix(colour, 0, 0.12)
  if (across % width === width - 1) colour = mix(colour, 0, 0.08)
  return grain(x, y, seed + 7) < 0.05 ? mix(colour, 0, 0.1) : colour
}

function cobble(x: number, y: number, size: number, seed: number) {
  let first = Infinity,
    second = Infinity,
    id = 0
  for (let row = Math.floor(y / size) - 1; row <= Math.floor(y / size) + 1; row++)
    for (let column = Math.floor(x / size) - 1; column <= Math.floor(x / size) + 1; column++) {
      const centre = (at: number, s: number) => (at + 0.15 + 0.7 * grain(column, row, s)) * size
      const distance = Math.hypot(x - centre(column, seed), y - centre(row, seed + 1))
      if (distance < first) {
        second = first
        first = distance
        id = (column * 7919) ^ (row * 104729)
      } else second = Math.min(distance, second)
    }
  return second - first < 1.4 ? undefined : id
}
function pavement(x: number, y: number, size: number, seed: number, tones: number[]) {
  const id = cobble(x + 0.5, y + 0.5, size, seed)
  if (id === undefined) return mortar
  let tone = tones[Math.floor(grain(id, 3, seed) * tones.length)]!
  if (cobble(x - 1, y - 1, size, seed) !== id) tone = mix(tone, 0xffffff, 0.1)
  else if (cobble(x + 2, y + 2, size, seed) !== id) tone = mix(tone, 0, 0.14)
  const chip = grain(x, y, seed + 9)
  return chip < 0.05 ? mix(tone, 0, 0.12) : chip > 0.975 ? mix(tone, 0xffffff, 0.08) : tone
}
const arches = [
  { cx: 432, w: 112, spring: 156, foot: 300 },
  { cx: 584, w: 56, spring: 196, foot: 300 },
]
const trim = [stone[3], stone[2], mix(stone[3], stone[4], 0.35)]
const beams = [wood[0], wood[1], mix(wood[0], wood[1], 0.5)]
const blocks = [stone[1], stone[2], stone[0], mix(stone[2], stone[3], 0.5)]

export function wall(x: number, y: number) {
  if (y < 16) return y === 15 ? night : bricks(x, y, 20, 8, 91, beams, night)
  if (y < 26) return y === 25 ? night : y === 16 ? wood[3] : wood[2]
  if (y >= 304) return pavement(x, y, 12, 71, [stone[1], stone[0], stone[2]])
  if (y >= 300) return y === 300 ? stone[4] : stone[3]
  for (const { cx, w, spring, foot } of arches) {
    if (y >= foot) continue
    const across = x + 0.5 - cx,
      down = y + 0.5 - spring
    const distance = Math.hypot(across, Math.min(0, down)) - w / 2
    if (distance <= 0) return
    if (distance > 7) continue
    const joint = down < 0 ? (Math.atan2(down, across) + Math.PI) / 0.22 : y / 12
    if (down < 0 ? joint % 1 < 0.12 : y % 12 === 0) return 0x3a3852
    const tone = trim[Math.floor(joint) % 3]!
    return distance <= 1 ? mix(tone, 0, 0.35) : tone
  }
  const brick = bricks(x, y, 28, 14, 17, blocks, mortar)
  return y > 236 && grain(x >> 1, y >> 1, 51) < 0.05 + (y - 236) / 900 ? mix(brick, 0x56704a, 0.45) : brick
}
export function rack(x: number, y: number) {
  x -= 40
  if (y >= 292) return pavement(x, y, 14, 61, [stone[0], stone[1]])
  if (y >= 224 && y < 288) {
    const distance = Math.hypot((x % 30) - 15, (y % 32) - 16)
    if (distance < 13) {
      if (distance > 12) return night
      if (distance > 10.5) return iron
      if (Math.abs(distance - 5) < 0.6) return wood[0]
      return (Math.floor((y - 224) / 32) + Math.floor(x / 30)) % 3 === 0 ? wood[1] : wood[2]
    }
    if (y % 32 >= 29) return wood[0]
  }
  return bricks(x, y, 14, 7, 33, [0x4a3f52, 0x53465a, 0x463b4e, 0x5a4b5c], 0x2a2232)
}
