import type { Game, Inputs, State } from '@automataframework/core'
import { atom } from 'nanostores'
import type { GamePort, OpenTalk } from '../host/host.ts'

export function storyAt(state: unknown, path = 'game.talks') {
  let source: unknown = state
  for (const key of path.split('.')) source = (source as Record<string, unknown> | undefined)?.[key]
  return source as { open?: Record<number, OpenTalk>; log?: ReturnType<GamePort['talkLog']> } | undefined
}
export function storyPort() {
  const held = atom(false)
  const talk = atom<ReturnType<GamePort['talk']['get']>>(null)
  const down = new Map<number, Set<string>>()
  const fresh = new Map<number, Set<string>>()
  function watch(inputs: Inputs, local?: number) {
    inputs.forEach((input, player) => {
      if (local !== undefined && player !== local) return
      const actions = new Set(input.away ? [] : input.down)
      const waiting = fresh.get(player) ?? new Set<string>()
      for (const action of actions) if (!down.get(player)?.has(action)) waiting.add(action)
      fresh.set(player, waiting)
      down.set(player, actions)
    })
  }
  function draw<GameState>(
    game: Pick<Game<GameState>, 'holds'>,
    state: State<GameState>,
    path = 'game.talks',
    local?: number,
  ) {
    if (!game.holds && path === 'game.talks' && !Object.hasOwn(state.game ?? {}, 'talks') && !talk.get() && !held.get())
      return
    const players = local === undefined ? state.players.map(({ id }) => id) : [local]
    held.set(players.length > 0 && players.every((player) => game.holds?.(state, player)))
    const open = storyAt(state, path)?.open
    const player = players.filter((id) => open?.[id]).toSorted((a, b) => a - b)[0]
    const next = player === undefined ? null : { player, talk: open![player]! }
    if (JSON.stringify(next) !== JSON.stringify(talk.get())) talk.set(structuredClone(next))
  }
  return {
    held,
    talk,
    draw,
    watch,
    clear() {
      down.clear()
      fresh.clear()
      held.set(false)
      talk.set(null)
    },
    pressed: (action: string, player = 0) => fresh.get(player)?.delete(action) ?? false,
    down: (action: string, player = 0) => down.get(player)?.has(action) ?? false,
  }
}
