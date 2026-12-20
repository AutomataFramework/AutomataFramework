import { badgeClock } from '../hud-show/show.ts'
import { wheelInput } from '../wheel-input/wheel.ts'
import { ruleMemory } from '../story-port/memory.ts'
import { storyPort, storyAt } from '../story-port/story.ts'
import { type Context, type Game, type State, content, provide, runCommandsNow } from '@automataframework/core'
import { type Events, hudSignals } from '../bus/bus.ts'
import type { PageFile } from '../formats/formats.ts'
import type { SelectFile } from '../game-formats/formats.ts'
import type { GamePort, View } from '../host/host.ts'
import type { ReadableAtom } from 'nanostores'
import type { createGameScreens } from '../select-stack/screens.ts'
import type { commandFeed } from '../play-input/commands.ts'
import type { Session } from '../play/session.ts'
export function wireGame<GameState>(parts: {
  story?: ReturnType<typeof storyPort>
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
  const story = parts.story ?? storyPort()
  const show: GamePort['show'] = (screen) => !story.held.get() && screens.show(screen)
  story.talk.listen((value) => session.reader?.inPlay(playing() && !screens.open.get() && !value))
  const playing = () => view.get().kind === 'play'
  const online = () => !!session.online?.play.state
  const localPlayer = () => session.online?.play.lobby?.place ?? 0
  const owner = () => screens.open.get()?.player ?? localPlayer()
  const signal = hudSignals(parts.events)
  let peeking = false
  let pressed = new Set<number>()
  const wheel = wheelInput(feed, screens.holders, online, localPlayer, parts.select, () => signal('wheel'))
  view.listen((current, previous) => {
    if (current.kind === 'play' && previous?.kind === 'screen' && previous.paused) signal('resume', 'hud.peek')
    if (playing()) return
    story.clear()
    screens.close()
    wheel.finish(false)
    peeking = false
    pressed.clear()
  })
  screens.open.listen((screen, previous) => {
    if (screen) wheel.finish(false)
    if (!screen && playing()) signal(...(previous?.type === 'select' ? ['resume', 'hud.peek'] : ['resume']))
    session.reader?.inPlay(playing() && !screen && !story.talk.get())
    if (!screen) session.reader?.forget('game-screen')
  })
  parts.events.on('feedback', (items) => {
    for (const item of items)
      if (
        item.type === 'screen' &&
        (item.open === 'shop' || item.open === 'crafting') &&
        (!online() || item.player === undefined || item.player === localPlayer())
      )
        show({ type: item.open, id: item.id, player: item.player ?? localPlayer() })
  })
  feed.watch((inputs) => {
    if (!playing()) return
    story.watch(inputs, online() ? localPlayer() : undefined)
    const file = story.held.get() ? undefined : parts.select()
    let peek = false
    const down = new Set<number>()
    let picked: number | undefined
    inputs.forEach((input, player) => {
      if (input.away || (online() && player !== localPlayer())) return
      peek ||= input.down.includes('peek')
      if (input.down.includes('select')) {
        down.add(player)
        if (file && !pressed.has(player)) {
          if (screens.open.get()?.type === 'select') screens.close()
          else if (!screens.open.get()) screens.show({ type: 'select', id: file.id, player })
        }
      }
      if (file?.wheel && input.down.includes('wheel')) picked ??= player
    })
    if (peek && !peeking) signal('hud.peek')
    peeking = peek
    pressed = down
    if (story.held.get()) wheel.finish(false)
    else if (!screens.open.get()) wheel.read(picked, inputs)
  })
  return {
    ...screens,
    talkLog: () => storyAt(session.state(), parts.page.talks)?.log ?? [],
    held: story.held,
    talk: story.talk,
    pressed: story.pressed,
    down: story.down,
    show,
    select: parts.select,
    state: session.state,
    frame: () => {
      if (playing() || view.get().kind === 'replay')
        story.draw(parts.game, session.state(), parts.page.talks, online() ? localPlayer() : undefined)
      if (!online() && playing() && session.reader && parts.select()) feed.frame(session.reader.read)
    },
    badgeShare: badgeClock(parts.events),
    wheel,
    speed: wheel.speed,
    memory(player = owner()) {
      return ruleMemory(session.state(), parts.page.ruleMemory, player)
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
