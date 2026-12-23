import { test } from 'bun:test'
import { execFileSync } from 'node:child_process'

test('S22 importing 3D games and the starter in plain Node loads no GPU or PixiJS modules', () => {
  execFileSync('node', ['tests/looks/node-import.mjs'], { stdio: 'inherit' })
}, 30_000)
