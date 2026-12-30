import { gameTick, playMusic, playersJoined, playersLeft, popup } from '@automataframework/core'
import { newTiles } from './ice.ts'
import { addPenguin, penguins, resetPenguins, stopPenguins } from './penguins.ts'
import { type Floe, type Play, Moments, penguin, roundsToWin } from './state.ts'

const ready = 90
export const newFloe = (): Floe => ({
  phase: 'ready',
  until: ready,
  round: 1,
  scores: [0, 0],
  winner: -1,
  tiles: newTiles(),
  crackAt: 0,
  fish: null,
  fishAt: 0,
  alone: false,
  held: false,
  shoves: 0,
})

export function setOut(simulation: Play) {
  simulation.game.alone = simulation.state.players.length < 2
  for (const place of [0, 1]) addPenguin(simulation, place)
  playMusic(simulation, 'music-floe')
}

/** Online, a player who loses the line is away for a while. The floe waits, then counts down again. */
export function waitForEveryone(simulation: Play) {
  const { game, state } = simulation
  if (game.alone) return
  if (playersLeft(simulation).length) {
    game.held = true
    stopPenguins(simulation)
  }
  if (!game.held) return
  // Every clock on the ice stands still with the players.
  game.until += 1
  game.crackAt += 1
  game.fishAt += 1
  for (const [index, due] of game.tiles.entries()) if (due > 0) game.tiles[index] = due + 1
  if (state.players.length < 2 || !playersJoined(simulation).length) return
  game.held = false
  if (game.phase !== 'fight') return
  game.phase = 'ready'
  game.until = gameTick(simulation) + ready
}

export function referee(simulation: Play) {
  const { game } = simulation
  if (game.held) return
  const now = gameTick(simulation)
  if (game.phase === 'fight') {
    const wet = penguins(simulation).map((entity) => entity.get(penguin)!.wetAt)
    const first = Math.max(...wet)
    // A moment's grace, so that a penguin who follows the other one in shares the round.
    if (!first || now < first + 12) return
    game.winner = wet.every(Boolean) ? -1 : wet.findIndex((at) => !at)
    game.phase = 'over'
    game.until = now + 100
    if (game.winner < 0) return void popup(simulation, 'bothWet')
    game.scores[game.winner]! += 1
    popup(simulation, 'takesRound', { player: game.winner })
    return
  }
  if (now < game.until) return
  if (game.phase === 'ready') {
    // The first round's clocks start here. A round that waited for a player keeps the ones it has.
    game.phase = 'fight'
    game.crackAt = Math.max(game.crackAt, now + 100)
    game.fishAt = Math.max(game.fishAt, now + 150)
    simulation.trigger(Moments.go, { position2D: { x: 120, y: 120 } })
    return
  }
  if (game.phase === 'over' && game.winner >= 0 && game.scores[game.winner]! >= roundsToWin) {
    game.phase = 'crown'
    game.until = now + 260
    popup(simulation, 'champion', { player: game.winner })
    simulation.trigger(Moments.crown, { position2D: { x: 120, y: 120 } })
    return
  }
  // A new match follows the crown, because an online game that ends with win() leaves its room.
  if (game.phase === 'crown') game.scores = [0, 0]
  Object.assign(game, { phase: 'ready', until: now + ready, winner: -1, tiles: newTiles(), fish: null })
  Object.assign(game, { crackAt: 0, fishAt: 0, round: game.round + 1 })
  resetPenguins(simulation)
}
