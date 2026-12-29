import { readAsset, startGame } from '@automataframework/shell'
import { play } from './play.ts'

const firstPerson = new URLSearchParams(location.search).get('rig') === 'firstPerson'
const game = await play(readAsset, false)
if (firstPerson) {
  document.title = 'First-person camera'
  const { __automataWords } = globalThis as { __automataWords?: Record<string, unknown> }
  startGame(game, {
    messages: { ...__automataWords, gameName: () => document.title, statusLabel: () => 'First person' },
  })
} else startGame(game)
