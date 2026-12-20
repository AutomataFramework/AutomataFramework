import { z } from 'zod'
const amount = z.strictObject({ amount: z.int().positive().describe('a whole number of 1 or more') })
const point = z.strictObject({ x: z.number(), y: z.number() })
const none = z.strictObject({})
export const actions = {
  'life.hurt': amount.extend({ from2D: point.optional().describe('a direction with numbers for "x" and "y"') }),
  'life.heal': amount,
  'life.kill': none,
}
