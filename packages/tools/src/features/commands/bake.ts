import { z } from 'zod'
import { fail, ok } from '../../lib/result.ts'
import { gate } from './check.ts'
import type { Io } from '../command-packs/types.ts'
export const bake = {
  summary: 'Bake figures and splat models beside their source files. Use automata bake hero for one figure.',
  input: z.object({ id: z.string().min(1).optional().describe('Bake only this figure or model.') }),
  async run(input: { id?: string | undefined }, io: Io) {
    const { problems } = await gate(io.cwd, { ...input, say: io.say })
    return problems.length ? fail(problems) : ok(null)
  },
}
