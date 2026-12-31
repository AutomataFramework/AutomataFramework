import { expect, spyOn, test } from 'bun:test'
import { createPathMap, type PathsFile } from '../../../src/entries/paths.ts'
import { createRoute, objective } from '../../../src/ui-map/drawing/route.ts'

function grid(...rows: string[]): PathsFile {
  return { kind: 'paths', format: 2, id: 'roads', grid: { cellSize: 10, diagonals: false, rows } }
}
const player = { x: 3, y: 4 }
const target = { x: 27, y: 2 }

test('a waypoint takes priority over the tracked goal and ignores other live markers', () => {
  const markers = [{ kind: 'goal' as const, position2D: target }]
  expect(objective(player, markers)).toBe(player)
  expect(objective(null, markers)).toBe(target)
  expect(objective(null, [{ kind: 'waypoint', position2D: player }])).toBeUndefined()
})

test('the route follows open cells around a wall and updates endpoints without another search', () => {
  const file = grid('.#.', '...')
  const paths = createPathMap(file)
  const search = spyOn(paths, 'route')
  const route = createRoute(file, () => paths)
  const detour = [
    { x: 5, y: 5 },
    { x: 5, y: 15 },
    { x: 15, y: 15 },
    { x: 25, y: 15 },
    { x: 25, y: 5 },
  ]
  expect(route(player, target)).toEqual([player, ...detour, target])
  const moved = { x: 6, y: 3 }
  expect(route(moved, { ...target })).toEqual([moved, ...detour, target])
  expect(search).toHaveBeenCalledTimes(1)
  expect(route(detour[1]!, target)).toEqual([detour[1]!, ...detour.slice(1), target])
  expect(search).toHaveBeenCalledTimes(2)
  expect(route(detour[1]!, player)).toEqual([detour[1]!, detour[1]!, detour[0]!, player])
  expect(search).toHaveBeenCalledTimes(3)
})

test('missing, empty and disconnected paths fall back to one straight segment', () => {
  for (const file of [undefined, grid('###'), grid('.#.')])
    expect(createRoute(file)(player, target)).toEqual([player, target])
})
