import type { AdapterContext, AssetAdapter, AssetBrief, GenerateOptions } from '../contract/contract.ts'
import { transport, type RequestJson } from './request.ts'

export type Step = {
  type?: string
  cents: number
  submit(request: RequestJson, previous: string): Promise<string>
}
type Provider = {
  name: string
  label: string
  host: string
  path: string
  key: string
  plan(brief: AssetBrief, options: GenerateOptions): { model: string; steps: Step[] }
  poll(request: RequestJson, task: string, expected?: string): Promise<string | undefined>
}

function cost(steps: Step[]) {
  return steps.reduce((total, step) => total + step.cents, 0) / 100
}

async function run(provider: Provider, steps: Step[], context: AdapterContext, resume?: string) {
  const { label, host, path, key } = provider
  const client = transport(context, 'https://' + host + path, key, label)
  let remaining = 240
  async function poll(task: string, expected?: string): Promise<string> {
    client.check()
    if (remaining-- === 0) throw Error(label + ' timed out after 20 minutes.')
    await context.wait(5_000)
    client.check()
    const url = await provider.poll(client.request, task, expected)
    return url ?? poll(task, expected)
  }
  async function start(index: number, previous: string): Promise<string> {
    client.check()
    const step = steps[index]!
    context.charge(step.cents / 100)
    const task = await step.submit(client.request, previous)
    if (typeof task !== 'string' || !task) throw Error(label + ' returned no task ID.')
    context.checkpoint(task)
    const url = await poll(task, step.type)
    return index + 1 < steps.length ? start(index + 1, task) : url
  }
  const url = resume === undefined ? await start(0, '') : await poll(resume, steps.at(-1)?.type)
  return client.download(url)
}

export function modelAdapter(provider: Provider): AssetAdapter {
  const { name, label, host, key, plan } = provider
  return {
    name,
    label,
    hosts: [host],
    secrets: [key],
    capabilities: ['model3D'],
    authMode: 'api-key',
    source: 'generated',
    estimateCost: (brief, options) => cost(plan(brief, options).steps),
    async generate(brief, options, context) {
      const { model, steps } = plan(brief, options)
      const bytes = await run(provider, steps, context, options.resume)
      return {
        files: [{ class: brief.outputs[0]!.class, name: brief.id + '.glb', bytes }],
        provenance: {
          provider: label,
          model,
          sourceUrl: null,
          license: 'proprietary',
          prompt: brief.prompt,
          seed: options.seed,
          costUsd: cost(steps),
        },
      }
    },
  }
}
