import { clamp } from '@automataframework/core'
import { defineAssetAdapter, type AdapterContext, type AssetBrief, type GenerateOptions } from '../contract/contract.ts'
import { requestAudio, loopPrompt } from './request.ts'
import { audioResult } from './result.ts'

const prices = { asOf: '2026-12-31', url: 'https://platform.stability.ai/pricing', perGeneration: 0.08 }
const base = 'https://api.stability.ai/v2beta/audio/'
const key = 'STABILITY_API_KEY'

function estimateCost(_: AssetBrief, __: GenerateOptions, context: Pick<AdapterContext, 'setting'>) {
  const override = context.setting('perCallUsd')
  return typeof override === 'number' ? override : prices.perGeneration
}

// FormData picks a random boundary. Choose one absent from every field for reproducible submissions.
function multipart(fields: Record<string, string | number>) {
  let boundary = 'automata-audio'
  while (Object.values(fields).some((value) => String(value).includes(boundary))) boundary += '-'
  const parts = Object.entries(fields).map(
    ([name, value]) =>
      '--' + boundary + '\r\nContent-Disposition: form-data; name="' + name + '"\r\n\r\n' + value + '\r\n',
  )
  return { body: parts.join('') + '--' + boundary + '--\r\n', type: 'multipart/form-data; boundary=' + boundary }
}

async function result(context: AdapterContext, headers: HeadersInit, id: string, attempt = 1): Promise<Response> {
  context.signal.throwIfAborted()
  if (attempt > 240) throw Error('Stable Audio is still processing. Run generate again to resume.')
  await context.wait(5000)
  const response = await requestAudio(context, base + 'results/' + encodeURIComponent(id), { headers })
  return response.status === 202 ? result(context, headers, id, attempt + 1) : response
}

export const stableAudio = defineAssetAdapter({
  name: 'stable-audio',
  label: 'Stable Audio',
  capabilities: ['music', 'sound'],
  authMode: 'api-key',
  source: 'generated',
  hosts: ['api.stability.ai'],
  secrets: [key],
  estimateCost,
  async generate(brief, options, context) {
    if (brief.capability === 'sound' && brief.outputs[0]?.class !== 'ambience')
      throw Error('Stable Audio supports only ambience for sound. Choose synth or elevenlabs for effects.')
    const model = options.model ?? 'stable-audio-3'
    const cost = estimateCost(brief, options, context)
    const headers = { authorization: 'Bearer ' + context.secret(key), accept: 'audio/*' }
    const { seed, resume } = options
    if (resume) return deliver(await result(context, headers, resume))
    const seconds = brief.request.seconds ?? Number(brief.size.seconds ?? 30)
    if (!Number.isFinite(seconds)) throw Error('Choose a numeric duration for Stable Audio.')
    const { body, type } = multipart({
      model,
      prompt: loopPrompt(brief),
      duration: clamp(Math.round(seconds), 1, 380),
      seed: (seed % 4294967294) + 1,
      output_format: 'wav',
    })
    const response = await requestAudio(
      context,
      base + 'stable-audio/text-to-audio',
      { method: 'POST', headers: { ...headers, 'content-type': type }, body },
      cost,
    )
    if (response.status !== 202 && !response.headers.get('content-type')?.includes('application/json'))
      return deliver(response)
    const task: unknown = await response.json()
    if (
      !task ||
      typeof task !== 'object' ||
      !('id' in task) ||
      typeof task.id !== 'string' ||
      !/^[\w-]+$/.test(task.id)
    )
      throw Error('Stable Audio did not return a generation ID.')
    context.checkpoint(task.id)
    return deliver(await result(context, headers, task.id))

    async function deliver(audio: Response) {
      return audioResult(brief, seed, new Uint8Array(await audio.arrayBuffer()), 'Stable Audio', model, cost)
    }
  },
})
