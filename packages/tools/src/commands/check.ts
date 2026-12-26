import { ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'
import { inspectProject } from '../project/check.ts'
import { exportTools } from '../targets/targets.ts'
import { checkInput, type CheckInput } from '../lib/check-input.ts'

export const check = {
  summary: 'Look for mistakes in the game before it goes anywhere.',
  input: checkInput,
  async run(input: CheckInput, io: Io) {
    const result = await inspectProject(input, io, [exportTools])
    return result.ok ? ok(result.value.report) : result
  },
}
