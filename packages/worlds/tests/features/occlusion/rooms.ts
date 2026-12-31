import { buildWorld, compileSectors, type SectorsPlan } from '../../../../world-builder/src/index.ts'
import example from '../../../../../docs/examples/sectors3D.json' with { type: 'json' }

export function rooms(closed = true) {
  const plan = structuredClone(example) as SectorsPlan
  const hall = plan.sectors[1]!
  hall.floorSlope2D = [0, 0.125]
  hall.ceilingSlope2D = [0, -0.125]
  plan.sectors.push({
    ...hall,
    id: 'store',
    loop2D: [
      [0, 10],
      [8, 10],
      [7, 15],
      [0, 14],
    ],
    floor: 0.5,
    ceiling: 3.5,
    floorSlope2D: [0, 0],
    ceilingSlope2D: [0, 0],
  })
  plan.openings.push({
    id: 'panel',
    kind: 'partition',
    from: 'hall',
    to: 'store',
    a2D: [4, 10],
    b2D: [1, 10],
    height: 2,
  })
  const result = compileSectors(plan)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return buildWorld(result.value, closed ? ['door'] : [])
}
