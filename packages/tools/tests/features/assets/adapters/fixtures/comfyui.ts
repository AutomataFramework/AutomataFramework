import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AssetBrief } from '../../../../../src/index.ts'
import { image, type routes } from '../../../../lib/adapters.ts'

const host = '127.0.0.1:8188'
const read = host + '/history/job'
const task = { id: 'job', submit: host + '/prompt' }
const brief: AssetBrief = {
  id: 'oak',
  capability: 'image',
  subject: 'oak tree',
  prompt: 'A winter oak',
  outputs: [{ class: 'sign', file: 'intake/textures/oak.sign.png' }],
  must: [],
  mustNot: [],
  size: {},
  budget: {},
  request: {},
}

export const comfyuiFixture = {
  brief,
  options: { seed: 15, inputs: [] },
  task,
  read,
  settings(cwd: string) {
    const workflow = join(cwd, 'workflow.json')
    writeFileSync(workflow, JSON.stringify({ inputs: ['{prompt}', { seed: '{seed}', text: '{prompt} #{seed}' }] }))
    return { workflow, baseUrl: 'http://' + host + '/' }
  },
  routes: (): ReturnType<typeof routes> => ({
    [task.submit]: () => Response.json({ prompt_id: task.id }),
    [read]: () => Response.json({ job: { outputs: { 1: { images: [{ filename: 'oak.png' }] } } } }),
    [host + '/view']: () => new Response(Buffer.from(image)),
  }),
  charges: [],
  waits: [5_000],
}
