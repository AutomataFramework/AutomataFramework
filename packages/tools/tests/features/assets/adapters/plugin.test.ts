import { expect, test } from 'bun:test'
import { game, token } from '../../../lib/adapters.ts'
import { loadCommands } from '../../../../src/commands/registry.ts'

test('T-16 project adapters appear once and duplicate names stop loading', async () => {
  using project = game()
  const result = await project.run('adapters')
  expect(result.said).toContain('library  pbr  none  free  ready')
  expect(result.said).toContain('studio  pbr  api-key  paid  ready')
  expect(result.said).not.toContain(token)
  delete project.io.env.STUDIO_KEY
  project.settings({ off: ['library'] })
  const missing = await project.run('adapters')
  expect(missing.said).toContain('needs STUDIO_KEY')
  expect(missing.said).toContain('free  off')
  project.configure('library,library')
  await expect(loadCommands(project.cwd)).rejects.toThrow('Asset adapter library is declared by both')
})
