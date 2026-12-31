import type { AssetBrief } from '../../../../../src/index.ts'
import { image, type routes } from '../../../../lib/adapters.ts'

const read = 'api.pixellab.ai/v1/generate-image-pixflux'
const brief: AssetBrief = {
  id: 'oak',
  capability: 'image',
  subject: 'oak tree',
  prompt: 'An oak tree in winter.',
  outputs: [{ class: 'sprite', file: 'intake/sprites/oak.sprite.png' }],
  must: [],
  mustNot: [],
  size: { width: 16, height: 32 },
  budget: { maxColours: 256 },
  request: { frames: 2 },
}

export const pixellabFixture = {
  brief,
  options: { seed: 15, inputs: [] },
  read,
  routes: (): ReturnType<typeof routes> => ({
    [read]: () =>
      Response.json({
        image: { type: 'base64', base64: 'data:image/png;base64,' + Buffer.from(image).toString('base64') },
        usage: { type: 'usd', usd: 0.0084 },
      }),
  }),
  charges: [0.0084],
  waits: [],
}
