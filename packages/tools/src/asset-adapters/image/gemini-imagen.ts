import { z } from 'zod'
import { imageAdapter } from './image.ts'

const prices = {
  asOf: '2026-12-31',
  source: 'https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-image',
  perImage: new Map([
    ['gemini-3.1-flash-image', 0.067],
    ['gemini-3-pro-image', 0.134],
  ]),
}
const inlineDataSchema = z.object({ mimeType: z.string(), data: z.string() })
const part = z.object({ inlineData: inlineDataSchema.optional(), thought: z.boolean().optional() })
const candidate = z.object({ content: z.object({ parts: z.array(part).optional() }).optional() })
const response = z.object({ candidates: z.array(candidate) })

export const geminiImagen = imageAdapter({
  name: 'gemini-imagen',
  label: 'Gemini Imagen',
  host: 'generativelanguage.googleapis.com',
  secret: 'GEMINI_API_KEY',
  defaultModel: 'gemini-3.1-flash-image',
  headers: (key) => ({ 'x-goog-api-key': key }),
  request: (brief, model) => ({
    path: '/v1beta/models/' + model + ':generateContent',
    body: {
      contents: [{ parts: [{ text: brief.prompt }] }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        responseFormat: { image: { mimeType: 'IMAGE_PNG', delivery: 'INLINE', imageSize: 'IMAGE_SIZE_ONE_K' } },
      },
    },
    price: prices.perImage.get(model),
  }),
  extract(body) {
    for (const { content } of response.parse(body).candidates) {
      for (const { inlineData, thought } of content?.parts ?? []) {
        if (!thought && inlineData?.mimeType === 'image/png') return inlineData.data
      }
    }
  },
})
