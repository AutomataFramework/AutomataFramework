import { writeFileSync } from 'node:fs'
import type { AssetBrief } from '../../../../../src/index.ts'

const brief: AssetBrief = {
  id: 'hello',
  capability: 'voice',
  subject: 'Hello, oak!',
  prompt: 'Say hello quietly.',
  outputs: [{ class: 'voice', file: 'intake/sounds/hello.wav' }],
  must: [],
  mustNot: [],
  size: {},
  budget: {},
  request: {},
}

export const speechFixture = {
  brief,
  options: { seed: 15, inputs: [] },
  settings: { command: ['speak', '{outputFolder}/hello.wav'] },
  routes: () => ({}),
  async start(command: readonly string[]) {
    writeFileSync(command[1]!, 'RIFF1234WAVE')
    return { code: 0, output: '' }
  },
  charges: [],
  waits: [],
}
