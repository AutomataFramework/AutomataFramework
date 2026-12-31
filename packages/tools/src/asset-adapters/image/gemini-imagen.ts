import { imageAdapter } from './image.ts'

const prices = {
  asOf: '2026-12-31',
  source: 'https://cloud.google.com/model-garden/pricing#imagen',
  perImage: new Map([
    ['imagen-4.0-generate-001', 0.04],
    ['imagen-4.0-fast-generate-001', 0.02],
    ['imagen-4.0-ultra-generate-001', 0.06],
  ]),
}

export const geminiImagen = imageAdapter({
  name: 'gemini-imagen',
  label: 'Gemini Imagen',
  host: 'generativelanguage.googleapis.com',
  secret: 'GEMINI_API_KEY',
  defaultModel: 'imagen-4.0-generate-001',
  headers: (key) => ({ 'x-goog-api-key': key }),
  request: (brief, model) => ({
    path: '/v1beta/models/' + model + ':predict',
    body: {
      instances: [{ prompt: brief.prompt }],
      parameters: { sampleCount: 1, outputOptions: { mimeType: 'image/png' } },
    },
    price: prices.perImage.get(model),
  }),
  result: ['predictions', 'bytesBase64Encoded'],
})
