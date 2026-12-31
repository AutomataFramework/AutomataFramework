import type { AssetBrief } from '../../../../../src/index.ts'
import { image, type routes } from '../../../../lib/adapters.ts'

const read = 'api.openai.com/v1/images/generations'
const brief: AssetBrief = {
  id: 'oak',
  capability: 'image',
  subject: 'oak tree',
  prompt: 'An oak tree in winter.',
  outputs: [{ class: 'sign', file: 'intake/textures/oak.sign.png' }],
  must: [],
  mustNot: [],
  size: { width: 1024, height: 1024 },
  budget: {},
  request: {},
}

export const openaiFixture = {
  brief,
  options: { seed: 15, inputs: [] },
  read,
  routes: (): ReturnType<typeof routes> => ({
    [read]: () => Response.json({ data: [{ b64_json: Buffer.from(image).toString('base64') }] }),
  }),
  charges: [0.04347],
  waits: [],
}
