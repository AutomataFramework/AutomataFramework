import { afterEach, expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareAsset3D, prepareSound3D } from '../src/index.ts'
import { readWav, writeWav } from '../src/features/wav/wav.ts'
import { shape } from '../src/features/sound-shape/shape.ts'
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const options = {
  file: 'intake/tone.wav',
  class: 'emitter',
  id: 'tone',
  origin: 'recorded',
  clearance: '2026-12-20 cleared for use',
}
function tone(rate = 44100, seconds = 1) {
  return Float32Array.from(
    { length: rate * seconds },
    (_, index) => 0.71 * Math.sin((2 * Math.PI * 1000 * index) / rate),
  )
}
function setup(bytes: Uint8Array, file = options.file) {
  const cwd = mkdtempSync(join(tmpdir(), 'sound-'))
  roots.push(cwd)
  mkdirSync(join(cwd, 'intake'))
  writeFileSync(join(cwd, file), bytes)
  const folder = join(cwd, 'public/sounds/tone')
  return {
    cwd,
    read: () => readFileSync(join(folder, 'sound.wav')),
    manifest: () => JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8')),
  }
}
test('RST-75 and RST-81 strip WAV metadata and reproduce prepared bytes in Node and Bun', () => {
  const wav = writeWav({ sampleRate: 48000, channels: [tone(48000, 0.1)] })
  const planted = ['LIST', 'id3 ', 'bext', 'JUNK', 'ICMT'].map((tag) => {
    const data = Buffer.from('INFO ID3 comment generator thumbnail XMP C2PA EXIF AI-content')
    const chunk = Buffer.alloc(8 + data.length + (data.length % 2))
    chunk.write(tag)
    chunk.writeUInt32LE(data.length, 4)
    data.copy(chunk, 8)
    return chunk
  })
  const source = Buffer.concat([wav.subarray(0, 36), ...planted, wav.subarray(36)])
  source.writeUInt32LE(source.length - 8, 4)
  const { cwd, read } = setup(source)
  prepareAsset3D(cwd, options)
  const bytes = read()
  for (const word of ['INFO', 'ID3', 'comment', 'generator', 'thumbnail', 'XMP', 'C2PA', 'EXIF', 'AI-content'])
    expect(bytes.includes(word)).toBe(false)
  expect(bytes.length).toBe(44 + 4410 * 2)
  const script = `import {prepareSound} from '../src/features/sound-classes/prepare.ts'
 import {readFileSync} from 'node:fs'
 process.stdout.write(prepareSound(${JSON.stringify(options)},readFileSync(0)).files.get('sound.wav'))`
  for (let run = 0; run < 2; run++)
    expect(
      execFileSync('node', ['--input-type=module', '-e', script], { cwd: import.meta.dir, input: source }),
    ).toEqual(bytes)
})
test('RST-78 each class sets its rate and channels and refuses destructive mixdown', () => {
  const samples = tone(48000, 0.4)
  const { cwd, read, manifest } = setup(writeWav({ sampleRate: 48000, channels: [samples, samples] }))
  for (const [kind, rate, count, target] of [
    ['emitter', 44100, 1, -16],
    ['voice', 22050, 1, -18],
    ['interface', 44100, 1, -18],
    ['ambience', 32000, 2, -24],
    ['music', 44100, 2, -18],
  ] as const) {
    prepareAsset3D(cwd, { ...options, class: kind })
    const bytes = read()
    expect(bytes.readUInt16LE(20)).toBe(1)
    expect(bytes.readUInt16LE(34)).toBe(16)
    const audio = readWav(bytes)
    expect(audio.sampleRate).toBe(rate)
    expect(audio.channels).toHaveLength(count)
    expect(Math.abs(manifest().after.lufs - target)).toBeLessThan(0.5)
  }
  writeFileSync(
    join(cwd, options.file),
    writeWav({ sampleRate: 48000, channels: [samples, samples.map((value) => -value)] }),
  )
  expect(() => prepareAsset3D(cwd, options)).toThrow('phase')
})
test('RST-79 normalize a tone, trim silence, fade edges and limit peaks without clipping', () => {
  const samples = new Float32Array(88200)
  samples.set(tone(), 22050)
  const { cwd, read, manifest } = setup(writeWav({ sampleRate: 44100, channels: [samples] }))
  prepareAsset3D(cwd, options)
  expect(Math.abs(manifest().before.lufs + 6)).toBeLessThan(0.5)
  expect(Math.abs(manifest().after.lufs + 16)).toBeLessThan(0.5)
  expect(readWav(read()).channels[0]!.length).toBe(44100 + 441)
  const constant = new Float32Array(1000).fill(1)
  const faded = shape({ sampleRate: 44100, channels: [constant] }, 44100, false, false).channels[0]!
  expect([faded[0], faded[44], faded[88], faded.at(-45), faded.at(-1)]).toEqual([0, 0.5, 1, 0.5, 0])
  const quiet = tone().map((value) => value / 100)
  quiet[1000] = 0.99
  writeFileSync(join(cwd, options.file), writeWav({ sampleRate: 44100, channels: [quiet] }))
  prepareAsset3D(cwd, options)
  expect(manifest().after.truePeak).toBeLessThanOrEqual(-1)
  expect(manifest().after.truePeak).toBeGreaterThan(-1.01)
  expect(readWav(read()).channels[0]!.every((value) => Math.abs(value) < 0.892)).toBe(true)
})
test('RST-79 report measured and allowed length and bytes before writing', () => {
  const { cwd } = setup(writeWav({ sampleRate: 44100, channels: [tone(44100, 3)] }))
  expect(() => prepareAsset3D(cwd, { ...options, class: 'interface' })).toThrow(
    '3 s and 264644 bytes to at most 2 s and 180000 bytes',
  )
  expect(existsSync(join(cwd, 'public'))).toBe(false)
})
test('RST-80 check the seam and crossfade without shortening a loop', () => {
  const samples = tone()
  const loop = { ...options, loop: true }
  const { cwd, read } = setup(writeWav({ sampleRate: 44100, channels: [samples] }))
  prepareAsset3D(cwd, loop)
  samples[0] = 0.9
  writeFileSync(join(cwd, options.file), writeWav({ sampleRate: 44100, channels: [samples] }))
  expect(() => prepareAsset3D(cwd, loop)).toThrow('crossfade')
  prepareAsset3D(cwd, { ...loop, crossfade: 50 })
  const result = readWav(read()).channels[0]!
  expect(result.length).toBe(samples.length)
  expect(result[0]).toBe(result.at(-1))
})
test.each(['mp3', 'ogg'] as const)(
  'RST-81 require a decoder before writing and record its version for %s',
  async (format) => {
    const file = 'intake/tone.' + format
    const source = Buffer.from('ID3 private comment')
    const { cwd, manifest, read } = setup(source, file)
    const installation = 'Run npx playwright-core install chromium in the game folder to install a browser.'
    await expect(prepareSound3D(cwd, { ...options, file })).rejects.toMatchObject({ message: installation })
    await expect(Promise.resolve(prepareAsset3D(cwd, { ...options, file }))).rejects.toMatchObject({
      message: installation,
    })
    for (const path of ['public', 'SOURCE.md']) expect(existsSync(join(cwd, path))).toBe(false)
    let closed = false
    await prepareAsset3D(cwd, { ...options, file }, async () => ({
      version: '125.0',
      async evaluate<Value>() {
        return { sampleRate: 48000, channels: [Array.from(tone(48000, 0.1))] } as Value
      },
      async close() {
        closed = true
      },
    }))
    expect(closed).toBe(true)
    expect(manifest().browserVersion).toBe('125.0')
    expect(readWav(read()).sampleRate).toBe(44100)
    await prepareSound3D(cwd, { ...options, file }, async (bytes, kind) => {
      expect(bytes).toEqual(source)
      expect(kind).toBe(format)
      return { sampleRate: 44100, channels: [tone()], browserVersion: '123.4' }
    })
    const record = manifest()
    expect(record.browserVersion).toBe('123.4')
    const { checkAssets3D } = await import('../src/index.ts')
    expect(checkAssets3D(cwd, new Set())).toEqual([])
    for (const browserVersion of [undefined, '   ']) {
      writeFileSync(join(cwd, 'public/sounds/tone/manifest.json'), JSON.stringify({ ...record, browserVersion }))
      expect(checkAssets3D(cwd, new Set())).toHaveLength(1)
    }
    expect(read().includes('ID3')).toBe(false)
    const ledger = readFileSync(join(cwd, 'SOURCE.md'), 'utf8')
    for (const item of [
      options.origin,
      options.clearance,
      record.source.sha256,
      record.optionsHash,
      record.outputs[0].sha256,
    ])
      expect(ledger).toContain(item)
  },
)
test('WAV decodes unsigned 8-bit, signed 16/24/32-bit and IEEE float samples', () => {
  for (const [encoding, width] of [
    [1, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [3, 4],
  ] as const) {
    const header = writeWav({ sampleRate: 44100, channels: [new Float32Array(0)] })
    const bytes = Buffer.concat([header, Buffer.alloc(width * 2)])
    bytes.writeUInt32LE(bytes.length - 8, 4)
    bytes.writeUInt16LE(encoding, 20)
    bytes.writeUInt32LE(44100 * width, 28)
    bytes.writeUInt16LE(width, 32)
    bytes.writeUInt16LE(width * 8, 34)
    bytes.writeUInt32LE(width * 2, 40)
    for (const [index, value] of [-0.5, 0.5].entries()) {
      const offset = 44 + index * width
      if (encoding === 3) bytes.writeFloatLE(value, offset)
      else if (width === 1) bytes.writeUInt8(128 + 128 * value, offset)
      else bytes.writeIntLE(value * 2 ** (width * 8 - 1), offset, width)
    }
    expect(readWav(bytes).channels[0]).toEqual(Float32Array.of(-0.5, 0.5))
    expect(() => readWav(bytes.subarray(0, -1))).toThrow('WAV')
  }
})

test('RST-83 checks sound storage and accepts a clone without intake', async () => {
  const { checkAssets3D } = await import('../src/index.ts')
  const { cwd } = setup(writeWav({ sampleRate: 44100, channels: [tone()] }))
  const check = () => checkAssets3D(cwd, new Set())
  expect(() => prepareAsset3D(cwd, { ...options, longest: 1 })).toThrow()
  await prepareAsset3D(cwd, options)
  expect(check()).toEqual([])
  writeFileSync(join(cwd, options.file), 'changed')
  expect(check()).toHaveLength(1)
  rmSync(join(cwd, options.file))
  expect(check()).toEqual([])
  const path = join(cwd, 'public/sounds/tone/manifest.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  writeFileSync(path, JSON.stringify({ ...manifest, clearance: '' }))
  expect(check()[0]?.message).toBe(
    'tone has no clearance. Run `automata asset prepare` again with `--clearance`, or remove it.',
  )
  writeFileSync(path, JSON.stringify(manifest))
  const sound = join(cwd, 'public/sounds/tone/sound.wav')
  const bytes = readFileSync(sound)
  bytes[50] = bytes[50]! ^ 1
  writeFileSync(sound, bytes)
  expect(check()).toHaveLength(1)
  writeFileSync(sound, Buffer.alloc(530001))
  expect(check()[0]?.message).toContain('budget')
})
