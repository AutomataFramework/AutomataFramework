import { expect, test } from 'bun:test'
import { lantern, lookLamps, packLamps } from '../../../src/light/lamps.ts'
import { picturedLamps, pictureRows } from '../../../src/light/spots/pictures.ts'
import { pictureInputs, pictureLimit } from '../../../src/shaders/spots/layout.ts'
import { lightLength } from '../../../src/shaders/physical/frame/layout.ts'

test('pictures use a separate 256 byte block keyed by the ranked lamp cut', () => {
  const origin = { x: 0, y: 0, z: 0 }
  const source = lantern(origin, 'none', 100, 10)
  const lamps = Array.from({ length: 21 }, (_, index) => ({
    ...source,
    position3D: { ...origin, x: index },
    id: 'lamp-' + index,
    ...(index === 0 || index === 10
      ? {}
      : {
          axis3D: { x: 0, y: -1, z: 0 },
          cone: { inner: 0.9, outer: 0.6 },
          profile: [1, 0],
          cookie: [[0, 1]],
        }),
  }))
  const frame = { lighting: 'physical' as const, limit: 19, focus: origin, time: 0, lessMotion: false }
  const ranked = lookLamps([], [], frame, lamps.toReversed()).lamps
  const { entries, dropped } = picturedLamps(ranked, frame.limit)
  const rows = new Float32Array(pictureLimit * 4)
  pictureRows(entries, rows)
  expect(pictureInputs[0]).toEqual({ name: 'lampPictures', type: 'vec4', length: 16, feature: 'LAMP_PICTURES' })
  expect(rows.byteLength).toBe(256)
  expect(lightLength(240) * 16).toBe(16208)
  expect(Array.from(rows.subarray(0, 4))).toEqual([2, 1, 1, 65537])
  expect(Array.from(rows.subarray(-4))).toEqual([18, 16, 16, 65537])
  expect(dropped).toEqual(['lamp-18'])
  const data = new Float32Array(ranked.length * 16)
  packLamps(ranked, data, (lamp) => lamp.power.physical)
  for (const index of ranked.keys())
    expect(Array.from(data.subarray(index * 16 + 14, index * 16 + 16), (value) => value + 0)).toEqual([0, 0])
  pictureRows([], rows)
  expect(rows.every((value) => value === 0)).toBe(true)
})
