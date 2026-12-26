import { z } from 'zod'

export const checkInput = z.object({
  target: z.string().min(1).optional().describe('Check budgets for this export target only.'),
  graph: z.boolean().optional().describe('Print the reference graph as JSON.'),
  fix: z
    .boolean()
    .optional()
    .describe('Put back any skill that was changed or is missing, and record which traits need others.'),
  write: z
    .boolean()
    .optional()
    .describe('Save every content file in the newest format and the standard form, each with its uid.'),
})
export type CheckInput = z.output<typeof checkInput>
