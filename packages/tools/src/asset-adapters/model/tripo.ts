import { multipart, type RequestJson } from './request.ts'
import { modelAdapter, type Step } from './task.ts'

const prices = {
  asOf: '2026-12-31',
  docs: 'https://developers.tripo3d.ai/en/pricing',
  texturedCents: 40,
  smartRemeshCents: 30,
  rigCents: 25,
}

async function submit(request: RequestJson, type: string, body: object) {
  const result = await request<{ data?: { task_id: string } }>('task', { type, ...body })
  if (!result.data?.task_id) throw Error('Tripo rejected the task.')
  return result.data.task_id
}

function processModel(type: string, cents: number, fields: object): Step {
  return {
    type,
    cents,
    submit: (request, original_model_task_id) => submit(request, type, { original_model_task_id, ...fields }),
  }
}

export const tripo = modelAdapter({
  name: 'tripo',
  label: 'Tripo',
  host: 'api.tripo3d.ai',
  path: '/v2/openapi/',
  key: 'TRIPO_API_KEY',
  plan(brief, options) {
    const model = options.model ?? 'v3.5-20261108'
    const { seed, inputs } = options
    const triangles = options.remesh ?? brief.budget.triangles
    const steps: Step[] = [
      {
        cents: prices.texturedCents,
        async submit(request) {
          const settings = { model_version: model, model_seed: seed, texture_seed: seed, texture: true }
          if (!inputs.length)
            return submit(request, 'text_to_model', { ...settings, prompt: brief.prompt, image_seed: seed })
          const upload = await request<{ data?: { image_token: string } }>(
            'upload',
            multipart({}, 'file', inputs.slice(0, 1)),
          )
          if (!upload.data?.image_token) throw Error('Tripo rejected the image.')
          const file = { type: 'image', file_token: upload.data.image_token }
          return submit(request, 'image_to_model', { ...settings, file })
        },
      },
    ]
    if (triangles)
      steps.push(
        processModel('highpoly_to_lowpoly', prices.smartRemeshCents, {
          model_version: 'P-v2.0-20251225',
          face_limit: triangles,
          quad: false,
        }),
      )
    if (options.rig) steps.push(processModel('animate_rig', prices.rigCents, { out_format: 'glb' }))
    return { model, steps }
  },
  async poll(request, task, expected) {
    const { data } = await request<{
      data?: { type?: string; status: string; output?: { model?: string; pbr_model?: string; base_model?: string } }
    }>('task/' + encodeURIComponent(task))
    if (data?.status === 'queued' || data?.status === 'running') return
    if (data?.status !== 'success') throw Error('Tripo task failed or was canceled.')
    if (expected && data.type !== expected)
      throw Error('Tripo has not completed the requested steps. Use --again to restart.')
    const url = data.output?.pbr_model ?? data.output?.model ?? data.output?.base_model
    if (!url) throw Error('Tripo returned no GLB.')
    return url
  },
})
