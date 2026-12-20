import { run3D } from '../../../src/index.ts'
import { rooms, game } from './rooms.ts'
async function start(look3D: string) {
  let x = -1.7
  const stage = await run3D(
    game(() => x, new URLSearchParams(location.search).get('room') ?? 'retro'),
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
