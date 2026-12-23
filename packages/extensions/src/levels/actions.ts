import { z } from 'zod'
const identifier = z.string().min(1)
const none = z.strictObject({})
export const actions = {
  'levels.change': z.strictObject({ to: identifier, arrive: identifier }),
  'levels.checkpoint': none,
  'signs.show': z.strictObject({
    words: identifier,
    ticks: z.int().positive().optional().describe('a whole number of 1 or more'),
  }),
}
