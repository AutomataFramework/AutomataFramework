import { canSkipRun } from '../sequence-flow/permission.ts'
import { clamp } from '@automataframework/core'

export type SkipHold = {
  phase: 'hidden' | 'hint' | 'holding' | 'asking' | 'sent'
  since: number
  share: number
  down: boolean
}
export const createSkipHold = (): SkipHold => ({ phase: 'hidden', since: 0, share: 0, down: false })

export type SkipInput = {
  /** Milliseconds from the page clock. */
  now: number
  running: boolean
  down: boolean
  other: boolean
  tap: boolean
}
export type SkipSettings = {
  hintSeconds?: number
  holdSeconds?: number
  askGuardSeconds?: number
  askSeconds?: number
}

export function stepSkipHold(
  hold: SkipHold,
  { now, running, down, other, tap }: SkipInput,
  { hintSeconds = 3, holdSeconds = 1, askGuardSeconds = 0.5, askSeconds = 8 }: SkipSettings = {},
): { hold: SkipHold; send: boolean } {
  const elapsed = now - hold.since
  const press = down !== hold.down && (tap || down)
  function enter(phase: SkipHold['phase']) {
    return { hold: { phase, since: now, share: 0, down }, send: phase === 'sent' }
  }
  if (!running) return enter('hidden')
  switch (hold.phase) {
    case 'hidden':
      if (tap && press) return enter('asking')
      if (other || (!tap && down)) return enter('hint')
      break
    case 'hint':
      if (press) return enter(tap ? 'asking' : 'holding')
      if (other || (!tap && (down || hold.down))) return enter('hint')
      if (elapsed >= hintSeconds * 1000) return enter('hidden')
      break
    case 'holding': {
      if (!down) return enter('hint')
      const share = clamp(elapsed / (holdSeconds * 1000), 0, 1)
      if (share === 1) return enter('sent')
      return { hold: { ...hold, share }, send: false }
    }
    case 'asking':
      if (other || elapsed >= askSeconds * 1000) return enter('hidden')
      if (press && elapsed >= askGuardSeconds * 1000) return enter('sent')
      break
    case 'sent':
      break
  }
  return { hold: { ...hold, down }, send: false }
}

export function skippableRun(
  sequences: unknown,
  player: number,
  skippable: (file: string) => boolean,
): { file: string } | undefined {
  if (!sequences || typeof sequences !== 'object' || !('runs' in sequences) || !Array.isArray(sequences.runs))
    return undefined
  for (const run of sequences.runs) {
    if (!run || (run.player !== undefined && run.player !== player)) continue
    return typeof run.file === 'string' && canSkipRun(run, skippable) ? run : undefined
  }
  return undefined
}
