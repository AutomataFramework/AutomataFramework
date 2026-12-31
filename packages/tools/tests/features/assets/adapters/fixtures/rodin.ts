import type { routes } from '../../../../lib/adapters.ts'
import { brief, options, glb } from './model.ts'

const base = 'api.hyper3d.com/api/v2/'
const submit = base + 'rodin'
const read = base + 'status'
export const rodinFixture = {
  brief,
  options,
  read,
  task: { id: '["model","job"]', submit },
  charges: [0.75],
  waits: [5_000],
  routes(): ReturnType<typeof routes> {
    return {
      [submit]: () => Response.json({ uuid: 'model', jobs: { subscription_key: 'job' } }),
      [read]: () => Response.json({ jobs: [{ status: 'Done' }] }),
      [base + 'download']: () =>
        Response.json({
          list: [
            { name: 'model.png', url: 'https://api.hyper3d.com/preview' },
            { name: 'model.glb', url: 'https://api.hyper3d.com/model.glb' },
          ],
        }),
      'api.hyper3d.com/model.glb': glb,
    }
  },
}
