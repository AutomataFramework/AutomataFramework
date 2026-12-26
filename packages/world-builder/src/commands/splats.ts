import { parseJson, type Result } from '@automataframework/core'
import { z } from 'zod'
import { outputWriter, withSectorPlans } from '../environment/build.ts'
import { ScatterError, scatterSplats3D } from '../surfaces/scatter.ts'

const input = z.object({ id: z.string().optional().describe('The sector plan to scatter.') })
export const splatsScatter = {
  name: 'splats scatter',
  tool: 'splats_scatter',
  summary: 'Scatter foliage, growth, clouds, mist and vistas in sector plans.',
  input,
  async run({ id }: z.infer<typeof input>, io: { cwd: string; say(line: string): void }): Promise<Result<string[]>> {
    const result = withSectorPlans(io.cwd, id, ({ entry, plan, bytes }) => {
      const parsed = parseJson(bytes.toString())
      if (!plan.splats?.length) return { ok: true, value: [] }
      const scatter = scatterSplats3D(plan, plan)
      const files = []
      for (const [index, item] of plan.splats.entries()) {
        try {
          files.push({ name: item.id + '.splat.glb', data: scatter(item) })
        } catch (error) {
          if (!(error instanceof ScatterError)) throw error
          return {
            ok: false,
            problems: [
              {
                file: entry.path,
                line: parsed.ok ? parsed.lineOf(['splats', index, 'on']) : 1,
                message: 'Cannot scatter ' + item.id + '.',
                fix: error.message,
              },
            ],
          }
        }
      }
      const save = outputWriter(io.cwd, plan.id)
      return { ok: true, value: files.map(({ name, data }) => save(name, data).path) }
    })
    if (result.ok) io.say(result.value.length ? 'Wrote ' + result.value.join(', ') + '.' : 'No splats to scatter.')
    return result
  },
}
