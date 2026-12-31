import { extname } from 'node:path'
import type { AssetAdapter } from '../contract/contract.ts'
import { provenance } from './provenance.ts'

export const blender: AssetAdapter = {
  name: 'blender',
  label: 'Blender',
  capabilities: ['model3D'],
  authMode: 'local',
  source: 'generated',
  hosts: [],
  async generate(brief, options, context) {
    const program = context.setting('program')
    const script = context.setting('script')
    if (typeof program !== 'string' || !program.trim()) throw Error('Set the Blender program in adapters.json.')
    if (typeof script !== 'string' || !script.trim()) throw Error('Set the Blender script in adapters.json.')
    const [input] = options.inputs
    if (!input) throw Error('Blender needs a model file. Use --input <file>.')
    const triangles = options.remesh ?? brief.budget.triangles
    if (!triangles || !Number.isSafeInteger(triangles) || triangles < 1)
      throw Error('Set a positive triangle count with --remesh or the brief budget.')
    const suffix = extname(input.path)
    const file = 'input' + (/^\.[a-z0-9]{1,8}$/i.test(suffix) ? suffix : '.glb')
    const command = [program, '--background', '--python', script, '--', file, 'output.glb', String(triangles)]
    const record = provenance(context, options.seed, null)
    context.signal.throwIfAborted()
    const { code, output } = await context.run(command, Buffer.from(input.bytes).toString('base64'))
    if (code) throw Error('Blender stopped with code ' + code + '. ' + output.slice(0, 200))
    return {
      files: [{ class: brief.outputs[0]!.class, name: 'output.glb', bytes: Buffer.from(output, 'base64') }],
      provenance: record,
    }
  },
}
