import type { FigureCloud } from '@automataframework/3d'
import { absolute, headRegion, type Landmarks } from './regions.ts'

type EyePart = 'lid' | 'sclera' | 'iris' | 'pupil' | 'lash' | 'glint'
export type Sample = {
  offset: number
  color: number
  x: number
  y: number
  z: number
  red: number
  green: number
  blue: number
  region: number
  part?: EyePart
}

function range(samples: Sample[], axis: 'x' | 'y' | 'z', trim = 0.02) {
  const values = samples.map((sample) => sample[axis]).toSorted((a, b) => a - b)
  const edge = Math.floor(values.length * trim)
  const low = values[edge]!
  const high = values[values.length - 1 - edge]!
  return { middle: (low + high) / 2, radius: (high - low) / 2 }
}
function mean(samples: Sample[], axis: 'x' | 'y' | 'red' | 'green' | 'blue') {
  return samples.reduce((sum, sample) => sum + sample[axis], 0) / samples.length
}

function measureSide(points: Sample[], sign: number) {
  const socket = points.filter((point) => point.region === 8)
  const arch = points.filter((point) => point.region === 10)
  if (!socket.length || !arch.length) throw Error('Each side of a splat face needs an eye and a brow.')
  const across = range(socket, 'x')
  const height = range(socket, 'y')
  const width = across.radius
  const dark = socket.filter(
    (point) =>
      point.red < 60 &&
      absolute(point.x - across.middle) < width * 0.52 &&
      point.y < height.middle + height.radius * 0.68,
  )
  const x = dark.length ? mean(dark, 'x') : across.middle
  const y = dark.length ? mean(dark, 'y') : height.middle
  const skin = socket.filter((point) => point.y < height.middle - height.radius * 0.5 && point.red > point.blue + 30)
  const tone = skin.length ? skin : socket
  const color = [mean(tone, 'red'), mean(tone, 'green'), mean(tone, 'blue')]
  const hair = arch.filter((point) => point.red < color[0]! * 0.64 && point.y > height.middle + height.radius * 1.08)
  const brow = hair.length ? hair : arch
  const browX = range(brow, 'x')
  const browY = mean(brow, 'y')
  const radius = height.radius * 0.68
  if (!(width > 0 && radius > 0)) throw Error('A splat eye needs width and height.')
  for (const point of socket) {
    const dx = (point.x - x) / radius
    const dy = (point.y - y) / radius
    const distance = dx * dx + dy * dy
    if (point.blue > 228 && point.green > 228) point.part = 'glint'
    else if (point.red < 90 && (dy > 0.68 || distance > 1.6)) point.part = 'lash'
    else if (point.red < 38 && distance < 0.58) point.part = 'pupil'
    else if (point.red < 125 && distance < 1.6) point.part = 'iris'
    else if (point.red - point.blue < 46 && point.green > 80) point.part = 'sclera'
    else point.part = 'lid'
  }
  return {
    points,
    sign,
    side: sign > 0 ? ('left' as const) : ('right' as const),
    x,
    y,
    width,
    radius,
    color,
    browX: browX.middle,
    browWidth: browX.radius || width,
    browY,
  }
}
export type Side = ReturnType<typeof measureSide>

export function measure(cloud: FigureCloud, fallback?: { head: number; faceLandmarks: Landmarks }) {
  if (!cloud.regions && !fallback)
    throw Error('Supply a head joint index and face landmarks for an untagged splat cloud.')
  const points: Sample[] = []
  const channels = cloud.colors.length / cloud.opacity.length
  const { positions, colors } = cloud
  for (let index = 0; index < cloud.opacity.length; index++) {
    const offset = index * 3
    const region =
      cloud.regions?.[index] ??
      (cloud.joints[index * 4] === fallback!.head ? headRegion(positions, offset, fallback!.faceLandmarks) : 0)
    if (region !== 4 && region !== 8 && region !== 9 && region !== 10) continue
    const color = index * channels
    points.push({
      offset,
      color,
      region,
      x: positions[offset]!,
      y: positions[offset + 1]!,
      z: positions[offset + 2]!,
      red: colors[color]!,
      green: colors[color + 1]!,
      blue: colors[color + 2]!,
    })
  }
  const lips = points.filter((point) => point.region === 9)
  if (!lips.length) throw Error('A splat face needs lips.')
  const { middle: x, radius: width } = range(lips, 'x', 0.01)
  const { middle: y, radius: height } = range(lips, 'y')
  if (!(width > 0 && height > 0)) throw Error('Splat lips need width and height.')
  // Mouth tags include the inside of the head. Locate the painted seam on the front of the lips.
  const centre = lips.filter((point) => absolute(point.x - x) < width * 0.4 && absolute(point.y - y) < height * 0.55)
  const front = centre.reduce((depth, point) => (point.z > depth ? point.z : depth), -Infinity)
  const edge = centre.filter((point) => point.z > front - height * 0.85).toSorted((a, b) => a.red - b.red)
  const seam = edge.length ? mean(edge.slice(0, 1 + Math.floor(edge.length / 5)), 'y') : y
  const sides = [-1, 1].map((sign) =>
    measureSide(
      points.filter((point) => (point.x >= x ? 1 : -1) === sign),
      sign,
    ),
  )
  const eyeHeight = (sides[0]!.y + sides[1]!.y) / 2
  const span = eyeHeight - y
  if (!(span > 0)) throw Error('The eyes must be above the mouth.')
  return {
    sides,
    lips: { x, y, width, height, seam },
    span,
    centre3D: { x, y: y + span * 0.48, z: range(lips, 'z').middle },
  }
}
