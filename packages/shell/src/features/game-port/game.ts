import type { Context, Game, State, RuleMemory } from '@automataframework/core'
import { content, provide, runCommandsNow } from '@automataframework/core'
import type { Events } from '../bus/bus.ts'
import type { PageFile } from '../formats/formats.ts'
import type { SelectFile } from '../game-formats/formats.ts'
import type { GamePort, View } from '../host/host.ts'
import type { ReadableAtom } from 'nanostores'
import type { createGameScreens } from '../select-menu/screens.ts'
import type { commandFeed } from '../play-input/commands.ts'
import type { Session } from '../play/session.ts'

export function wireGame<GameState>(parts: {
  own: Context
  game: Game<GameState>
  page: Partial<PageFile>
  events: Events
  session: Pick<Session, 'reader' | 'playSaved' | 'online'> & { state(): State<GameState> }
  screens: ReturnType<typeof createGameScreens>
  feed: ReturnType<typeof commandFeed>
  view: ReadableAtom<View>
  select(): SelectFile | undefined
}): GamePort & { frame(): void; speed(): number } {
  const { own, session, screens, feed, view } = parts
  const playing = () => view.get().kind === 'play'
  const online = () => !!session.online?.play.state
  const localPlayer = () => session.online?.play.lobby?.place ?? 0
  const owner = () => screens.open.get()?.player ?? localPlayer()
  const signal = (...names: string[]) =>
    parts.events.emit(
      'feedback',
      names.map((name) => ({ type: 'hud', name })),
    )
  let peeking = false
  let spinning = false
  let wheelSpeed = 1
  let pressed = new Set<number>()
  function wheel(player?: number, options?: SelectFile['wheel']) {
    if (!spinning && options) signal('wheel')
    spinning = !!options
    feed.wheel(player)
    screens.holders.set('wheel', options?.play === 'hold')
    wheelSpeed = options && options.play !== 'hold' ? (options.speed ?? 25) / 100 : 1
  }
  view.listen((current, previous) => {
    if (current.kind === 'play' && previous?.kind === 'screen' && previous.paused) signal('resume', 'hud.peek')
    if (playing()) return
    screens.close()
    wheel()
    peeking = false
    pressed.clear()
  })
  screens.open.listen((screen, previous) => {
    if (!screen && playing()) signal(...(previous?.type === 'select' ? ['resume', 'hud.peek'] : ['resume']))
    session.reader?.inPlay(playing() && !screen)
    if (!screen) session.reader?.forget('game-screen')
  })
  parts.events.on('feedback', (items) => {
    for (const item of items)
      if (
        item.type === 'screen' &&
        (item.open === 'shop' || item.open === 'crafting') &&
        (!online() || item.player === undefined || item.player === localPlayer())
      )
        screens.show({ type: item.open, id: item.id, player: item.player ?? localPlayer() })
  })
  feed.watch((inputs) => {
    if (!playing()) return
    const file = parts.select()
    let peek = false
    const down = new Set<number>()
    let picked: number | undefined
    inputs.forEach((input, player) => {
      if (input.away || (online() && player !== localPlayer())) return
      peek ||= input.down.includes('peek')
      if (file && input.down.includes('select')) {
        down.add(player)
        if (!pressed.has(player)) {
          if (screens.open.get()?.type === 'select') screens.close()
          else if (!screens.open.get()) screens.show({ type: 'select', id: file.id, player })
        }
      }
      if (file?.wheel && input.down.includes('wheel')) picked ??= player
    })
    if (peek && !peeking) signal('hud.peek')
    peeking = peek
    pressed = down
    if (picked !== undefined && !screens.open.get()) wheel(picked, file?.wheel)
    else wheel()
  })
  return {
    ...screens,
    select: parts.select,
    state: session.state,
    frame: () => {
      if (!online() && playing() && session.reader && parts.select()) feed.frame(session.reader.read)
    },
    speed: () => wheelSpeed,
    memory(player = owner()) {
      let value: unknown = session.state()
      const path = parts.page.ruleMemory ?? 'game.rules'
      for (const key of path.replaceAll('{player}', String(player)).split('.')) {
        if (!value || typeof value !== 'object' || !Object.hasOwn(value, key))
          throw new Error(`No rule memory at "${path}".`)
        value = (value as Record<string, unknown>)[key]
      }
      return value as RuleMemory
    },
    file(kind, id) {
      const file = provide(own, () => content<{ kind: string }>(id))
      return file.kind === kind ? file : undefined
    },
    command(name, params, player = owner()) {
      if (!playing() || session.state().outcome) return
      const command = params ? { name, params } : { name }
      if (online() || screens.holders.free()) return feed.enqueue(player, command)
      provide(own, () => runCommandsNow(parts.game, session.state(), player, [command]))
      session.playSaved.set(false)
    },
  }
}
