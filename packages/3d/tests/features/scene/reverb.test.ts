import { expect, test } from 'bun:test'
import { sectorsSchema, type Sector, type SectorsPlan } from '../../../src/scene/sectors/sectors.ts'

test('a sector can name a reverb impulse without changing existing plans', () => {
  const sector: Sector = {
    id: 'hall',
    region: 'house',
    use: 'interior',
    walkable: true,
    loop2D: [
      [0, 0],
      [4, 0],
      [0, 4],
    ],
    floor: 0,
    ceiling: 3,
    surfaces: { floor: { material: 'stone' }, walls: { material: 'stone' } },
  }
  const plan: SectorsPlan = {
    kind: 'sectors3D',
    format: 1,
    id: 'house',
    seed: 1,
    start: 'hall',
    reach: [],
    openings: [],
    sectors: [sector],
  }
  expect(sectorsSchema.parse(plan)).toStrictEqual(plan)
  const room = (reverb: string) => ({ ...plan, sectors: [{ ...sector, reverb }] })
  expect(sectorsSchema.parse(room('stone-hall'))).toStrictEqual(room('stone-hall'))
  expect(sectorsSchema.safeParse(room('')).success).toBe(false)
})
