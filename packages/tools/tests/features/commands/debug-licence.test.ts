// PG-f N10: a game built with the starter's own build keeps the `?debug` library's licence line atop each of its
// chunks. The library's MIT licence asks that its notice goes with every copy, and a game's minifier drops comments.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'bun:test'
import { builtTemplate } from '../../lib/built-game.ts'

test('each chunk of the ?debug library in a built game starts with its licence line', async () => {
  const dist = join(await builtTemplate(), 'dist', 'assets')
  const chunks = readdirSync(dist)
    .filter((name) => name.endsWith('.js'))
    .map((name) => ({ name, code: readFileSync(join(dist, name), 'utf8') }))
  // The library's chunks: its wrapper (whose errors start "jsimgui:") and Dear ImGui's own compiled code (`GImGui`).
  const debug = chunks.filter((chunk) => /jsimgui:|GImGui/.test(chunk.code))
  expect(debug.length).toBeGreaterThanOrEqual(2)
  for (const chunk of debug) expect(chunk.code.slice(0, 120), chunk.name).toStartWith('/*! jsimgui (c) 2025 Mori')
}, 180_000)
