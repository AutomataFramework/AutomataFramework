import { z } from 'zod'
import type { AssetAdapter } from '../contract/contract.ts'
import { provenance } from './provenance.ts'

const command = z.array(z.string().regex(/\S/)).min(1)

export const localSpeech: AssetAdapter = {
  name: 'local-speech',
  label: 'Local speech',
  capabilities: ['voice'],
  authMode: 'local',
  source: 'generated',
  hosts: [],
  async generate(brief, options, context) {
    const args = command.safeParse(context.setting('command'))
    if (!args.success) throw Error('Set the local speech command in adapters.json.')
    const record = provenance(context, options.seed, brief.subject)
    context.signal.throwIfAborted()
    const { code, output } = await context.run(args.data, brief.subject)
    if (code) throw Error('Local speech stopped with code ' + code + '. ' + output.slice(0, 200))
    return {
      files: [{ class: brief.outputs[0]!.class, name: 'voice.wav', bytes: Buffer.from(output, 'base64') }],
      provenance: record,
    }
  },
}
