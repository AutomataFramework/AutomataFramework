import { image, type routes } from '../../../../lib/adapters.ts'
import { openaiFixture } from './openai-image.ts'

const submit = 'api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions'
const read = 'api.replicate.com/v1/predictions/flux-2'
export const replicateFixture = {
  brief: openaiFixture.brief,
  options: { model: 'flux', seed: 15, inputs: [] },
  task: { id: 'flux-2', submit },
  read,
  routes: (): ReturnType<typeof routes> => ({
    [submit]: () => Response.json({ id: 'flux-2' }),
    [read]: () => Response.json({ status: 'succeeded', output: ['https://api.replicate.com/oak.png'] }),
    'api.replicate.com/oak.png': () => new Response(Buffer.from(image)),
  }),
  charges: [0.003],
  waits: [5000],
}
