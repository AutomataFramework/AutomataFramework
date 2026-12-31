import type { AssetBrief, GenerateOptions } from '../../../../../src/index.ts'

export const brief: AssetBrief = {
  id: 'pilot',
  capability: 'model3D',
  subject: 'pilot',
  prompt: 'A pilot in a flight suit.',
  outputs: [{ class: 'figure', file: 'intake/pilot.glb' }],
  must: [],
  mustNot: [],
  budget: {},
  size: {},
  request: {},
}
export const options: GenerateOptions = { seed: 15, inputs: [] }

export function glb() {
  const json = Buffer.from('{"asset":{"version":"2.0"}} ')
  const header = Buffer.alloc(20)
  header.write('glTF')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(20 + json.length, 8)
  header.writeUInt32LE(json.length, 12)
  header.write('JSON', 16)
  return new Response(Buffer.concat([header, json]))
}
