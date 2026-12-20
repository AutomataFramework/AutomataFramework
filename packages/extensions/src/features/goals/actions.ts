import { z } from 'zod'
const identifier = z.string().min(1)
const byId = z.strictObject({ id: identifier })
export const actions = {
  'goals.complete': byId,
}
