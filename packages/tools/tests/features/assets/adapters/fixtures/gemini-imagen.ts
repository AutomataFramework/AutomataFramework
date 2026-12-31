import type { AssetBrief } from '../../../../../src/index.ts'
import { image, type routes } from '../../../../lib/adapters.ts'

const read = 'generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict'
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
    [read]: () => Response.json({ predictions: [{ bytesBase64Encoded: Buffer.from(image).toString('base64') }] }),
  }),
  charges: [0.04],
  waits: [],
}
