import { bakeDigest3D } from '@automataframework/3d/bake'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { z } from 'zod'
import { row, settingsHash, missingClearance } from '../picture-classes/manifest.ts'
import { classes, soundFields } from './prepare.ts'
import { readWav } from '../codecs/wav.ts'

export function checkSounds(
  resolve: (path: string) => string,
  listed: Set<string>,
  provenance: z.ZodObject<{ origin: z.ZodType<string>; clearance: z.ZodString }>,
) {
  let file = 'sounds'
  const problem = (message: string) => [{ file, line: 1, message, fix: '' }]
  try {
    const root = resolve('public/sounds')
    if (!existsSync(root)) return []
    for (const id of readdirSync(root)) {
      file = 'sounds/' + id
      const directory = resolve('public/' + file)
      if (listed.has(file) && statSync(directory).isFile()) continue
      const names = readdirSync(directory)
      if (names.length !== 2 || !/^[\w-]+$/.test(id)) throw Error()
      const read = (name: string) => readFileSync(resolve('public/' + file + '/' + name))
      const manifest = JSON.parse(read('manifest.json').toString())
      if (!manifest.clearance?.trim()) return problem(missingClearance(id))
      const { source, outputs, optionsHash, sampleRate, channels, frames } = manifest
      const { file: path, ...settings } = soundFields.extend(provenance.shape).parse({ ...manifest, file: source.path })
      const intake = resolve(path)
      const data = read('sound.wav')
      const limit = classes[settings.class]
      if (data.length > limit.bytes || data.length > 44 + limit.seconds * limit.rate * (limit.stereo ? 4 : 2))
        return problem(id + ' exceeds the ' + settings.class + ' sound budget.')
      const audio = readWav(data)
      if (
        manifest.id !== id ||
        (/\.(mp3|ogg)$/i.test(source.path) && !z.string().trim().min(1).safeParse(manifest.browserVersion).success) ||
        !/^[a-f0-9]{64}$/.test(source.sha256) ||
        (existsSync(intake) && bakeDigest3D(readFileSync(intake)) !== source.sha256) ||
        outputs.length !== 1 ||
        outputs[0].path !== 'sound.wav' ||
        outputs[0].sha256 !== bakeDigest3D(data) ||
        optionsHash !== settingsHash(settings) ||
        sampleRate !== limit.rate ||
        channels !== (limit.stereo ? 2 : 1) ||
        audio.sampleRate !== sampleRate ||
        audio.channels.length !== channels ||
        audio.channels[0]!.length !== frames ||
        data.length !== 44 + frames * channels * 2 ||
        !readFileSync(resolve('SOURCE.md'), 'utf8').split('\n').includes(row(manifest))
      )
        throw Error()
    }
    return []
  } catch {
    return problem('Prepare the changed or unlisted sound again with dated clearance.')
  }
}
