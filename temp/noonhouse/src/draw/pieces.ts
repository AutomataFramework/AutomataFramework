// Moving things as one-joint figures. Each piece is one finish of one thing.
import type { Quaternion, Renderer, Vector3D } from '@automataframework/core'
import { type FigureMesh, type TextureSource, drawFigure, registerFigure, updateFigure } from '@automataframework/3d'
import { type Matrix4, compose } from '@automataframework/3d/scene'
import type { Shape } from '../build/shape.ts'
import { type Polish, reflect } from './metal.ts'

type Dull = {
  colour: readonly [number, number, number]
  texture?: TextureSource
}
/** Polished pieces show reflections, dull ones take the light of the room, and light itself is one flat colour. */
type Finish = { polish: Polish } | { dull: Dull } | { flat: true } | { veil: TextureSource }
type Piece = {
  mesh: FigureMesh
  colors: Uint8Array
  finish: Finish
  painted?: Float32Array
}

const identity = compose({ x: 0, y: 0, z: 0 })
const rig = {
  joints: [
    {
      name: 'root',
      parent: -1,
      position3D: { x: 0, y: 0, z: 0 },
      rotation3D: { x: 0, y: 0, z: 0, w: 1 },
      scale3D: { x: 1, y: 1, z: 1 },
      inverseBind: identity,
      bind: identity,
    },
  ],
}

const byte = (value: number) => Math.round(Math.min(1, value) * 255)

function pieceOf(shape: Shape, finish: Finish): Piece {
  const places = new Map<string, number>()
  const indices = new Uint32Array(shape.length)
  const unique: Shape = []
  for (const [index, vertex] of shape.entries()) {
    const { point, normal, uv } = vertex
    const key = [point.x, point.y, point.z, normal.x, normal.y, normal.z, ...uv].map((value) => value.toFixed(4)).join()
    let place = places.get(key)
    if (place === undefined) {
      place = unique.push(vertex) - 1
      places.set(key, place)
    }
    indices[index] = place
  }
  const count = unique.length
  const colors = new Uint8Array(count * 4).fill(255)
  const mesh: FigureMesh = {
    kind: 'mesh',
    positions: new Float32Array(unique.flatMap(({ point: { x, y, z } }) => [x, y, z])),
    normals: new Float32Array(unique.flatMap(({ normal: { x, y, z } }) => [x, y, z])),
    uvs: new Float32Array(unique.flatMap(({ uv }) => uv)),
    colors,
    indices,
    joints: new Uint16Array(count * 4),
    weights: new Float32Array(count * 4).map((_, index) => (index % 4 ? 0 : 1)),
  }
  if ('dull' in finish) {
    const { colour, texture } = finish.dull
    for (let index = 0; index < count; index += 1) colors.set([...colour.map(byte), 255], index * 4)
    if (texture) mesh.texture = texture
  }
  if ('veil' in finish) Object.assign(mesh, { afterFinish: true, texture: finish.veil })
  return { mesh, colors, finish }
}

/** Painting a piece again is slow, so it waits until the reflections would have moved enough to see. */
function stale(piece: Piece, matrix: Float32Array, eye: Vector3D, light: number) {
  const away = [eye.x - matrix[12]!, eye.y - matrix[13]!, eye.z - matrix[14]!]
  const far = Math.hypot(...away)
  const now = Float32Array.from([...matrix.subarray(0, 12), ...away.map((value) => value / far), light])
  if (piece.painted?.every((value, index) => Math.abs(value - now[index]!) < (far > 5 ? 0.05 : 0.02))) return false
  piece.painted = now
  return true
}

export type Pieces = Record<string, readonly { shape: Shape; finish: Finish }[]>
type Spot = { position3D: Vector3D; rotation3D?: Quaternion; scale3D?: Vector3D } | { matrix: Matrix4 }

export type Shown = {
  /** Draws one copy of a thing. Copies that show reflections need their own `copy` name. */
  draw(id: string, copy: number, spot: Spot, light?: { glow?: number; colour?: string }): void
}

/** Gives each renderer its own copies of the pieces, made the first time each is seen. */
export function pieceBox(all: () => Pieces) {
  let shapes: Pieces | undefined
  const known = new WeakMap<object, Map<string, Piece[]>>()
  return (renderer: Renderer, eye: Vector3D, noon: number): Shown => {
    shapes ??= all()
    const made = known.get(renderer) ?? new Map<string, Piece[]>()
    known.set(renderer, made)
    const drawn = new Map<string, number>()
    return {
      draw(id, copy, spot, { glow = 0, colour } = {}) {
        // One figure drawn twice in a frame only shows once, so a repeat gets a figure of its own.
        const first = id + '-' + copy
        const again = drawn.get(first) ?? 0
        drawn.set(first, again + 1)
        const key = again ? first + '-again-' + again : first
        let pieces = made.get(key)
        if (!pieces) {
          pieces = shapes![id]!.map(({ shape, finish }) => pieceOf(shape, finish))
          made.set(key, pieces)
          for (const [index, { mesh }] of pieces.entries()) registerFigure(renderer, key + '-' + index, mesh, rig)
        }
        const matrix = 'matrix' in spot ? spot.matrix : compose(spot.position3D, spot.rotation3D, spot.scale3D)
        for (const [index, { mesh, colors, finish }] of pieces.entries()) {
          const name = key + '-' + index
          if ('polish' in finish && stale(pieces[index]!, matrix, eye, noon + glow)) {
            reflect({ ...mesh, colors }, matrix, eye, finish.polish, noon, glow)
            updateFigure(renderer, name, { colors })
          }
          drawFigure(
            renderer,
            name,
            { matrices: Array.from(matrix) },
            {
              owner: 1,
              ...('dull' in finish ? {} : { shading: 'unlit' as const }),
              ...(colour && { colour }),
            },
          )
        }
      },
    }
  }
}
