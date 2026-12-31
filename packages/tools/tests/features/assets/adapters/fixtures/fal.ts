import { image, type routes } from '../../../../lib/adapters.ts'
import { openaiFixture } from './openai-image.ts'

const submit = 'queue.fal.run/fal-ai/flux/schnell'
const result = 'queue.fal.run/fal-ai/flux/requests/flux-1'
const read = result + '/status'
export const falFixture = {
  brief: openaiFixture.brief,
  options: { model: 'flux', seed: 15, inputs: [] },
  task: { id: 'flux-1', submit },
  read,
  routes: (): ReturnType<typeof routes> => ({
    [submit]: () => Response.json({ request_id: 'flux-1' }),
    [read]: () => Response.json({ status: 'COMPLETED' }),
    [result]: () => Response.json({ images: [{ url: 'https://fal.run/oak.png' }] }),
    'fal.run/oak.png': () => new Response(Buffer.from(image)),
  }),
  charges: [0.003],
  waits: [2000],
}
