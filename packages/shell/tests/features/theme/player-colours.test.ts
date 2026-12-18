// The colours that matter follow the palette (owner 2026-12-08): a game reads the players' colours for the palette that
// is on, and hears when the player changes it. Normal gives the theme's own colours, unchanged.
import { expect, test } from 'bun:test'
import { lookOf, playerColours, showPlayers, softLook } from '../../../src/features/theme/default.ts'

const theme = {
  format: 1 as const,
  id: 'theme',
  kind: 'theme' as const,
  colours: { player: ['#ffec27', '#c2410c'] },
  palettes: { red: { player: ['#56b4e9', '#e69f00'] } },
}

test('before a game starts, the players have the Soft look colours', () => {
  expect(playerColours.get()).toEqual(softLook.colours.player)
})

test('a game reads the theme colours on Normal, and the palette colours once one is picked', () => {
  showPlayers(lookOf(theme, 0))
  expect(playerColours.get()).toEqual(['#ffec27', '#c2410c', '#0f7b6c', '#a21caf'])
  showPlayers(lookOf(theme, 1))
  expect(playerColours.get()).toEqual(['#56b4e9', '#e69f00', '#3b0fb0', '#8f1d4f'])
  // A palette the theme leaves out gives the shell's own colours for it.
  showPlayers(lookOf(theme, 3))
  expect(playerColours.get()).toEqual(lookOf(undefined, 3).colours.player)
  showPlayers(lookOf(theme, 0))
  expect(playerColours.get()).toEqual(['#ffec27', '#c2410c', '#0f7b6c', '#a21caf'])
})

test('a listener hears a new palette, and not the same palette shown again', () => {
  showPlayers(lookOf(theme, 0))
  const heard: string[][] = []
  const unlisten = playerColours.listen((colours) => heard.push([...colours]))
  showPlayers(lookOf(theme, 0))
  showPlayers(lookOf(theme, 1))
  expect(heard).toEqual([['#56b4e9', '#e69f00', '#3b0fb0', '#8f1d4f']])
  unlisten()
})
