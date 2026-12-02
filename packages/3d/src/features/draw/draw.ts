import type { Level } from '@automataframework/core'
import { type Quat, type Vec3, aboutZ, compose } from '../../lib/matrix.ts'
import { live, nextPiece, type Piece, type Shape } from '../renderer/renderer.ts'
import { box, capsule, plane } from './shapes.ts'

const still: Quat = [0, 0, 0, 1]

/** `#rgb` or `#rrggbb` as three numbers from 0 to 1. */
function colorOf(text: string): [number, number, number] {
  const hex = text.replace('#', '')
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.padEnd(6, '0')
  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) / 255) as [number, number, number]
}

/** Puts one piece where it goes; its matrix is made again only when where, how turned or how big has changed. */
function place(shape: Shape, at: Vec3, turn: Quat, size: Vec3, color: string, dither: number): Piece {
  const piece = nextPiece(shape)
  const made = `${at.join()};${turn.join()};${size.join()}`
  const values = piece.uniforms.uniforms as { uModel: Float32Array; uPaint: Float32Array; uDither: number }
  const paint = colorOf(color)
  // The paint is kept as 32-bit numbers, so it is compared as them.
  const repainted = paint.some((value, index) => values.uPaint[index] !== Math.fround(value))
  const changed = made !== piece.made || values.uDither !== dither || repainted
  if (made !== piece.made) {
    compose(values.uModel, at, turn, size)
    piece.made = made
  }
  if (changed) {
    values.uPaint.set([...paint, 1])
    values.uDither = dither
    piece.uniforms.update()
  }
  return piece
}

// A piece the camera cuts away shows through a fine dither, so the player behind it stays in sight.
const cutDither = 0.62
const ditherOf = (id: string | undefined): number => (id !== undefined && live().cut.has(id) ? cutDither : 0)

/**
 * A box centred on `at`, `size` big each way. A level piece passes its `id`, so the camera can cut it away; `rise`
 * tips it into a ramp that climbs that far over its length.
 */
export function drawBox(at: Vec3, size: Vec3, color = '#9aa5b1', options: { id?: string; rise?: number } = {}): void {
  const turn = options.rise ? aboutZ(Math.atan2(options.rise, size[0])) : still
  place(box, at, turn, size, color, ditherOf(options.id))
}

/** A flat square on the ground, centred on `at`, `width` by `depth`. */
export const drawPlane = (at: Vec3, width: number, depth: number, color = '#5b6770'): void =>
  void place(plane, at, still, [width, 1, depth], color, 0)

/** The player's stand-in: a capsule with its feet at `at`, see-through when the camera is right behind it. */
export const drawPlayer = (at: Vec3, color = '#e85d75'): void =>
  void place(capsule, at, still, [0.7, 1.8, 0.7], color, live().seeThrough)

/** A glTF model the stage loaded (listed as a level prop), with its own colours, at `at` and `scale` times its size. */
export function drawModel(path: string, at: Vec3, scale = 1, id?: string): void {
  const shape = live().models.get(path)
  if (!shape) throw new Error(`The model ${path} is not loaded. List it as a prop in the level file.`)
  place(shape, at, still, [scale, scale, scale], '#ffffff', ditherOf(id))
}

/** Every box, ramp and prop of a level, with the camera's cut-away. */
export function drawLevel(level: Level): void {
  for (const one of level.boxes) drawBox(one.at, one.size, one.color, { id: one.id })
  for (const one of level.ramps) drawBox(one.at, one.size, one.color, { id: one.id, rise: one.rise })
  for (const one of level.props) drawModel(one.model, one.at, one.scale, one.id)
}
