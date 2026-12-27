import { type ContentKind, type ResourceUID, type Vector2D, type Rectangle, kind } from '@automataframework/core'
import { fileSchema, idShape, list, note, position2D, record } from './schema.ts'

/** Places the 2D view at a position and zoom. */
export type Camera2D = { position2D: Vector2D; zoom: number }
/** Stores default zoom, tracking rules and shots for a 2D camera. */
export type Cameras2D = {
  format: 1
  id: string
  uid?: ResourceUID
  kind: 'cameras2D'
  zoom: number
  follow: { target: string; stillArea?: { width: number; height: number }; smoothTicks: number }
  limits?: Rectangle
  shots: readonly (Camera2D & { id: string })[]
}

const zoom = { type: 'number', exclusiveMinimum: 0, ...note({ label: 'Zoom', unitless: 'Magnification' }) }
const size = {
  width: { type: 'number', minimum: 0, ...note({ label: 'Width', unit: 'pixel' }) },
  height: { type: 'number', minimum: 0, ...note({ label: 'Height', unit: 'pixel' }) },
}
const schema = fileSchema<Cameras2D>(
  'cameras2D',
  {
    zoom,
    follow: record(
      {
        target: { type: 'string', minLength: 1, ...note({ label: 'Follow' }) },
        stillArea: record(size),
        smoothTicks: { type: 'integer', minimum: 0, ...note({ label: 'Smoothing', unit: 'tick' }) },
      },
      ['target', 'smoothTicks'],
    ),
    limits: record({
      left: { type: 'number', ...note({ label: 'Left', unit: 'pixel' }) },
      top: { type: 'number', ...note({ label: 'Top', unit: 'pixel' }) },
      ...size,
    }),
    shots: list(record({ id: idShape, position2D, zoom })),
  },
  ['zoom', 'follow', 'shots'],
).refine(({ shots }) => new Set(shots.map((shot) => shot.id)).size === shots.length, 'Give each shot a different id.')

/** Validates 2D camera content files. */
export const cameras2D: ContentKind<Cameras2D> = kind({
  name: 'cameras2D',
  format: 1,
  path: 'content/{id}.json',
  schema,
})
