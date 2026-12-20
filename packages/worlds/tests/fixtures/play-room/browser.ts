import { createContext, provide, newState, step } from '@automataframework/core'
import { bodyPosition3D } from '@automataframework/physics'
import { playRoom, start } from './game.ts'

const own = createContext()
const { game } = playRoom()
let state = provide(own, () => newState(game, start))
const canvas = document.querySelector('canvas')!
const paint = canvas.getContext('2d')!
function frame(tick: number) {
  return provide(own, () => {
    while (state.tick < tick) {
      const down = state.game.play.appearedAt < 0 ? ['right'] : ['left']
      state = step(game, state, [{ down, sticks: {} }])
    }
    const { x, y } = bodyPosition3D('player')
    paint.fillStyle = '#162132'
    paint.fillRect(0, 0, 360, 300)
    paint.fillStyle = '#627e91'
    paint.fillRect(12, 145, 280, 32)
    paint.fillStyle = '#e9a049'
    paint.fillRect(88, 65, 24, 80)
    paint.fillStyle = '#55d8ab'
    paint.fillRect(222, 65, 3, 80)
    paint.fillRect(222, 65, 25, 14)
    paint.fillStyle = '#fff6da'
    paint.beginPath()
    paint.roundRect(212 + x * 35, 124 - y * 35, 20, 42, 10)
    paint.fill()
    const { play, life, levels } = state.game
    return { x, y, play, respawn: life.respawn, door: levels.queue[0] }
  })
}
declare global {
  interface Window {
    playFrame: typeof frame
  }
}
window.playFrame = frame
