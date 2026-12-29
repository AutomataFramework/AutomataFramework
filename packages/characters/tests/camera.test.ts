import { readFileSync } from 'node:fs'
import { expect, test } from 'bun:test'
import { cameraMesh } from '../../3d/tests/lib/camera-mesh.ts'
import { checked } from '../../3d/tests/lib/figure-fixture.ts'
import { appearance, authorFigure } from '../src/author.ts'
import { files } from './files.ts'

async function dressed(id: string, hat = false) {
  const source = new URL('./fixtures/author/' + id + '.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(source, 'utf8')))
  if (hat) {
    const outfit = new URL('./fixtures/outfits/separates.json', import.meta.url)
    const { garments } = JSON.parse(readFileSync(outfit, 'utf8'))
    recipe.outfit.push(garments.find((part: { slot: string }) => part.slot === 'hat'))
  }
  const { bytes } = checked(await authorFigure(recipe.base, recipe, files))
  return cameraMesh(id, bytes)
}

for (const id of ['keeper', 'watchman']) {
  test(
    id + ' hides hair and fitted headwear until the near plane clears the whole head',
    async () => {
      const mesh = await dressed(id, true)
      expect(mesh.parts.some((part) => part.regions?.[0] === 5)).toBe(true)
      expect(
        mesh.parts.some((part) => (part.regions?.[0] ?? 0) >= 17 && part.points.every((_, i) => part.onHead(i))),
      ).toBe(true)
      mesh.pullBack()
    },
    60000,
  )
}

test('Keeper clears the collar and coat front throughout a hard landing', async () => {
  const mesh = await dressed('keeper')
  mesh.pullBack()
  const coat = mesh.parts.find((part) => part.regions?.[0] === 20)!
  const peak = Math.max(...coat.points.map((point) => point.y))
  expect(peak).toBeCloseTo(1.428, 3)
  expect(mesh.target.collarHeight).toBeCloseTo(peak, 5)
  for (const pitch of [0, -55, -80]) {
    for (const landing of [false, true]) {
      const { eye } = mesh.gaze(pitch, landing)
      expect(eye.y - peak).toBeGreaterThanOrEqual(0.02 - 1e-7)
      const front = Math.max(
        ...coat.points.filter((point) => point.y > peak - 0.075 && Math.abs(point.x) < 0.08).map((point) => point.z),
      )
      expect(eye.z).toBeGreaterThan(front)
    }
  }
  expect(mesh.gaze(0, true).dip).toBeCloseTo(-0.053, 3)
}, 60000)
