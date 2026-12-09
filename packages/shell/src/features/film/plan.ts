import type { Ask } from '@automataframework/core'
import { clock } from '../replay/viewer.ts'

/**
 * Bits a pixel a frame. YouTube asks for 7.5 Mbit/s for 720p at 60 frames a second (about 0.14); a game's flat colours
 * and hard edges smear first, so a little over that keeps them sharp while a minute stays near 60 MB at 720p.
 */
const bitsPerPixel = 0.15

/** The video's bit rate for a canvas of this many pixels at 60 frames a second. */
export const bitrateFor = (width: number, height: number): number => Math.round(width * height * 60 * bitsPerPixel)

const two = (value: number): string => String(value).padStart(2, '0')

/**
 * A saved file's name: the game, the day and the time, like `gates 2026-12-09 16-20.mp4`; a picture adds the moment of
 * the round it shows (`moment`, in ticks), like `gates 2026-12-09 16-20 0-09.png`.
 */
export function fileName(game: string, at: Date, kind: 'mp4' | 'png', moment?: number): string {
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`
  const when = moment === undefined ? '' : ` ${clock(moment).replace(':', '-')}`
  return `${game} ${day} ${two(at.getHours())}-${two(at.getMinutes())}${when}.${kind}`
}

/** How loud each bus plays, from the player's sliders (`mix`), with the master. */
export type Levels = { master: number; music: number; effects: number; background: number }
/** One sound in the video: from `at` seconds, looping or not, fading in, and fading out from `stop` if it stops. */
export type Played = { id: string; at: number; volume: number; loop: boolean; fadeIn: boolean; stop?: number }

/**
 * Where each sound of the round goes in its video, from what each tick asked for (`asks`, one list a tick). Effects
 * play at their tick; a looping one once. Music and background sound play as the game's mixer plays them: asking for
 * the track that plays does nothing, a new one fades in as the old fades out, and no name fades it out. A track asked
 * for on the first tick was already playing, so it is at full from the start.
 */
export function soundPlan(asks: Ask[][], levels: Levels): Played[] {
  const plan: Played[] = []
  const tracks: Partial<Record<'music' | 'background', Played>> = {}
  const looping = new Set<string>()
  asks.forEach((asked, tick) => {
    const at = tick / 60
    for (const ask of asked) {
      if ('track' in ask) {
        const playing = tracks[ask.track]
        if (playing?.id === ask.id) continue
        if (playing) playing.stop = at
        delete tracks[ask.track]
        if (ask.id === undefined) continue
        const track: Played = {
          id: ask.id,
          at,
          volume: levels[ask.track] * levels.master,
          loop: true,
          fadeIn: tick > 0,
        }
        tracks[ask.track] = track
        plan.push(track)
      } else {
        const loop = ask.options.loop === true
        if (loop && looping.has(ask.id)) continue
        if (loop) looping.add(ask.id)
        const volume = (ask.options.volume ?? 1) * levels[ask.options.bus ?? 'effects'] * levels.master
        plan.push({ id: ask.id, at, volume, loop, fadeIn: false })
      }
    }
  })
  return plan
}
