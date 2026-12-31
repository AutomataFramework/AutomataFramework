import type { Json } from '@automataframework/core'
import { pngPixels } from '../contract/format.ts'
import type { AdapterContext, AssetBrief, AssetCapability, GenerateOptions } from '../contract/contract.ts'
import { routerModel } from '../contract/router-model.ts'

type RouterModel = {
  capability: AssetCapability
  fal?: string
  replicate?: string
  priceUsd: number
  asOf: string
  input(brief: AssetBrief, options: GenerateOptions): Json
  output: 'glb' | 'png' | 'svg' | 'wav' | 'pbr'
}

const asOf = '2026-12-31'
const promptInput: RouterModel['input'] = (brief, options) => ({ prompt: brief.prompt, seed: options.seed })
const reference = ({ inputs }: GenerateOptions) =>
  'data:image/png;base64,' + Buffer.from(inputs[0]!.bytes).toString('base64')
function maps({ outputs }: AssetBrief) {
  return outputs.flatMap(({ class: kind }) => {
    if (kind === 'orm') return ['roughness', 'metalness']
    if (kind === 'emissive') throw Error('PATINA cannot extract an emissive map.')
    return [kind === 'albedo' ? 'basecolor' : kind]
  })
}
const audio: RouterModel = {
  capability: 'sound',
  fal: 'fal-ai/stable-audio-25/text-to-audio',
  output: 'wav',
  priceUsd: 0.2,
  asOf,
  input: ({ prompt, request }, { seed }) => ({ prompt, seed, seconds_total: Math.ceil(request.seconds ?? 10) }),
}
const models: Record<string, RouterModel> = {
  // https://fal.ai/models/fal-ai/flux/schnell and https://replicate.com/black-forest-labs/flux-schnell
  flux: {
    capability: 'image',
    fal: 'fal-ai/flux/schnell',
    replicate: 'black-forest-labs/flux-schnell',
    priceUsd: 0.003,
    asOf,
    output: 'png',
    input: ({ prompt }, { seed }) => ({ prompt, seed, output_format: 'png' }),
  },
  // https://fal.ai/models/fal-ai/recraft/v3/text-to-image and https://replicate.com/recraft-ai/recraft-v3-svg
  recraft: {
    capability: 'image',
    fal: 'fal-ai/recraft/v3/text-to-image',
    replicate: 'recraft-ai/recraft-v3-svg',
    priceUsd: 0.08,
    asOf,
    output: 'svg',
    input: ({ prompt }) => ({ prompt }),
  },
  // https://fal.ai/models/fal-ai/hunyuan3d-v3/text-to-3d and https://replicate.com/tencent/hunyuan-3d-3.1
  hunyuan3d: {
    capability: 'model3D',
    fal: 'fal-ai/hunyuan3d-v3/text-to-3d',
    replicate: 'tencent/hunyuan-3d-3.1',
    priceUsd: 0.5,
    asOf,
    output: 'glb',
    input: ({ prompt }) => ({ prompt, generate_type: 'Normal' }),
  },
  // https://fal.ai/models/fal-ai/trellis-2
  trellis: {
    capability: 'model3D',
    fal: 'fal-ai/trellis-2',
    priceUsd: 0.3,
    asOf,
    output: 'glb',
    input: (_, options) => ({ image_url: reference(options), seed: options.seed, resolution: '1024' }),
  },
  // https://fal.ai/models/fal-ai/patina
  patina: {
    capability: 'pbr',
    fal: 'fal-ai/patina',
    priceUsd: 0.01,
    asOf,
    output: 'pbr',
    input: (brief, options) => ({ image_url: reference(options), seed: options.seed, maps: maps(brief) }),
  },
  // https://fal.ai/models/speridlabs/iris360-dev
  iris360: {
    capability: 'hdri',
    fal: 'speridlabs/iris360-dev',
    priceUsd: 0.15,
    asOf,
    output: 'png',
    input: promptInput,
  },
  // https://fal.ai/models/fal-ai/stable-audio-25/text-to-audio
  sound: audio,
  music: { ...audio, capability: 'music' },
}

export function resolveModel(
  router: 'fal' | 'replicate',
  brief: AssetBrief,
  options: GenerateOptions,
  context: Pick<AdapterContext, 'setting'>,
) {
  const key =
    options.model ??
    context.setting('model') ??
    Object.keys(models).find((name) => models[name]!.capability === brief.capability && Boolean(models[name]![router]))
  const custom = context.setting('models')
  if (typeof key !== 'string') throw Error('Choose a router model with --model.')
  let model = Object.hasOwn(models, key) ? models[key] : undefined
  if (custom && typeof custom === 'object' && !Array.isArray(custom) && Object.hasOwn(custom, key)) {
    const parsed = routerModel.safeParse(Reflect.get(custom, key))
    if (!parsed.success) throw Error('Invalid router model. Check capability, output and priceUsd.')
    model = { asOf, input: parsed.data.output === 'pbr' ? models.patina!.input : promptInput, ...parsed.data }
  }
  const slug = model?.[router]
  if (!model || !slug || model.capability !== brief.capability) throw Error('Choose a compatible ' + router + ' model.')
  let computedCostUsd = model.priceUsd
  if (model.output === 'pbr' || model === models.trellis) {
    const input = options.inputs[0]
    if (!input) throw Error('Provide a PNG with --input for ' + key + '.')
    const pixels = pngPixels(input.bytes)
    if (model === models.patina) computedCostUsd = (1 + Math.ceil(pixels / 1024 ** 2) * maps(brief).length) / 100
  }
  const override = context.setting('perCallUsd')
  const costUsd = typeof override === 'number' ? override : computedCostUsd
  return { model, slug, costUsd }
}
