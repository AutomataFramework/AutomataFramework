// Records a world game's play and replays it ten times; the same file runs in Node and, bundled, in Chromium.
import { createSimulationHost, hashState, recordPlay, replayPlay } from '../../../src/index.ts'
import { jump, none, right, worldGame } from './world-game.ts'

export function replays(seed: number): { recorded: string; replayed: string[] } {
  const own = createSimulationHost()
  try {
    const rec = recordPlay(worldGame, { players: 1, seed }, undefined, own)
    for (let n = 0; n < 120; n += 1) rec.push([none, right, jump][(n * seed) % 3] ?? none)
    const play = JSON.parse(JSON.stringify(rec.finish()))
    const replayed = Array.from({ length: 10 }, () => replayPlay(worldGame, play, own))
    return { recorded: play.end.hash, replayed: replayed.map((r) => (r.same ? r.hash : `not same: ${r.hash}`)) }
  } finally {
    own.destroy()
  }
}

export const hashOf = hashState
