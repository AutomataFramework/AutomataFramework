import { z } from 'zod'
const identifier = z.string().min(1)
const destination = z.strictObject({ map: identifier, place: identifier })
const coordinate = z.number().describe('a number')
const point = z.strictObject({ map: identifier, x: coordinate, y: coordinate })
export const actions = {
  'map.find': destination,
  'map.travel': destination,
  'map.pin': point,
  'map.waypoint': point,
  'map.unwaypoint': z.strictObject({ map: identifier }),
  'map.unpin': z.strictObject({ map: identifier, slot: z.int().min(0).max(7).describe('a whole number from 0 to 7') }),
}
