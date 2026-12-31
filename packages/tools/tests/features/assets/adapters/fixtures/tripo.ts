import type { routes } from '../../../../lib/adapters.ts'
import { brief, options, glb } from './model.ts'

const base = 'openapi.tripo3d.ai/v3/'
const submit = base + 'generation/text-to-model'
const read = base + 'tasks/mesh'
const accepted = (task_id: string) => () => Response.json({ code: 0, data: { task_id } })
const done = (task_id: string, type: string) => () =>
  Response.json({
    code: 0,
    data: { task_id, type, status: 'success', output: { model_url: 'https://openapi.tripo3d.ai/' + task_id + '.glb' } },
  })
export const tripoFixture = {
  brief,
  options,
  read,
  task: { id: 'mesh', submit },
  charges: [0.4],
  waits: [5_000],
  routes(): ReturnType<typeof routes> {
    return {
      [submit]: accepted('mesh'),
      [read]: done('mesh', 'text_to_model'),
      [base + 'files']: () => Response.json({ code: 0, data: { file_token: 'file_1' } }),
      [base + 'generation/image-to-model']: accepted('image'),
      [base + 'tasks/image']: done('image', 'image_to_model'),
      [base + 'mesh/decimate']: accepted('low'),
      [base + 'tasks/low']: done('low', 'highpoly_to_lowpoly'),
      [base + 'animations/rig']: accepted('rig'),
      [base + 'tasks/rig']: done('rig', 'animate_rig'),
      'openapi.tripo3d.ai/mesh.glb': glb,
      'openapi.tripo3d.ai/low.glb': glb,
      'openapi.tripo3d.ai/rig.glb': glb,
    }
  },
}
