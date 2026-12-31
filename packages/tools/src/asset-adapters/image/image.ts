import { readPngChunks } from '@automataframework/core'
import type { AdapterContext, AssetAdapter, AssetBrief, GenerateOptions } from '../contract/contract.ts'

type ImageProvider = {
  name: string
  label: string
  host: string
  secret: string
  defaultModel: string
  headers(key: string): Record<string, string>
  request(brief: AssetBrief, model: string): { path: string; body: object; price: number | undefined }
  result: [collection: string, field: string]
}

async function post(context: AdapterContext, label: string, request: Request, attempt = 1): Promise<Response> {
  context.signal.throwIfAborted()
  try {
    return await context.http(request.clone())
  } catch (error) {
    const prefix = label + ' answered '
    if (attempt >= 3 || !(error instanceof Error) || !error.message.startsWith(prefix)) throw error
    if (!/^(429|5\d\d)\./.test(error.message.slice(prefix.length))) throw error
    context.signal.throwIfAborted()
    await context.wait(500 * attempt)
    return post(context, label, request, attempt + 1)
  }
}

async function png(response: Response, { label, result: [collection, field] }: ImageProvider) {
  try {
    const body = (await response.json()) as Record<string, unknown>
    const entries = body[collection]
    const encoded: unknown = Array.isArray(entries) && entries[0]?.[field]
    if (typeof encoded !== 'string') throw Error()
    const bytes = Buffer.from(encoded, 'base64')
    if (bytes.toString('base64') !== encoded) throw Error()
    const chunks = readPngChunks(bytes)
    if (chunks[0]?.type !== 'IHDR' || !chunks.some(({ type, data }) => type === 'IDAT' && data.length)) throw Error()
    return bytes
  } catch {
    throw Error(label + ' did not return a valid PNG.')
  }
}

export function imageAdapter(provider: ImageProvider): AssetAdapter {
  const { name, label, host, secret } = provider
  function plan(brief: AssetBrief, options: GenerateOptions, context: Pick<AdapterContext, 'setting'>) {
    const model = options.model ?? context.setting('model') ?? provider.defaultModel
    if (typeof model !== 'string' || !/^[\w.-]+$/.test(model)) throw Error('Invalid image model.')
    const { path, body, price } = provider.request(brief, model)
    const costUsd = context.setting('perCallUsd') ?? price
    if (typeof costUsd !== 'number' || !Number.isFinite(costUsd) || costUsd <= 0)
      throw Error('Set a positive perCallUsd for this ' + label + ' model in adapters.json.')
    return { model, path, body, costUsd }
  }
  return {
    name,
    label,
    hosts: [host],
    secrets: [secret],
    capabilities: ['image'],
    source: 'generated',
    authMode: 'api-key',
    estimateCost: (brief, options, context) => plan(brief, options, context).costUsd,
    async generate(brief, options, context) {
      const { model, path, body, costUsd } = plan(brief, options, context)
      const headers = provider.headers(context.secret(secret))
      const request = new Request('https://' + host + path, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      context.signal.throwIfAborted()
      context.charge(costUsd)
      const bytes = await png(await post(context, label, request), provider)
      const kind = brief.outputs[0]!.class
      return {
        files: [{ class: kind, name: brief.id + '.' + kind + '.png', bytes }],
        provenance: {
          provider: label,
          model,
          sourceUrl: null,
          license: 'proprietary',
          prompt: brief.prompt,
          seed: options.seed,
          costUsd,
        },
      }
    },
  }
}
