import type { Json } from '@automataframework/core'
import type { AdapterContext, AssetAdapter } from '../contract/contract.ts'
import { routerCapabilities } from '../contract/router-model.ts'
import { checkFormat } from '../contract/format.ts'
import { packOrm } from '../orm.ts'
import { resolveModel } from './models.ts'

type Call = (path: string, body?: Json) => Promise<Record<string, unknown>>
type Provider = {
  name: 'fal' | 'replicate'
  label: string
  hosts: string[]
  secret: string
  prefix: string
  submit(call: Call, slug: string, input: Json): Promise<unknown>
  poll(call: Call, slug: string, id: string): Promise<unknown>
}
function url(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'url' in value && typeof value.url === 'string') return value.url
  throw Error('Missing asset URL.')
}

function requests(context: AdapterContext, { label, hosts, prefix, secret }: Provider) {
  const headers = { Authorization: prefix + context.secret(secret), 'Content-Type': 'application/json' }
  const start = context.now().getTime()
  let waited = 0
  function check() {
    context.signal.throwIfAborted()
    if (Math.max(waited, context.now().getTime() - start) >= 1_200_000)
      throw Error(label + ' timed out after 20 minutes.')
  }
  async function wait(milliseconds: number) {
    check()
    waited += milliseconds
    await context.wait(milliseconds)
    check()
  }
  async function retry<Value>(send: () => Promise<Value>, attempt = 1): Promise<Value> {
    check()
    try {
      return await send()
    } catch (error) {
      const errorPrefix = label + ' answered '
      if (attempt === 3 || !(error instanceof Error) || !error.message.startsWith(errorPrefix)) throw error
      if (!/^(429|5\d\d)\./.test(error.message.slice(errorPrefix.length))) throw error
      await wait(500 * attempt)
      return retry(send, attempt + 1)
    }
  }
  const call: Call = async (path, body) => {
    const post = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }
    const response = await retry(() =>
      context.http(new Request('https://' + hosts[0] + '/' + path, { headers, ...post })),
    )
    const data: unknown = await response.json().catch(() => null)
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid ' + label + ' response.')
    return data as Record<string, unknown>
  }
  return { wait, call, download: (value: unknown) => retry(() => context.download(url(value))) }
}

export function router(provider: Provider): AssetAdapter {
  const { name, label, secret, hosts } = provider
  return {
    name,
    label,
    hosts,
    secrets: [secret],
    capabilities: routerCapabilities,
    authMode: 'api-key',
    source: 'generated',
    estimateCost: (brief, options, context) => resolveModel(name, brief, options, context).costUsd,
    async generate(brief, options, context) {
      const { model, slug, costUsd } = resolveModel(name, brief, options, context)
      const { wait, call, download } = requests(context, provider)
      let id: unknown = options.resume
      if (id === undefined) {
        const input = model.input(brief, options)
        context.signal.throwIfAborted()
        context.charge(costUsd)
        id = await provider.submit(call, slug, input)
      }
      if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw Error('Invalid task id.')
      if (options.resume === undefined) context.checkpoint(id)
      async function poll(task: string): Promise<unknown> {
        await wait(5_000)
        const result = await provider.poll(call, slug, task)
        return result === undefined ? poll(task) : result
      }
      const result = await poll(id)
      const files = await Promise.all(
        brief.outputs.map(async ({ class: kind }) => {
          const format = model.output === 'pbr' ? 'png' : model.output
          let bytes: Uint8Array
          if (model.output === 'pbr') {
            if (!result || typeof result !== 'object' || Array.isArray(result)) throw Error('Missing PBR maps.')
            const maps = result as Record<string, unknown>
            bytes =
              kind === 'orm' && !maps.orm
                ? packOrm(await download(maps.roughness), await download(maps.metalness))
                : await download(maps[kind])
          } else bytes = await download(result)
          checkFormat(brief.capability, bytes, format)
          return { class: kind, name: brief.id + '.' + kind + '.' + format, bytes }
        }),
      )
      const provenance = {
        provider: label,
        model: slug,
        license: 'proprietary',
        sourceUrl: null,
        prompt: brief.prompt,
        seed: options.seed,
        costUsd,
      }
      return { files, provenance }
    },
  }
}
