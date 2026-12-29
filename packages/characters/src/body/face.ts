import { add3D, clamp, cross, dot, normalize3D, scale3D, smoothStep, type Vector3D } from '@automataframework/core'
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

function eyeballVertices(mesh: ShapedBody3D, keys: string[]) {
  const {
    indices,
    faceFrame: { reference },
    landmarks: { centre, nose, eye, front },
  } = mesh
  // Each triangle forms a directed cycle. UV copies share the same outgoing edges.
  const welded = new Map<string, number[]>()
  const neighbours = keys.map((key) => {
    const adjacent = welded.get(key) ?? []
    welded.set(key, adjacent)
    return adjacent
  })
  for (let corner = 0; corner < indices.length; corner++) {
    const next = corner % 3 === 2 ? corner - 2 : corner + 1
    neighbours[indices[corner]!]!.push(indices[next]!)
  }

  const visited = new Uint8Array(neighbours.length)
  const shells: Set<number>[] = []
  for (const vertex of indices) {
    if (visited[vertex]) continue
    const shell = new Set([vertex])
    for (const current of shell) {
      visited[current] = 1
      for (const other of neighbours[current]!) shell.add(other)
    }
    shells.push(shell)
  }
  const skin = shells.reduce((largest, shell) => (shell.size > largest.size ? shell : largest), new Set<number>())
  const eyes = new Set<number>()
  for (const shell of shells) {
    if (shell === skin) continue
    // An eye shell fits in one socket and crosses the opening, unlike the separate brows.
    const vertices = [...shell]
    const height = (vertex: number) => reference[vertex * 3 + 1]! * 1000 - nose - eye
    if (!vertices.some((vertex) => Math.abs(height(vertex)) < 12)) continue
    if (
      vertices.every((vertex) => {
        const side = Math.abs(reference[vertex * 3]! * 1000 - centre)
        const depth = front - reference[vertex * 3 + 2]! * 1000
        return Math.abs(side - 40) < 36 && Math.abs(height(vertex)) < 40 && depth > 0 && depth < 110
      })
    )
      for (const vertex of shell) eyes.add(vertex)
  }
  return eyes
}

function rotateNormal(authored: Vector3D, before: Vector3D, after: Vector3D) {
  if (
    Math.abs(authored.x - before.x) < 1e-6 &&
    Math.abs(authored.y - before.y) < 1e-6 &&
    Math.abs(authored.z - before.z) < 1e-6
  )
    return after

  // Carry the authored normal through the shortest rotation between geometric normals.
  const from = normalize3D(before)
  const to = normalize3D(after)
  const denominator = 1 + dot(from, to)
  if (denominator < 1e-6) return after
  const axis = cross(from, to)
  const change = cross(axis, authored)
  return normalize3D(add3D(add3D(authored, change), scale3D(cross(axis, change), 1 / denominator)))
}

function faceNormals(mesh: ShapedBody3D, positions: Float32Array, keys: string[], movedKeys: Set<string>) {
  const { indices } = mesh
  const normals = mesh.normals.slice()
  const touchedKeys = new Set<string>()
  for (let corner = 0; corner < indices.length; corner += 3) {
    const first = keys[indices[corner]!]!
    const second = keys[indices[corner + 1]!]!
    const third = keys[indices[corner + 2]!]!
    if (movedKeys.has(first) || movedKeys.has(second) || movedKeys.has(third))
      touchedKeys.add(first).add(second).add(third)
  }
  if (!touchedKeys.size) return normals

  const baseNormals = smoothNormals3D(mesh.positions, indices)
  const movedNormals = smoothNormals3D(positions, indices)
  for (const [vertex, key] of keys.entries()) {
    if (!touchedKeys.has(key)) continue
    const start = vertex * 3
    const read = (values: Float32Array) => ({ x: values[start]!, y: values[start + 1]!, z: values[start + 2]! })
    const { x, y, z } = rotateNormal(read(mesh.normals), read(baseNormals), read(movedNormals))
    normals.set([x, y, z], start)
  }
  return normals
}

function displacement(landmarks: ShapedBody3D['landmarks'], face: Face) {
  const { centre, nose, front, eye, mouth, chin } = landmarks
  const amount = (key: keyof Face) => face[key] - 0.5
  return (horizontal: number, vertical: number, depth: number, sculptSkin: boolean) => {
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
    // Leave the rim stationary and blend into the cheek and brow on either side.
    const cheekSkin = sculptSkin ? cheek * smoothStep(clamp((eye - y - 12) / 32)) : 0
    const browSkin = sculptSkin ? patch(38, eye + 29, 42, 29) * smoothStep(clamp((y - eye - 16) / 24)) : 0
    const aboveEye = sculptSkin ? smoothStep(clamp((y - eye - 17) / 10)) * fade((-z - 26) / 13) : 0
    const crease = aboveEye * patch(41, eye + 23, 30, 22)
    const hood = aboveEye * patch(41, eye + 27, 34, 24)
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
        12 * outward * amount('cheekWidth') * cheekSkin,
      y:
        -12 * amount('chin') * tip -
        12 * amount('noseLength') * nostrils +
        brow * (10 * amount('brows') + 10 * arch * amount('browArch')) +
        socket * (0.5 * (y - eye) * amount('eyeSize') + 0.38 * (side - 38) * amount('eyeTilt')) +
        0.45 * (y - mouth) * amount('lips') * lips +
        skew * x * 0.09 +
        10 * amount('cheekHeight') * cheekSkin -
        3.2 * amount('eyelidHood') * hood,
      z:
        11 * amount('forehead') * forehead +
        10 * amount('cheeks') * cheek +
        8 * amount('chin') * tip +
        16 * amount('nose') * nostrils +
        10 * amount('bridge') * bridge +
        9 * amount('lips') * lips -
        12 * amount('eyeDepth') * socket +
        5 * amount('brows') * brow +
        4 * amount('browWeight') * browSkin -
        2.6 * amount('eyelidCrease') * crease +
        1.2 * amount('eyelidHood') * hood,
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
  const contours =
    face.cheekHeight !== 0.5 ||
    face.cheekWidth !== 0.5 ||
    face.browWeight !== 0.5 ||
    face.eyelidCrease !== 0.5 ||
    face.eyelidHood !== 0.5
  const keys = Array.from({ length: reference.length / 3 }, (_, vertex) =>
    reference.subarray(vertex * 3, vertex * 3 + 3).join(),
  )
  const movedKeys = new Set<string>()
  const eyes = contours ? eyeballVertices(mesh, keys) : undefined
  const rotation = compose({ x: 0, y: 0, z: 0 }, turn)
  const offset = displacement(mesh.landmarks, face)
  const positions = mesh.positions.slice()
  for (let index = 0; index < positions.length; index += 3) {
    const change = offset(
      reference[index]! * 1000,
      reference[index + 1]! * 1000,
      reference[index + 2]! * 1000,
      eyes !== undefined && !eyes.has(index / 3),
    )
    if (change.x === 0 && change.y === 0 && change.z === 0) continue
    const { x, y, z } = transform(rotation, change, 0)
    positions[index] = positions[index]! + (x * headScale) / 1000
    positions[index + 1] = positions[index + 1]! + (y * headScale) / 1000
    positions[index + 2] = positions[index + 2]! + (z * headScale) / 1000
    if (
      positions[index] !== mesh.positions[index] ||
      positions[index + 1] !== mesh.positions[index + 1] ||
      positions[index + 2] !== mesh.positions[index + 2]
    )
      movedKeys.add(keys[index / 3]!)
  }
  return { ...mesh, positions, normals: faceNormals(mesh, positions, keys, movedKeys) }
}
