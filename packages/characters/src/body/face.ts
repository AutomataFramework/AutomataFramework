import { smoothStep, clamp } from '@automataframework/core'
import { compose, transform } from '@automataframework/3d/scene'
import { controls } from '../recipe/controls.ts'
import type { Appearance } from '../recipe/schema.ts'
import { type sculptBody3D, smoothNormals3D } from './body.ts'

type ShapedBody3D = ReturnType<typeof sculptBody3D>
type Face = Appearance['face']

function fade(distance: number) {
  const fraction = clamp(distance)
  return 1 - smoothStep(fraction)
}

function displacement(landmarks: ShapedBody3D['landmarks'], face: Face) {
  const { centre, nose, front, eye, mouth, chin } = landmarks
  const amount = (key: keyof Face) => face[key] - 0.5
  return (horizontal: number, vertical: number, depth: number) => {
    const x = horizontal - centre,
      y = vertical - nose,
      z = depth - front
    const side = Math.abs(x)
    const outward = x / Math.sqrt(x * x + 36)
    const frontMask = fade((-z - 40) / 55)
    function patch(across: number, above: number, width: number, height: number) {
      const lateral = (side - across) / width,
        rise = (y - above) / height
      return frontMask * fade(lateral * lateral + rise * rise)
    }
    const skull = fade((chin - y) / 25) * fade((y - 90) / 65)
    const jaw = patch(45, mouth - 14, 72, 57)
    const tip = patch(0, chin, 53, 35)
    const cheek = patch(52, 2, 47, 40)
    const brow = patch(38, eye + 25, 36, 23)
    // Above the lash line the eyeballs continue behind the skin, at least 39 mm behind the nose.
    const aboveEye = smoothStep(clamp((y - eye - 17) / 8)) * fade((-z - 26) / 13)
    const crease = aboveEye * patch(41, eye + 23, 26, 10)
    const hood = aboveEye * patch(41, eye + 27, 30, 13)
    const socket = patch(38, eye, 36, 27)
    const ear = fade((96 - side) / 22) * fade(Math.abs(y - 32) / 65) * fade(Math.abs(depth) / 85)
    const lips = patch(0, mouth, 49, 19)
    const nostrils = patch(0, 0, 29, 24)
    const bridge = patch(0, 24, 21, 38)
    const forehead = patch(0, 85, 90, 56)
    const arch = fade(Math.abs(side - 43) / 24)
    const skew = amount('asymmetry') * skull * frontMask
    return {
      x:
        x * (0.18 * amount('width') * skull + 0.23 * amount('jaw') * jaw + 0.42 * amount('mouthWidth') * lips) +
        outward *
          (10 * amount('cheeks') * cheek +
            14 * amount('ears') * ear +
            socket * (12 * amount('eyeSpacing') + 0.42 * (side - 38) * amount('eyeSize'))) +
        skew * (8 * nostrils + 4 * lips) +
        14 * outward * amount('cheekWidth') * cheek,
      y:
        -12 * amount('chin') * tip -
        12 * amount('noseLength') * nostrils +
        brow * (10 * amount('brows') + 10 * arch * amount('browArch')) +
        socket * (0.5 * (y - eye) * amount('eyeSize') + 0.38 * (side - 38) * amount('eyeTilt')) +
        0.45 * (y - mouth) * amount('lips') * lips +
        skew * x * 0.09 +
        12 * amount('cheekHeight') * cheek -
        3.6 * amount('eyelidHood') * hood,
      z:
        11 * amount('forehead') * forehead +
        10 * amount('cheeks') * cheek +
        8 * amount('chin') * tip +
        16 * amount('nose') * nostrils +
        10 * amount('bridge') * bridge +
        9 * amount('lips') * lips -
        12 * amount('eyeDepth') * socket +
        5 * amount('brows') * brow +
        9 * amount('browWeight') * brow -
        3.4 * amount('eyelidCrease') * crease +
        2.6 * amount('eyelidHood') * hood,
    }
  }
}

/**
 * Adjusts facial geometry relative to the head's reference frame.
 * @param mesh - Shaped body mesh.
 * @param input - Facial control values.
 */
export function shapeFace(mesh: ShapedBody3D, input: Face): ShapedBody3D {
  const face = controls.face.parse(input)
  if (Object.values(face).every((value) => value === 0.5)) return mesh
  const { reference, turn, headScale } = mesh.faceFrame
  const rotation = compose({ x: 0, y: 0, z: 0 }, turn)
  const offset = displacement(mesh.landmarks, face)
  const positions = mesh.positions.slice()
  for (let index = 0; index < positions.length; index += 3) {
    const change = offset(reference[index]! * 1000, reference[index + 1]! * 1000, reference[index + 2]! * 1000)
    const { x, y, z } = transform(rotation, change, 0)
    positions[index] = positions[index]! + (x * headScale) / 1000
    positions[index + 1] = positions[index + 1]! + (y * headScale) / 1000
    positions[index + 2] = positions[index + 2]! + (z * headScale) / 1000
  }
  return { ...mesh, positions, normals: smoothNormals3D(positions, mesh.indices) }
}
