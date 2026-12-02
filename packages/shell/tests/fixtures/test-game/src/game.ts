import { clear, drawCircle, drawRect, drawText } from '@automataframework/2d'
import { type Game, buzz, content, cue, isDown, lose, playSound, stick, win } from '@automataframework/core'

type Level = { stars: [number, number][]; seconds: number }
/** One player's square. `jumping` counts the ticks Jump was held. */
type Body = { x: number; y: number; jumping: number }
/** `episode` is the one played; `carried` is the stars caught in the episodes before it, handed on by `carry`. */
type Mine = {
  bodies: Body[]
  stars: [number, number][]
  score: number
  ticksLeft: number
  seconds: number
  episode: string
  carried: number
}

/**
 * Catch every star before the time runs out. Each player moves their own square with their own keys; the first player
 * can also hold a finger or the mouse on the picture, move with a two-finger scroll and jump with a right click.
 * Player 1 is a square, player 2 a circle, so they differ by shape.
 */
export const game: Game<Mine> = {
  init(start) {
    // Episode two has its own level; it starts knowing how many stars were caught before it.
    const level = content<Level>(start.episode === 'two' ? 'level-2' : 'level')
    return {
      episode: start.episode ?? 'one',
      carried: (start.carried as { stars?: number } | undefined)?.stars ?? 0,
      bodies: Array.from({ length: start.players }, (_, n) => ({ x: 40, y: 170 + n * 60, jumping: 0 })),
      stars: level.stars,
      score: 0,
      ticksLeft: level.seconds * 60,
      seconds: level.seconds,
    }
  },
  update(state) {
    const me = state.game
    // Music from the first tick; a point plays a sound and a win buzzes the phone. Each only writes a line in a list.
    if (state.tick === 0) playSound('music', { bus: 'music', loop: true })
    for (const [player, body] of me.bodies.entries()) {
      const pointing = player === 0 && isDown('pointer')
      const [dx, dy] = pointing
        ? [stick('pointer')[0] - body.x - 8, stick('pointer')[1] - body.y - 8]
        : stick('move', player)
      const length = Math.hypot(dx, dy)
      if (length > 0) {
        body.x += (dx / Math.max(1, length)) * 3
        body.y += (dy / Math.max(1, length)) * 3
        // The square stays in the 640 by 360 picture: held against an edge, it waits there.
        body.x = Math.min(Math.max(body.x, 0), 640 - 16)
        body.y = Math.min(Math.max(body.y, 0), 360 - 16)
      }
      if (isDown('jump', player)) body.jumping += 1
      me.stars = me.stars.filter(([sx, sy]) => {
        const caught = Math.hypot(sx - body.x - 8, sy - body.y - 8) < 14
        if (caught) {
          me.score += 1
          playSound('point')
          // Seen and heard: shown as words, played as a sound, and read aloud, as the player has them on.
          cue('starCaught', { side: sx < body.x ? 'left' : 'right' })
        }
        return !caught
      })
    }
    me.ticksLeft -= 1
    // The Time chip shows whole seconds left, counting down.
    me.seconds = Math.max(0, Math.ceil(me.ticksLeft / 60))
    // Used by the tests: the game's own code failing, so the screens around it must carry on.
    if ((globalThis as { throwAt?: number }).throwAt === state.tick + 1)
      throw new Error('The test game broke on purpose.')
    if (me.stars.length === 0) {
      buzz(80)
      win(state)
    } else if (me.ticksLeft <= 0) lose(state)
    return state
  },
  carry: (state) => ({ stars: state.game.carried + state.game.score }),
  draw(state) {
    const me = state.game
    clear('#1c2b3a')
    drawRect(0, 330, 640, 30, '#2f4a3a')
    for (const [sx, sy] of me.stars) drawCircle(sx, sy, 9, '#ffd23f')
    for (const [player, body] of me.bodies.entries()) {
      if (player === 0) drawRect(body.x, body.y, 16, 16, '#ffffff')
      else drawCircle(body.x + 8, body.y + 8, 8, '#ffffff')
      drawText(`${player + 1}`, body.x + 4, body.y - 14, { size: 12, color: '#ffffff' })
    }
    drawText(`${me.score}`, 12, 340, { size: 14, color: '#ffffff' })
  },
}
