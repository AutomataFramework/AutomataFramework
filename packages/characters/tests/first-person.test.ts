import { expect, test } from 'bun:test'
import { firstPersonHiddenRegions } from '@automataframework/3d/scene'
import { headRegion } from '../src/face/regions.ts'

test('first person hides the baked skull, face, eyes, mouth and brows', () => {
  const landmarks = { centre: 0, nose: 0, eye: 40, mouth: -40 }
  const region = (x: number, y: number, z = 0.06) => headRegion(new Float32Array([x, y, z]), 0, landmarks)
  expect([...firstPersonHiddenRegions]).toEqual([
    region(0, 0, 0),
    region(0, 0),
    region(0.03, 0.04),
    region(0, -0.04),
    region(0.03, 0.067),
  ])
})
