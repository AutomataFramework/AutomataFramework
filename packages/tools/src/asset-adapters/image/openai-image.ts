import { imageAdapter } from './image.ts'

const prices = {
  asOf: '2026-12-31',
  source: 'https://developers.openai.com/api/docs/models/gpt-image-1',
  medium: new Map([
    ['gpt-image-1', { square: 0.042, rectangle: 0.063 }],
    ['gpt-image-1-mini', { square: 0.011, rectangle: 0.015 }],
  ]),
}
const transparent = new Set(['decal', 'sign', 'sprite', 'icon', 'tileset'])

export const openaiImage = imageAdapter({
  name: 'openai-image',
  label: 'OpenAI Images',
  host: 'api.openai.com',
  secret: 'OPENAI_API_KEY',
  defaultModel: 'gpt-image-1',
  headers: (key) => ({ Authorization: 'Bearer ' + key }),
  request(brief, model) {
    const width = Number(brief.size.width ?? (brief.request.longest && brief.request.longest > 1024 ? 1536 : 1024))
    const height = Number(brief.size.height ?? 1024)
    const size = width === height ? '1024x1024' : width > height ? '1536x1024' : '1024x1536'
    const background = transparent.has(brief.outputs[0]!.class) ? 'transparent' : 'opaque'
    return {
      path: '/v1/images/generations',
      body: { model, prompt: brief.prompt, size, background, quality: 'medium', output_format: 'png' },
      price: prices.medium.get(model)?.[size === '1024x1024' ? 'square' : 'rectangle'],
    }
  },
  result: ['data', 'b64_json'],
})
