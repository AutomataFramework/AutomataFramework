import { z } from 'zod'
const identifier = z.string().min(1)
export const actions = {
  'paths.block': z.strictObject({ id: identifier, closed: z.boolean().describe('true or false') }),
}
