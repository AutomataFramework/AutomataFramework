import type { MapFloor } from './geometry.ts'

type Span = { id: string; low: number; high: number }
/** Items that share vertical space and the height band that selects them. */
export type FloorBand<Item> = Pick<MapFloor, 'id' | 'from' | 'to'> & { items: Item[] }

/**
 * Groups overlapping spans from the lowest floor upwards, breaking height ties by id.
 * @param items - Sectors or polygons with their lower and upper heights.
 */
export function sliceFloors<Item extends Span>(items: readonly Item[]): FloorBand<Item>[] {
  const sorted = items.toSorted((one, two) => one.low - two.low || (one.id < two.id ? -1 : one.id > two.id ? 1 : 0))
  const floors: FloorBand<Item>[] = []
  let top = -Infinity
  for (const item of sorted) {
    let floor = floors.at(-1)
    if (!floor || item.low >= top) {
      if (floor) floor.to = item.low
      floor = { id: 'floor-' + (floors.length + 1), from: item.low, to: Infinity, items: [] }
      floors.push(floor)
      top = item.high
    }
    floor.items.push(item)
    top = Math.min(top, item.high)
  }
  return floors
}

/**
 * Selects a floor by height, using the nearest end floor outside the bands.
 * @param floors - Height bands ordered from lowest to highest.
 * @param height - Player height, or undefined to select the lowest floor.
 */
export function floorAt<Floor extends Pick<MapFloor, 'from' | 'to'>>(
  floors: readonly Floor[],
  height?: number,
): Floor | undefined {
  if (height === undefined || !floors.length || height < floors[0]!.from) return floors[0]
  if (height >= floors.at(-1)!.to) return floors.at(-1)
  return floors.find((floor) => height >= floor.from && height < floor.to)
}
