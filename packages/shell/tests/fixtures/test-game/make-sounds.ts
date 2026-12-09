// Makes the test game's second track and its background sound: plain tones and noise, no outside recording, so there
// is no licence to carry. Run it from this folder with `bun make-sounds.ts`; it writes into `public/sounds/`.
// 8-bit, mono, 8000 samples a second keeps every file small: the game's sounds together stay under 400,000 bytes.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const rate = 8000

/** A WAV file of `samples`, each from -1 to 1. */
function wav(samples: number[]): Buffer {
  const bytes = Buffer.alloc(44 + samples.length)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(36 + samples.length, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(rate, 24)
  bytes.writeUInt32LE(rate, 28)
  bytes.writeUInt16LE(1, 32)
  bytes.writeUInt16LE(8, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(samples.length, 40)
  for (const [index, sample] of samples.entries())
    bytes.writeUInt8(Math.round(128 + 100 * Math.max(-1, Math.min(1, sample))), 44 + index)
  return bytes
}

/** Two seconds of a slow tune of four notes: the music of episode two. */
function tune(): number[] {
  const notes = [392, 330, 294, 330]
  return Array.from({ length: rate * 2 }, (_, index) => {
    const note = notes[Math.floor((index / rate) * 2) % notes.length] ?? 330
    return 0.4 * Math.sin((2 * Math.PI * note * index) / rate)
  })
}

/** Four seconds of soft wind: noise from a fixed seed, smoothed, rising and falling. */
function wind(): number[] {
  let seed = 0x5eed
  let smooth = 0
  return Array.from({ length: rate * 4 }, (_, index) => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
    smooth += ((seed / 2_147_483_648) * 2 - 1 - smooth) * 0.08
    return smooth * (0.6 + 0.4 * Math.sin((Math.PI * index) / (rate * 2)))
  })
}

const folder = join(import.meta.dirname, 'public', 'sounds')
writeFileSync(join(folder, 'music-two.wav'), wav(tune()))
writeFileSync(join(folder, 'wind.wav'), wav(wind()))
