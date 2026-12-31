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

type PricedStep = Omit<Step, 'cents'> & { usd: number }

function price(steps: Step[], context: Pick<AdapterContext, 'setting'>) {
  const override = context.setting('perCallUsd')
  if (typeof override === 'number' && Number.isFinite(override))
    return { costUsd: override, steps: steps.map((step, index) => ({ ...step, usd: index === 0 ? override : 0 })) }
  return {
    costUsd: steps.reduce((total, step) => total + step.cents, 0) / 100,
    steps: steps.map((step) => ({ ...step, usd: step.cents / 100 })),
  }
}

async function run(provider: Provider, steps: PricedStep[], context: AdapterContext, resume?: string) {
  const { label, host, path, key } = provider
  const client = transport(context, 'https://' + host + path, key, label)
  async function poll(task: string, expected?: string): Promise<string> {
    await client.sleep()
    const url = await provider.poll(client.request, task, expected)
    return url ?? poll(task, expected)
  }
  async function start(index: number, previous: string): Promise<string> {
    client.check()
    const step = steps[index]!
    context.charge(step.usd)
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
    estimateCost: (brief, options, context) => price(plan(brief, options).steps, context).costUsd,
    async generate(brief, options, context) {
      const { model, steps } = plan(brief, options)
      const priced = price(steps, context)
      const bytes = await run(provider, priced.steps, context, options.resume)
      return {
        files: [{ class: brief.outputs[0]!.class, name: brief.id + '.glb', bytes }],
        provenance: {
          provider: label,
          model,
          sourceUrl: null,
          license: 'proprietary',
          prompt: brief.prompt,
          seed: options.seed,
          costUsd: priced.costUsd,
        },
      }
    },
  }
}
