// The blockout as a game: its rules, and its draw (the 3D stage), as a 3D game is written.
import { type Game, type Level, content } from '@automataframework/core'
import { camera3d, drawBox, drawLevel, drawPlayer } from '@automataframework/3d'
import { bodyAt, sceneQuery } from '@automataframework/physics'
import { type Blockout, rules } from './play.ts'

export const game: Game<Blockout> = {
  ...rules,
  draw(state) {
    const level = content<Level>('level')
    camera3d(state, { level, target: state.game.player, query: sceneQuery() })
    drawLevel(level)
    if (!state.game.gateOpen) drawBox([38, 1.5, 0], [0.5, 3, 10], '#4a4f57')
    if (state.game.crate !== null) drawBox(bodyAt(state.game.crate), [1, 1, 1], '#c08040')
    drawPlayer(state.game.player)
  },
}
