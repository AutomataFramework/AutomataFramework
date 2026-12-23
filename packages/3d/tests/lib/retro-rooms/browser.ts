import { playFixture } from '../play.ts'

import { rooms, game } from './rooms.ts'
async function start(look3D: string) {
  let x = -1.7
  const stage = await playFixture(
    game(() => x),
    { manifest: { ...rooms, look3D } },
  )
  stage.pause()
  stage.limitPixelRatio(1)
  stage.drawNow()
  return {
    stage,
    move(next: number) {
      x = next
      stage.drawNow()
    },
  }
}
declare global {
  interface Window {
    walkTo: (x: number) => void
    beautify: typeof start
  }
}
window.beautify = start
