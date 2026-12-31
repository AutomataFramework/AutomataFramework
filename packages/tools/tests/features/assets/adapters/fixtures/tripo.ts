import type { routes } from '../../../../lib/adapters.ts'
import { brief, options, glb } from './model.ts'

const base = 'api.tripo3d.ai/v2/openapi/'
const submit = base + 'task'
const read = base + 'task/mesh'
const done = (file: string, type: string) => () =>
  Response.json({ data: { type, status: 'success', output: { model: 'https://api.tripo3d.ai/' + file } } })
export const tripoFixture = {
  brief,
  options,
  read,
  task: { id: 'mesh', submit },
  charges: [0.4],
  waits: [5_000],
  routes(): ReturnType<typeof routes> {
    const tasks = ['mesh', 'low', 'rig']
    return {
      [submit]: () => Response.json({ data: { task_id: tasks.shift() } }),
      [read]: done('mesh.glb', 'text_to_model'),
      [base + 'upload']: () => Response.json({ data: { image_token: 'file_1' } }),
      [base + 'task/low']: done('mesh.glb', 'highpoly_to_lowpoly'),
      [base + 'task/rig']: done('rig.glb', 'animate_rig'),
      'api.tripo3d.ai/mesh.glb': glb,
      'api.tripo3d.ai/rig.glb': glb,
    }
  },
}
