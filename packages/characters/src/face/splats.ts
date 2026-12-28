import { clamp, sine, smoothStep } from '@automataframework/core'
import type { FigureCloud } from '@automataframework/3d'
import type { MotionFeet } from '../gait/motion-intent.ts'
import { measure, type Side, type Sample } from './measure.ts'
import { absolute, type Landmarks } from './regions.ts'

type Frame = Pick<FigureCloud, 'positions' | 'colors' | 'scales'>
type Motion = MotionFeet['face']
type Geometry = ReturnType<typeof measure>
const fade = (distance: number) => smoothStep(clamp(1 - distance))
const byte = (value: number) => Math.floor(clamp(value, 0, 255) + 0.5)

function tint(frame: Frame, point: Sample, shade: number, color?: readonly number[], mix = 0) {
  const { red, green, blue, color: start } = point
  frame.colors[start] = byte(shade * (red + ((color?.[0] ?? red) - red) * mix))
  frame.colors[start + 1] = byte(shade * (green + ((color?.[1] ?? green) - green) * mix))
  frame.colors[start + 2] = byte(shade * (blue + ((color?.[2] ?? blue) - blue) * mix))
}

function expand(frame: Frame, offset: number, factor: number) {
  for (let axis = 0; axis < 2; axis++) frame.scales[offset + axis] = frame.scales[offset + axis]! * factor
}

function eyes(frame: Frame, eye: Side, face: Motion) {
  const { width, radius, sign, side } = eye
  const close = clamp(face.lids[side])
  const widen = clamp(-(face.pose?.lids ?? 0)) * (1 - close)
  const horizontal = sine(face.eyeGaze.x) * width * 0.76
  const vertical = sine(face.eyeGaze.y) * radius * (1 - close)
  const pupil = (face.pupil ?? 0.5) - 0.5
  const lift = face.browLift[side]
  const worried = clamp(-(face.pose?.corners ?? 0)) * clamp(lift * 2)
  const cover = smoothStep(clamp((close - 0.48) * 2))
  for (const point of eye.points) {
    const { offset, x, y, z, region, part } = point
    if (region === 9) continue
    const across = ((x - eye.x) * sign) / width
    const above = (y - eye.y) / radius
    if ((region === 10 && y > eye.y + radius * 1.12) || (region === 4 && y > eye.y)) {
      const along = ((x - eye.browX) * sign) / eye.browWidth
      const reach = fade((absolute(along) - 1) * 2) * fade((absolute(y - eye.browY) / radius - 0.5) * 0.56)
      const tilt = -0.68 * clamp(-lift) + 0.74 * worried
      const travel = radius * reach * (lift * (lift < 0 ? 0.58 : 1.16) - tilt * clamp(along, -1, 1))
      frame.positions[offset] = x - sign * width * 0.12 * clamp(-lift) * reach
      frame.positions[offset + 1] = y + travel
      const motion = absolute(travel) / radius
      if (point.red < eye.color[0]! * 0.64) {
        const fringe = fade(absolute(y - eye.browY) / radius)
        frame.positions[offset + 2] = z + absolute(travel) * (fringe * 0.55 - 0.25)
      } else expand(frame, offset, 1 + 0.5 * motion)
      continue
    }
    if (region !== 8 && region !== 10) continue
    const iris = part === 'iris' || part === 'pupil' || part === 'glint'
    const lash = (part === 'lash' || region === 10) && above > 0.48 && point.red < 95
    const pupilChange = part === 'pupil' ? pupil * 0.7 : 0
    const travel = iris ? 1 : part === 'sclera' ? fade((absolute(across) - 0.35) * 1.8) : 0
    const shift = horizontal * travel + (x - eye.x) * pupilChange
    const height = (y - eye.y) * (1 + pupilChange) + vertical * travel
    const aperture = fade((absolute(across) - 0.56) * 2)
    const opening = aperture * (widen * 0.36 - close * 0.76)
    const edge = clamp(above, -1, 1) * fade((absolute(above) - 1.15) * 0.65)
    const shut = lash ? radius * (-0.23 + 0.24 * across * across) - height : 0
    const move = radius * (edge * opening - 0.19 * close * aperture) * (1 - cover) + shut * cover
    frame.positions[offset] = x + shift
    frame.positions[offset + 1] = eye.y + height + move
    frame.positions[offset + 2] =
      z +
      cover * radius * (lash ? 0.28 : 0.05) -
      ((shift * (2 * (x - eye.x) + shift)) / (2.6 * width) + sign * 0.22 * shift)
    if (part === 'pupil') {
      for (let axis = 0; axis < 3; axis++)
        frame.scales[offset + axis] = frame.scales[offset + axis]! * (1 + pupilChange)
    }
    if (!iris && !lash) expand(frame, offset, 1 + aperture * (close * 0.48 + widen * 0.32))
    if (!lash)
      tint(frame, point, 1 - (iris || part === 'sclera' ? 0.13 : 0) * close * (1 - cover), eye.color, cover * aperture)
    else if (close > 0) tint(frame, point, 1, eye.color, cover * 0.25)
  }
}

const interior = [48, 18, 24] as const
function lowerFace(frame: Frame, geometry: Geometry, eye: Side, face: Motion) {
  const { lips, span } = geometry
  const { corners = 0, cheeks = 0 } = face.pose ?? {}
  const jaw = face.jawDrop
  const open = 0.36 * face.mouth + 0.64 * jaw
  for (const point of eye.points) {
    if (point.region !== 4 && point.region !== 9) continue
    const { x, y, offset } = point
    const u = (x - lips.x) / lips.width
    const v = (y - lips.y) / lips.height
    const side = absolute(u)
    const corner = fade((side - 0.85) * 1.4) * smoothStep(clamp(side / 0.92)) * fade(absolute(v) * 0.32)
    const cheek = fade((side - 1.35) ** 2 + ((v - 2.2) / 2.7) ** 2)
    const envelope = fade((side - 0.78) * 1.6) * fade((absolute(v) - 0.65) * 0.44)
    const drop = fade((v + 0.7) * 0.6) * fade((side - 0.8) * 0.66)
    const gap = clamp(1 - u * u) * open
    const spread = clamp(v * 3.2, -1, 1)
    const smile = corner * corners * 0.15 + cheek * cheeks * 0.07
    const stretch = 0.28 * face.mouth - 0.53 * face.round - 0.07 * jaw + 0.1 * corners
    frame.positions[offset] = frame.positions[offset]! + (x - lips.x) * stretch * envelope
    frame.positions[offset + 1] =
      frame.positions[offset + 1]! + span * (smile - 0.14 * jaw * drop + gap * envelope * (0.14 * spread - 0.08))
    frame.positions[offset + 2] =
      frame.positions[offset + 2]! + span * (0.055 * face.round * envelope + 0.03 * cheek * cheeks)
    if (point.region === 9) {
      const cavity = clamp((0.35 - absolute(v)) * 12) * clamp(gap * 7)
      tint(frame, point, 1, interior, cavity)
      frame.positions[offset + 2] = frame.positions[offset + 2]! - cavity * span * 0.055
      expand(frame, offset, 1 + gap * (0.32 + 0.72 * cavity) + 0.25 * absolute(smile))
    } else {
      expand(frame, offset, 1 + absolute(smile) * 2.6 + 0.22 * jaw * drop)
      const furrow = clamp(-face.brows) * fade((side - 0.18) ** 2 * 54 + ((y - eye.browY) / (span * 0.3)) ** 2)
      const fold = clamp(cheeks) * fade(((side - 1.14 + v * 0.14) / 0.22) ** 2 + ((v - 0.7) / 2.1) ** 2)
      const crease = furrow + fold
      if (crease > 0) {
        tint(frame, point, 1 - 0.17 * crease)
        frame.positions[offset + 2] = frame.positions[offset + 2]! - span * 0.016 * crease
      }
    }
  }
}

/** Measure one resting cloud. The returned face owns reusable output arrays and a private copy of the rest attributes.
 * @param cloud - Skinned splats in metres with RGB or RGBA bytes.
 * @param fallback - Head joint index and template landmarks in millimetres for a cloud without region tags.
 */
export function prepareSplatFace(cloud: FigureCloud, fallback?: { head: number; faceLandmarks: Landmarks }) {
  const geometry = measure(cloud, fallback)
  const copy = () => ({
    positions: cloud.positions.slice(),
    colors: cloud.colors.slice(),
    scales: cloud.scales.slice(),
  })
  const rest = copy()
  const frame = copy()
  return {
    centre3D: geometry.centre3D,
    span: geometry.span,
    sample(face: Motion): Frame {
      frame.positions.set(rest.positions)
      frame.colors.set(rest.colors)
      frame.scales.set(rest.scales)
      for (const side of geometry.sides) {
        eyes(frame, side, face)
        lowerFace(frame, geometry, side, face)
      }
      return frame
    },
  }
}

/** Sample a pose from rest. Pass the result to updateFigure before sampling again.
 * @param prepared - Face measured by prepareSplatFace.
 * @param face - Solved facial controls from the motion layer.
 */
export function applySplatFace(prepared: ReturnType<typeof prepareSplatFace>, face: Motion): Frame {
  return prepared.sample(face)
}
