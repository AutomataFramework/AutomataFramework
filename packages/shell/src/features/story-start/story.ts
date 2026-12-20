import { runCommandsNow, provide, type Context, type Game } from '@automataframework/core'
import { atom, computed } from 'nanostores'
import type { Difficulty, GamePort, Host, View } from '../host/host.ts'
import type { createSettings } from '../settings/settings.ts'
import type { createSession } from '../play/session.ts'
import { ruleMemory } from '../story-port/memory.ts'
import { plusOfferScreen } from '../plus-offer/offer.ts'

export function wireStory<GameState>(parts: {
  session: ReturnType<typeof createSession<GameState>>
  settings: ReturnType<typeof createSettings>
  file: Difficulty | undefined
  path: string | undefined
  ui: Host['ui']
  game: Game<GameState>
  own: Context
}) {
  const { session, settings, file, ui } = parts
  const canPlus = computed(session.savesChanged, session.canPlus)
  const screen = (name: string) => (name === 'new-game-plus' ? plusOfferScreen(canPlus.get()) : undefined)
  const port: Pick<GamePort, 'canPlus' | 'difficulty'> = { canPlus }
  const online = () => !!session.online?.play.state
  let running = false
  const read = ui.difficulty?.read
  if (!file || !read) return { screen, port, show: () => {} }
  const valid = (id: string) => file.levels.some((one) => one.id === id)
  const remembered = () => (valid(settings.get('difficulty')) ? settings.get('difficulty') : file.default)
  const level = atom(remembered())
  const current = () => read(file, ruleMemory(session.state(), parts.path, 0))
  const active = () => running && !session.state().outcome
  function apply(id: string) {
    const command = { name: 'difficulty.set', params: { level: id } }
    provide(parts.own, () => runCommandsNow(parts.game, session.state(), 0, [command]))
  }
  const { newGame, forget } = session
  session.newGame = () => {
    newGame()
    const id = remembered()
    if (!online() && id !== file.default) apply(id)
  }
  session.forget = () => {
    running = false
    forget()
  }
  port.difficulty = {
    file,
    level,
    pick(id) {
      if (online() || !valid(id)) return
      settings.set('difficulty', id)
      if (active()) {
        apply(id)
        session.playSaved.set(false)
      }
      level.set(active() ? current() : id)
    },
  }
  function show(view: View) {
    if (view.kind === 'play') running = !online()
    if (view.kind === 'screen') level.set(online() ? file!.default : active() ? current() : remembered())
  }
  return { screen, port, show }
}
