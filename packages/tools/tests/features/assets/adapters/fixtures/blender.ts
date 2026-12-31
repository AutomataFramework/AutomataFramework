import { writeFileSync } from 'node:fs'
import type { AssetBrief } from '../../../../../src/index.ts'

const brief: AssetBrief = {
  id: 'oak',
  capability: 'model3D',
  subject: 'oak tree',
  prompt: 'A small oak',
  outputs: [{ class: 'prop', file: 'intake/models/oak.glb' }],
  must: [],
  mustNot: [],
  size: {},
  budget: { triangles: 800 },
  request: {},
}

export const blenderFixture = {
  brief,
  options: { seed: 15, inputs: [{ path: 'models/tree.obj', bytes: Buffer.from('o tree') }] },
  settings: { program: 'blender', script: 'convert.py' },
  routes: () => ({}),
  async start(command: readonly string[]) {
    writeFileSync(command[6]!, 'glTF')
    return { code: 0, output: '' }
  },
  charges: [],
  waits: [],
}
