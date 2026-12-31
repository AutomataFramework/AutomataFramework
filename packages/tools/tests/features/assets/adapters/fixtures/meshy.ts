import type { routes } from '../../../../lib/adapters.ts'
import { brief, options, glb } from './model.ts'

const base = 'api.meshy.ai/openapi/v2/'
const submit = base + 'text-to-3d'
const read = base + 'tasks/mesh'
const accepted = () => Response.json({ id: 'mesh' })
const done = (type: string) => () =>
  Response.json({ type, status: 'SUCCEEDED', output: { model_urls: { glb: 'https://api.meshy.ai/mesh.glb' } } })
export const meshyFixture = {
  brief,
  options,
  read,
  task: { id: 'mesh', submit },
  charges: [0.6],
  waits: [5_000],
  routes(): ReturnType<typeof routes> {
    return {
      [submit]: accepted,
      [base + 'image-to-3d']: accepted,
      [read]: done('text-to-3d'),
      [base + 'remesh']: () => Response.json({ id: 'low' }),
      [base + 'tasks/low']: done('remesh'),
      [base + 'rigging']: () => Response.json({ id: 'rig' }),
      [base + 'tasks/rig']: () =>
        Response.json({
          type: 'rig',
          status: 'SUCCEEDED',
          output: { rigged_character_glb_url: 'https://api.meshy.ai/rig.glb' },
        }),
      'api.meshy.ai/mesh.glb': glb,
      'api.meshy.ai/rig.glb': glb,
    }
  },
}
