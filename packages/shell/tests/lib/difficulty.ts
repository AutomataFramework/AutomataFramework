import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
function changeFile(dir: string, path: string, change: (data: Record<string, unknown>) => unknown) {
  const file = join(dir, path)
  writeFileSync(file, JSON.stringify(change(JSON.parse(readFileSync(file, 'utf8')))))
}
export function levels(dir: string) {
  const file = {
    id: 'levels',
    kind: 'difficulty',
    format: 1,
    default: 'steady',
    levels: ['gentle', 'steady', 'hard'].map((id) => ({ id, name: id, says: id + 'Says' })),
  }
  writeFileSync(join(dir, 'levels.json'), JSON.stringify(file))
  changeFile(dir, 'automata.json', (data) => ({
    ...data,
    extensions: ['difficulty'],
    content: [...(data.content as unknown[]), { kind: file.kind, id: file.id, path: 'levels.json' }],
  }))
  changeFile(dir, 'config/page.json', (data) => ({
    ...data,
    difficulty: 'levels',
    ruleMemory: 'game.memory',
    turnSideways: false,
  }))
  changeFile(dir, 'screens/access.json', (data) => ({ ...data, items: [{ type: 'list', from: 'difficulty' }] }))
}

export function plusGame(dir: string) {
  levels(dir)
  changeFile(dir, 'content/episodes.json', (data) => ({
    ...data,
    episodes: (data.episodes as unknown[]).slice(0, 1),
    editions: (data.editions as unknown[]).slice(0, 1),
  }))
  changeFile(dir, 'automata.json', (data) => ({
    ...data,
    content: (data.content as { episode?: string }[]).filter((one) => one.episode !== 'two'),
  }))
  changeFile(dir, 'content/level.json', (data) => ({ ...data, stars: [[130, 170]] }))
  changeFile(dir, 'screens/flow.json', (data) => {
    const screens = data.screens as Record<string, { on: Record<string, string> }>
    screens.menu!.on['new-game-plus'] = 'play'
    screens.credits!.on = { done: 'plus', back: 'plus' }
    return {
      ...data,
      screens: {
        ...screens,
        plus: { screen: 'new-game-plus', on: { 'new-game-plus': 'play', 'main-menu': 'menu' } },
      },
    }
  })
  changeFile(dir, 'screens/menu.json', (data) => ({
    ...data,
    items: [
      ...(data.items as unknown[]).slice(0, 1),
      { type: 'button', id: 'plus', label: 'newGamePlus', does: 'new-game-plus', when: 'can-plus' },
      ...(data.items as unknown[]).slice(1),
    ],
  }))
  changeFile(dir, 'screens/credits-screen.json', (data) => ({
    ...data,
    items: [{ type: 'list', from: 'credits', scrolls: true }],
  }))
}
