import { existsSync, realpathSync } from 'node:fs'
import { contentValue, coreKinds, writeContent, type MouthShape } from '@automataframework/core'
import { z } from 'zod'
import { beside, placesFor } from '../lib/beside.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import type { Command } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'

type Decoder = { readWav(bytes: Uint8Array): { channels: Float32Array[]; sampleRate: number } }
export type LoudnessMarkers = (samples: Float32Array, rate: number) => readonly { tick: number; shape: MouthShape }[]

export function mouthCommand(markers: LoudnessMarkers): Command {
  return {
    name: 'sound mouth',
    tool: 'sound_mouth',
    summary: 'Replace the mouth markers of a sound from its mono WAV recording.',
    input: z.object({
      id: z
        .string()
        .regex(/^[a-z][a-z0-9-]*$/)
        .describe('Sound content id.'),
    }),
    async run({ id }: { id: string }, io) {
      const files = nodeFolder(io.cwd)
      const read = async (path: string) => JSON.parse(new TextDecoder().decode(await files.read(path))) as unknown
      let file = 'public/automata.json'
      try {
        const manifest = contentValue(coreKinds.manifest, await read(file))
        const entry = manifest.content.find((row) => row.id === id && row.kind === 'sound')
        if (!entry) throw Error('List a sound named "' + id + '" in the game.')
        const path = 'public/' + entry.path
        file = path
        const sound = contentValue(coreKinds.sound, await read(path))
        if (sound.id !== id) throw Error('Match the sound id to its manifest entry.')
        const asset = manifest.assets.find((row) => row.id === sound.file && row.kind === 'sound')
        if (!asset) throw Error('Set the sound file to a listed WAV asset.')
        file = 'public/' + asset.path
        const characters = placesFor(io.cwd, '@automataframework/characters').find(existsSync)
        const decoder = await beside<Decoder>(
          characters ? realpathSync(characters) : io.cwd,
          '@automataframework/world-builder',
          'index',
        )
        if (!decoder?.readWav) throw Error('Install the matching world-builder package for WAV decoding.')
        const { channels, sampleRate } = decoder.readWav(await files.read(file))
        if (channels.length !== 1) throw Error('Use a mono WAV for speech.')
        const mouth = markers(channels[0]!, sampleRate)
        file = path
        const output = writeContent(coreKinds.sound, { ...sound, mouth })
        await files.writeWhole(path, new TextEncoder().encode(output))
        io.say('Wrote ' + mouth.length + ' mouth markers to ' + path + '.')
        return ok(mouth)
      } catch (error) {
        return fail([
          {
            file,
            line: 1,
            message: error instanceof Error ? error.message : 'Cannot read this sound.',
            fix: 'Check the sound and its mono WAV file.',
          },
        ])
      }
    },
  }
}
