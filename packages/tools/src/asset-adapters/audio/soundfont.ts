import { defineAssetAdapter } from '../contract/contract.ts'
import { audioResult, localLicense } from './result.ts'

export const soundfont = defineAssetAdapter({
  name: 'soundfont',
  label: 'SoundFont',
  capabilities: ['music'],
  authMode: 'local',
  source: 'generated',
  hosts: [],
  async generate(brief, { inputs, seed }, context) {
    const program = context.setting('program')
    const soundFont = context.setting('soundFont')
    if (typeof program !== 'string' || !program.trim()) throw Error('Set adapters.soundfont.program to FluidSynth.')
    if (typeof soundFont !== 'string' || !soundFont.trim())
      throw Error('Set adapters.soundfont.soundFont to a SoundFont file.')
    const midi = inputs.find(({ path }) => /\.midi?$/i.test(path))
    if (!midi) throw Error('Supply a MIDI file with --input intake/music/' + brief.id + '.mid.')
    context.signal.throwIfAborted()
    const { code, output } = await context.run(
      [program, '-ni', '-F', 'render.wav', '-T', 'wav', soundFont, 'input.mid'],
      Buffer.from(midi.bytes).toString('base64'),
    )
    if (code) throw Error('FluidSynth stopped with code ' + code + '.')
    return audioResult(brief, seed, Buffer.from(output, 'base64'), 'local', null, 0, localLicense(context))
  },
})
