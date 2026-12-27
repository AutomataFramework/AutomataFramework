import { test } from 'bun:test'
import { execFileSync } from 'node:child_process'

test('API pages match the exports and signatures of every package', () => {
  execFileSync('node', ['scripts/api-docs.ts', '--check'], { stdio: 'inherit' })
}, 60000)
