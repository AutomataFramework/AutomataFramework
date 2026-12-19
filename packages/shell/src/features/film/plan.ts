import { ticksPerSecond } from '@automataframework/core'
import { timeWords } from '../words/numbers.ts'

/**
 * Bits a pixel a frame. YouTube asks for 7.5 Mbit/s for 720p at 60 frames a second (about 0.14); a game's flat colours
 * and hard edges smear first, so a little over that keeps them sharp while a minute stays near 60 MB at 720p.
 */
const bitsPerPixel = 0.15

/** The video's bit rate for a canvas of this many pixels at one frame a tick (60 a second). */
export const bitrateFor = (width: number, height: number): number =>
  Math.round(width * height * ticksPerSecond * bitsPerPixel)

const two = (value: number): string => String(value).padStart(2, '0')

/**
 * A saved file's name: the game, the day and the time, like `gates 2026-12-09 16-20.mp4`; a picture adds the moment of
 * the round it shows (`moment`, in ticks), like `gates 2026-12-09 16-20 0-09.png`.
 */
export function fileName(game: string, at: Date, kind: 'mp4' | 'png', moment?: number): string {
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`
  const when = moment === undefined ? '' : ` ${timeWords(moment).replaceAll(':', '-')}`
  return `${game} ${day} ${two(at.getHours())}-${two(at.getMinutes())}${when}.${kind}`
}

/** One buffer per codec frame gives each packet its own timestamp in WebKit. Opus defaults to 20 ms. */
export function* audioFrames(codec: 'aac' | 'opus', sampleRate: number, samples: number) {
  const size = codec === 'aac' ? 1024 : sampleRate / 50
  for (let start = 0; start < samples; start += size) yield { start, length: Math.min(size, samples - start) }
}
