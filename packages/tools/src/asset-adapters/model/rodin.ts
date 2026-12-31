import type { Problem } from '@automataframework/core'
import { multipart } from './request.ts'
import { modelAdapter, type Step } from './task.ts'

const prices = {
  asOf: '2026-12-31',
  docs: 'https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5',
  // https://hyper3d.ai/pricing lists direct credits at $1.50 each.
  centsPerCredit: 150,
  generation: 0.5,
  extremeHigh: 0.5,
}

const activeOrDone = new Set(['Created', 'Waiting', 'Generating', 'Done'])

export const rodin = modelAdapter({
  name: 'rodin',
  label: 'Rodin',
  host: 'api.hyper3d.com',
  path: '/api/v2/',
  key: 'RODIN_API_KEY',
  plan(brief, options) {
    if (options.rig) {
      const problem: Problem = {
        file: '',
        line: 0,
        message: 'Rodin does not support --rig.',
        fix: 'Use Meshy or Tripo.',
      }
      throw Object.assign(Error(problem.message), problem)
    }
    const model = options.model ?? 'Gen-2.5-Medium'
    const triangles = options.remesh ?? brief.budget.triangles
    const credits = prices.generation + (model === 'Gen-2.5-Extreme-High' ? prices.extremeHigh : 0)
    const generation: Step = {
      cents: credits * prices.centsPerCredit,
      async submit(request) {
        const fields = {
          prompt: brief.prompt,
          tier: model,
          mesh_mode: 'Raw',
          geometry_file_format: 'glb',
          seed: options.seed % 65536,
          ...(triangles && { quality_override: triangles }),
        }
        const result = await request<{ uuid: string; jobs?: { subscription_key: string } }>(
          'rodin',
          multipart(fields, 'images', options.inputs),
        )
        if (!result.uuid || !result.jobs?.subscription_key) throw Error('Rodin rejected the task.')
        return JSON.stringify([result.uuid, result.jobs.subscription_key])
      },
    }
    return { model, steps: [generation] }
  },
  async poll(request, task) {
    const [task_uuid, subscription_key] = JSON.parse(task) as [string, string]
    const { jobs } = await request<{ jobs?: { status: string }[] }>('status', { subscription_key })
    if (!jobs?.length || jobs.some((job) => !activeOrDone.has(job.status))) throw Error('Rodin task failed.')
    if (jobs.some((job) => job.status !== 'Done')) return
    const { list } = await request<{ list?: { name: string; url: string }[] }>('download', { task_uuid })
    const file = list?.find((item) => item.name.toLowerCase().endsWith('.glb'))
    if (!file?.url) throw Error('Rodin returned no GLB.')
    return file.url
  },
})
