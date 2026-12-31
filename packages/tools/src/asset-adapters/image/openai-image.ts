import { z } from 'zod'
import { imageAdapter } from './image.ts'

const prices = {
  asOf: '2026-12-31',
  source: 'https://developers.openai.com/api/docs/guides/image-generation#calculating-costs',
  medium: new Map([
    ['gpt-image-2.6-flare', { square: 0.04347, rectangle: 0.03396 }],
    ['gpt-image-2.6-sunburst', { square: 0.04347, rectangle: 0.03396 }],
    ['gpt-image-2.5-flare', { square: 0.01317, rectangle: 0.01029 }],
    ['gpt-image-2.5-sunburst', { square: 0.01317, rectangle: 0.01029 }],
  ]),
}
const response = z.object({ data: z.array(z.object({ b64_json: z.string() })) })
const transparent = new Set(['decal', 'sign', 'sprite', 'icon', 'tileset'])

function dimension(value: string | number | undefined) {
  const pixels = Number(value)
  return Number.isFinite(pixels) && pixels > 0 ? pixels : 1024
}

export const openaiImage = imageAdapter({
  name: 'openai-image',
  label: 'OpenAI Images',
  host: 'api.openai.com',
  secret: 'OPENAI_API_KEY',
  defaultModel: 'gpt-image-2.6-flare',
  headers: (key) => ({ Authorization: 'Bearer ' + key }),
  request(brief, model) {
    const width = dimension(brief.size.width ?? (brief.request.longest && brief.request.longest > 1024 ? 1536 : 1024))
    const height = dimension(brief.size.height)
    const size = width === height ? '1024x1024' : width > height ? '1536x1024' : '1024x1536'
    const background = transparent.has(brief.outputs[0]!.class) ? 'transparent' : 'opaque'
    return {
      path: '/v1/images/generations',
      body: { model, prompt: brief.prompt, size, background, quality: 'medium', output_format: 'png' },
      price: prices.medium.get(model)?.[size === '1024x1024' ? 'square' : 'rectangle'],
    }
  },
  extract: (body) => response.parse(body).data[0]?.b64_json,
})
