import { run3D } from '../../../src/index.ts'
import { rooms, game } from './rooms.ts'
const params = new URLSearchParams(location.search)
const room = params.get('room') ?? 'retro'
const look = params.get('look') === 'plain' || (!params.has('look') && params.has('plain')) ? 'plain' : 'automata'
for (const button of document.querySelectorAll<HTMLButtonElement>('aside button')) {
  const active = button.name === 'room' ? (room === 'retro' ? 'retro' : 'modern') : look
  button.setAttribute('aria-pressed', String(active === button.value))
  button.addEventListener('click', () => {
    const next = new URL(location.href)
    next.searchParams.delete('plain')
    next.searchParams.set('room', room)
    next.searchParams.set('look', look)
    next.searchParams.set(button.name, button.value)
    location.assign(next)
  })
}
async function start(look3D = look) {
  let x = -1.7
  const stage = await run3D(
    game(() => x, room),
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
