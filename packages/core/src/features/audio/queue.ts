import { boundedQueue } from '../../lib/queue.ts'
import { type Context, context, partOf } from '../context/context.ts'

export type SoundOptions = { volume?: number; bus?: 'effects' | 'music'; loop?: boolean }
export type QueuedSound = { id: string; options: SoundOptions }

const key = Symbol('sounds')
const sounds = (own: Context) => partOf(key, () => boundedQueue<QueuedSound>(256), own)

/** Asks for a sound. A game's `update` calls this; it only writes a line in its context's list. The browser plays the list (`createAudio().playQueued(own)`); in Node nobody does, so it is silent and keeps no more than the newest 256. */
export function playSound(id: string, options: SoundOptions = {}): void {
  sounds(context()).push({ id, options })
}

/** Hands over the sounds `own` asked for since the last call, and forgets them. */
export function takeSounds(own: Context = context()): QueuedSound[] {
  return sounds(own).take()
}
