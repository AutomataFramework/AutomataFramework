import { z } from 'zod'
const identifier = z.string().min(1)
const destination = z.strictObject({ map: identifier, place: identifier })
const point = z.strictObject({ x: z.number().describe('a number'), y: z.number().describe('a number') })
export const actions = {
  'map.find': destination,
  'map.travel': destination,
  'map.pin': point.extend({ map: identifier }),
  'map.unpin': z.strictObject({ map: identifier, slot: z.int().min(0).max(7).describe('a whole number from 0 to 7') }),
}
