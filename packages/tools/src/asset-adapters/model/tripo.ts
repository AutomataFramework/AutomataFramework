import { multipart, type RequestJson } from './request.ts'
import { modelAdapter, type Step } from './task.ts'

const prices = {
  asOf: '2026-12-31',
  docs: 'https://developers.tripo3d.ai/en/pricing',
  texturedCents: 40,
  smartRemeshCents: 30,
  rigCents: 25,
}

async function submit(request: RequestJson, path: string, body: object) {
  const result = await request<{ data?: { task_id: string } }>(path, body)
  if (!result.data?.task_id) throw Error('Tripo rejected the task.')
  return result.data.task_id
}

export const tripo = modelAdapter({
  name: 'tripo',
  label: 'Tripo',
  host: 'openapi.tripo3d.ai',
  path: '/v3/',
  key: 'TRIPO_API_KEY',
  plan(brief, options) {
    const model = options.model ?? 'v3.5-20261108'
    const { seed, inputs } = options
    const triangles = options.remesh ?? brief.budget.triangles
    const steps: Step[] = [
      {
        cents: prices.texturedCents,
        async submit(request) {
          const settings = { model, model_seed: seed, texture_seed: seed, texture: true }
          if (!inputs.length)
            return submit(request, 'generation/text-to-model', { ...settings, prompt: brief.prompt, image_seed: seed })
          const upload = await request<{ data?: { file_token: string } }>(
            'files',
            multipart({}, 'file', inputs.slice(0, 1)),
          )
          if (!upload.data?.file_token) throw Error('Tripo rejected the image.')
          return submit(request, 'generation/image-to-model', { ...settings, input: upload.data.file_token })
        },
      },
    ]
    if (triangles)
      steps.push({
        type: 'highpoly_to_lowpoly',
        cents: prices.smartRemeshCents,
        submit: (request, input) =>
          submit(request, 'mesh/decimate', { input, model: 'v2.0', face_limit: triangles, quad: false }),
      })
    if (options.rig)
      steps.push({
        type: 'animate_rig',
        cents: prices.rigCents,
        submit: (request, input) => submit(request, 'animations/rig', { input, out_format: 'glb' }),
      })
    return { model, steps }
  },
  async poll(request, task, expected) {
    const { data } = await request<{
      data?: { type?: string; status: string; output?: { model_url?: string } }
    }>('tasks/' + encodeURIComponent(task))
    if (data?.status === 'queued' || data?.status === 'running') return
    if (data?.status !== 'success') throw Error('Tripo task failed or was canceled.')
    if (expected && data.type !== expected)
      throw Error('Tripo has not completed the requested steps. Use --again to restart.')
    const url = data.output?.model_url
    if (!url) throw Error('Tripo returned no GLB.')
    return url
  },
})
