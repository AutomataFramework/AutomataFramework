import type { AssetBrief } from '../../../../../src/index.ts'
import { image, type routes } from '../../../../lib/adapters.ts'

const read = 'generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent'
const brief: AssetBrief = {
  id: 'oak',
  capability: 'image',
  subject: 'oak tree',
  prompt: 'An oak tree in winter.',
  outputs: [{ class: 'reference', file: 'intake/textures/oak.reference.png' }],
  must: [],
  mustNot: [],
  size: { width: 1024, height: 1024 },
  budget: {},
  request: {},
}

export const imagenFixture = {
  brief,
  options: { seed: 15, inputs: [] },
  read,
  routes: (): ReturnType<typeof routes> => ({
    [read]: () => {
      const inlineData = { mimeType: 'image/png', data: Buffer.from(image).toString('base64') }
      return Response.json({ candidates: [{ content: { parts: [{ inlineData }] } }] })
    },
  }),
  charges: [0.067],
  waits: [],
}
