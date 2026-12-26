import type { Io } from '../lib/command-types.ts'
import { ok } from '../lib/result.ts'
import { checkInput, inspectProject } from '../project/check.ts'
import { exportTools } from '../targets/targets.ts'

export const check = {
  summary: 'Look for mistakes in the game before it goes anywhere.',
  input: checkInput,
  async run(input: { graph?: boolean | undefined; fix?: boolean | undefined; write?: boolean | undefined }, io: Io) {
    const result = await inspectProject(input, io, [exportTools])
    return result.ok ? ok(result.value.report) : result
  },
}
