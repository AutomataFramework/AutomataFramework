import { imageType, type RequestJson } from './request.ts'
import { modelAdapter, type Step } from './task.ts'

const prices = {
  asOf: '2026-12-31',
  docs: 'https://docs.meshy.ai/en/api/pricing',
  // Pro monthly plan at https://www.meshy.ai/pricing costs $20 for 1,000 credits.
  centsPerCredit: 2,
  textured: 30,
  remesh: 5,
  rig: 5,
}
function step(path: string, credits: number, input: (previous: string) => object): Step {
  return {
    ...(path === 'rigging' && { type: 'rig' }),
    ...(path === 'remesh' && { type: 'remesh' }),
    cents: credits * prices.centsPerCredit,
    async submit(request: RequestJson, previous) {
      const task = await request<{ id: string }>(path, input(previous))
      return task.id
    },
  }
}

export const meshy = modelAdapter({
  name: 'meshy',
  label: 'Meshy',
  host: 'api.meshy.ai',
  path: '/openapi/v2/',
  key: 'MESHY_API_KEY',
  plan(brief, options) {
    const model = options.model ?? 'meshy-7.5'
    const image = options.inputs[0]
    const triangles = options.remesh ?? brief.budget.triangles
    const steps = [
      step(image ? 'image-to-3d' : 'text-to-3d', prices.textured, () => ({
        ai_model: model,
        should_texture: true,
        texture_model: 'meshy-7',
        target_formats: ['glb'],
        ...(image
          ? { image_url: 'data:image/' + imageType(image) + ';base64,' + Buffer.from(image.bytes).toString('base64') }
          : { prompt: brief.prompt }),
      })),
    ]
    if (triangles)
      steps.push(
        step('remesh', prices.remesh, (input_task_id) => ({
          input_task_id,
          target_polycount: triangles,
          topology: 'triangle',
          target_formats: ['glb'],
        })),
      )
    if (options.rig) steps.push(step('rigging', prices.rig, (input_task_id) => ({ input_task_id })))
    return { model, steps }
  },
  async poll(request, task, expected) {
    const { status, output, type } = await request<{
      type?: string
      status: string
      output?: { model_urls?: { glb: string }; rigged_character_glb_url?: string }
    }>('tasks/' + encodeURIComponent(task))
    if (status === 'PENDING' || status === 'IN_PROGRESS') return
    if (status !== 'SUCCEEDED') throw Error('Meshy task failed or was canceled.')
    if (expected && type !== expected)
      throw Error('Meshy has not completed the requested steps. Use --again to restart.')
    const url = output?.rigged_character_glb_url ?? output?.model_urls?.glb
    if (!url) throw Error('Meshy returned no GLB.')
    return url
  },
})
