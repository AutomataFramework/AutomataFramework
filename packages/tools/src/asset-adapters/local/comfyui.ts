import { lstatSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import type { AdapterContext, AssetAdapter, AssetBrief } from '../contract/contract.ts'
import { readAsset } from '../contract/download.ts'
import { provenance } from './provenance.ts'

const image = z.object({
  filename: z.string().min(1),
  subfolder: z.string().default(''),
  type: z.string().default('output'),
})
const outputs = z.record(z.string(), z.object({ images: z.array(image).optional() }))
const history = z.record(
  z.string(),
  z.object({
    status: z.object({ status_str: z.string().optional(), completed: z.boolean().optional() }).optional(),
    outputs: outputs.optional(),
  }),
)
const submission = z.object({ prompt_id: z.string().min(1) })

function workflow(path: string, prompt: string, seed: number) {
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) throw Error('Use a regular ComfyUI workflow file.')
  const graph: unknown = JSON.parse(readFileSync(path, 'utf8'), (_, value: unknown) => {
    if (value === '{seed}') return seed
    if (typeof value !== 'string') return value
    return value.replace(/\{prompt\}|\{seed\}/g, (key) => (key === '{prompt}' ? prompt : String(seed)))
  })
  if (!graph || typeof graph !== 'object' || Array.isArray(graph)) throw Error('Use a ComfyUI workflow object.')
  return graph
}

async function request(context: AdapterContext, message: Request, attempt = 1): Promise<Response> {
  context.signal.throwIfAborted()
  try {
    return await context.http(message.clone())
  } catch (error) {
    if (attempt >= 3 || !(error instanceof Error) || !/^ComfyUI answered (429|5\d\d)\./.test(error.message)) throw error
    context.signal.throwIfAborted()
    await context.wait(500 * attempt)
    return request(context, message, attempt + 1)
  }
}

async function poll(
  context: AdapterContext,
  base: string,
  id: string,
  remaining = 240,
  start = context.now().getTime(),
): Promise<z.infer<typeof outputs>> {
  context.signal.throwIfAborted()
  if (!remaining || context.now().getTime() - start >= 1_200_000) throw Error('ComfyUI timed out after 20 minutes.')
  await context.wait(5_000)
  const result = await request(context, new Request(base + '/history/' + encodeURIComponent(id)))
  const task = history.parse(await result.json())[id]
  if (task?.status?.status_str === 'error') throw Error('ComfyUI workflow failed.')
  if (task?.status?.completed || (task?.outputs && task.status?.completed !== false)) return task.outputs ?? {}
  return poll(context, base, id, remaining - 1, start)
}

function select(brief: AssetBrief, nodes: z.infer<typeof outputs>) {
  const available = Object.keys(nodes)
    .toSorted()
    .flatMap((key) => {
      const first = nodes[key]!.images?.[0]
      return first ? [{ key, first }] : []
    })
  if (available.length < brief.outputs.length) throw Error('ComfyUI returned too few image outputs.')
  const matches = new Map<string, z.infer<typeof image>>()
  // Match longer names first because "normal" also contains "orm".
  const classes = brief.outputs.map((output) => output.class).toSorted((left, right) => right.length - left.length)
  for (const kind of classes) {
    const index = available.findIndex(({ key, first }) =>
      [key, first.filename].some((text) => text.toLowerCase().includes(kind.toLowerCase())),
    )
    if (index >= 0) matches.set(kind, available.splice(index, 1)[0]!.first)
  }
  return brief.outputs.map((output) => matches.get(output.class) ?? available.shift()!.first)
}

export const comfyui: AssetAdapter = {
  name: 'comfyui',
  label: 'ComfyUI',
  capabilities: ['image', 'pbr'],
  authMode: 'local',
  source: 'generated',
  hosts: [],
  async generate(brief, options, context) {
    const url = context.setting('baseUrl')
    const path = context.setting('workflow')
    if (typeof url !== 'string' || !url) throw Error('Set the ComfyUI baseUrl in adapters.json.')
    if (typeof path !== 'string' || !path) throw Error('Set the ComfyUI workflow in adapters.json.')
    const record = provenance(context, options.seed, brief.prompt)
    const base = url.replace(/\/+$/, '')
    let id = options.resume
    if (!id) {
      const prompt = workflow(path, brief.prompt, options.seed)
      const response = await request(
        context,
        new Request(base + '/prompt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, client_id: 'automata-' + options.seed }),
        }),
      )
      id = submission.parse(await response.json()).prompt_id
      context.checkpoint(id)
    }
    const images = select(brief, await poll(context, base, id))
    const files = await Promise.all(
      images.map(async (item, index) => {
        const response = await request(context, new Request(base + '/view?' + new URLSearchParams(item)))
        const bytes = await readAsset(response)
        return { class: brief.outputs[index]!.class, name: item.filename, bytes }
      }),
    )
    return { files, provenance: record }
  },
}
