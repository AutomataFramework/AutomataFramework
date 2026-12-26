import { type GameDefinition, type HostPort, hostSuite, memoryHost } from '@automataframework/core'
import { browserHost } from '@automataframework/shell'

export function testPlatform<GameState>(game: GameDefinition<GameState>) {
  if (!new URLSearchParams(location.search).has('memory')) return { game, options: {} }
  const calls: string[] = []
  const memory = memoryHost({ owned: ['key'] })
  memory.screen.safeArea.right = 16
  const key = 'automata:test-game:settings'
  const host: HostPort = {
    ...memory,
    storage: {
      ...memory.storage,
      async open(id) {
        calls.push('open ' + id)
        await hostSuite(browserHost)
        await memory.storage.open(id)
        memory.storage.write(key, JSON.stringify({ language: 'en', graphics: 'low', motion: 2 }))
        return memory.storage.open(id)
      },
    },
    async ready() {
      calls.push('ready')
    },
  }
  Object.assign(window, {
    platformState: async () => {
      const values = await memory.storage.open('test-game')
      return { calls, save: values.get('automata:test-game:save:1'), settings: values.get(key) }
    },
  })
  const probe = {
    name: 'startup',
    build() {
      calls.push('build ' + document.documentElement.lang)
    },
    async openRenderer() {
      calls.push('renderer')
    },
  }
  const observed: GameDefinition<GameState> = {
    ...game,
    modules: [...(game.modules ?? []), probe],
    start(start, simulation) {
      calls.push('simulation ' + start.owned?.join())
      return game.start?.(start, simulation)
    },
  }
  return { game: observed, options: { host } }
}
