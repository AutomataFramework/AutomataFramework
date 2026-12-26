import { field } from '@automataframework/core'
import { z } from 'zod'
const identifier = z.string().min(1)
const byId = z.strictObject({ id: identifier })
export const actions = {
  'goals.complete': byId,
  objective: z.strictObject({
    goal: field(identifier, { label: 'Goal' }),
    status: field(z.enum(['open', 'done', 'closed']), { label: 'Status' }),
  }),
}
