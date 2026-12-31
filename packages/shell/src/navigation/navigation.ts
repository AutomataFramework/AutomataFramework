import type { NavigationOptions } from './options.ts'
import type { Screen } from '../formats/screen-schemas.ts'

export function roomNavigation(
  { flow, online, local, session }: Pick<NavigationOptions, 'flow' | 'online' | 'local' | 'session'>,
  show: () => void,
) {
  let panel = ''
  let started = false
  let waiting = false
  const play = online?.play
  function open(name: string) {
    panel = name
    show()
  }
  function sync() {
    if (!online || !play) return
    online.update()
    if (online.showingDeparture()) return
    if (play.state && !started) {
      started = true
      waiting = false
      local?.alone(play.lobby?.place)
      flow.play()
      return open('')
    }
    if (started && !play.state) {
      started = false
      flow.to('menu')
    }
    if (play.state) return
    const next = play.dialog || (play.lobby ? 'room' : '')
    if (next && next !== panel) {
      waiting = false
      open(next)
    }
  }
  function send(event: string) {
    if (!local) return false
    if (event === 'single-player' && !started) {
      local.alone()
      flow.play()
      session.newGame()
      open('')
      return true
    }
    if (event === 'multiplayer') {
      session.drop()
      if (play) open('multiplayer')
      else {
        flow.join()
        show()
      }
      return true
    }
    if (!play) return false
    if ((started || panel) && (event === 'win' || event === 'lose')) {
      started = waiting = false
      panel = ''
      flow.play()
      return false
    }
    if (event === 'leave-room') {
      play.leave()
      started = waiting = false
      flow.to('menu')
      open('multiplayer')
      return true
    }
    if (!panel) return started && ['players', 'save', 'load', 'main-menu'].includes(event)
    if (event === 'back' || event === 'room-ok') {
      waiting = false
      if (play.dialog && !['onlineNoServer', 'onlineWaking', 'onlineCouldNotReturn'].includes(play.dialog)) {
        play.ok()
        open(play.lobby ? 'room' : 'code')
      } else {
        play.leave()
        open(panel === 'multiplayer' ? '' : 'multiplayer')
      }
    } else if (!waiting) {
      if (event === 'play-together') {
        flow.join()
        open('')
      } else if (event === 'join-room') open('code')
      else if (event === 'room-ready') play.ready()
      else if (event === 'make-room' || event.startsWith('code-') || event === 'room-retry') {
        waiting = true
        if (event === 'make-room') play.make()
        else if (event === 'room-retry') play.retry()
        else play.join(event.slice(5))
        open('onlineWaking')
      }
    }
    return true
  }
  return {
    sync,
    send,
    get depth() {
      return panel ? 1 : 0
    },
    screen(): Screen | undefined {
      const name = panel || (started && flow.handles('resume') ? 'game-menu' : '')
      if (name) return { id: 'lobby-' + name, kind: 'screen', format: 2, items: [] }
    },
  }
}
