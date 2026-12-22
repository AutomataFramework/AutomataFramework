import { clamp } from '@automataframework/core'
import { compose3D, transform3D } from '@automataframework/3d/scene'
import { controls } from '../appearance-schema/controls.ts'
import type { Appearance3D } from '../appearance-schema/schema.ts'
import { type sculptBody3D, smoothNormals3D } from '../body-shape/body.ts'

type ShapedBody3D = ReturnType<typeof sculptBody3D>
type Face = Appearance3D['face']

// Landmarks in millimetres on the two published meshes, measured before resizing or tilting the head.
export const landmarks = {
  'automata-boy': { centre: 0.00485, nose: 1580, front: 138, eye: 37, mouth: -34, chin: -78 },
  'automata-girl': { centre: -1.204, nose: 1467, front: 109, eye: 34, mouth: -33, chin: -71 },
}

function fade(distance: number) {
  const fraction = clamp(distance)
  return 1 - fraction * fraction * (3 - 2 * fraction)
}

function displacement(base: ShapedBody3D['base'], face: Face) {
  const { centre, nose, front, eye, mouth, chin } = landmarks[base]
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
        skew * (8 * nostrils + 4 * lips),
      y:
        -12 * amount('chin') * tip -
        12 * amount('noseLength') * nostrils +
        brow * (10 * amount('brows') + 10 * arch * amount('browArch')) +
        socket * (0.5 * (y - eye) * amount('eyeSize') + 0.38 * (side - 38) * amount('eyeTilt')) +
        0.45 * (y - mouth) * amount('lips') * lips +
        skew * x * 0.09,
      z:
        11 * amount('forehead') * forehead +
        10 * amount('cheeks') * cheek +
        8 * amount('chin') * tip +
        16 * amount('nose') * nostrils +
        10 * amount('bridge') * bridge +
        9 * amount('lips') * lips -
        12 * amount('eyeDepth') * socket +
        5 * amount('brows') * brow,
    }
  }
}

export function shapeFace3D(body: ShapedBody3D, input: Face) {
  const face = controls.face.parse(input)
  const { faceFrame, ...mesh } = body
  if (Object.values(face).every((value) => value === 0.5)) return mesh
  const { reference, turn, headScale } = faceFrame
  const rotation = compose3D({ x: 0, y: 0, z: 0 }, turn)
  const offset = displacement(mesh.base, face)
  const positions = mesh.positions.slice()
  for (let index = 0; index < positions.length; index += 3) {
    const change = offset(reference[index]! * 1000, reference[index + 1]! * 1000, reference[index + 2]! * 1000)
    const { x, y, z } = transform3D(rotation, change, 0)
    positions[index] = positions[index]! + (x * headScale) / 1000
    positions[index + 1] = positions[index + 1]! + (y * headScale) / 1000
    positions[index + 2] = positions[index + 2]! + (z * headScale) / 1000
  }
  return { ...mesh, positions, normals: smoothNormals3D(positions, mesh.indices) }
}
