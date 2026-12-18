import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function onlineGame(most = 2) {
  const dir = templateGame()
  function edit(path: string, update: (file: Record<string, unknown>) => void) {
    const file = join(dir, 'public', path)
    const value = JSON.parse(readFileSync(file, 'utf8'))
    update(value)
    writeFileSync(file, JSON.stringify(value))
  }
  const entry = { id: 'online', kind: 'online', path: 'config/online.json' }
  edit('automata.json', (file) => (file['content'] as unknown[]).push(entry))
  edit('screens/flow.json', (flow) => {
    flow['players'] = { least: 1, most }
    Object.assign(flow['screens'] as object, { together: { screen: 'join', on: { start: 'play', back: 'menu' } } })
  })
  return (settings: object, language = 'en') => {
    writeFileSync(
      join(dir, 'public', entry.path),
      JSON.stringify({ format: 1, id: 'online', kind: 'online', ...settings }),
    )
    return cli(dir, ['check'], { LANG: language })
  }
}

test('online play needs two places and a transport', async () => {
  expect((await onlineGame(1)({ sameBrowser: true })).said).toContain('players.most')
  const check = onlineGame()
  expect((await check({})).said).toContain('room server')
  expect((await check({ channel: 'demo', sameBrowser: false })).said).toContain('room server')
  expect((await check({ sameBrowser: true, channel: 'demo' })).code).toBe(0)
})

test('online settings reject unknown keys even with a valid transport', async () => {
  const result = await onlineGame()({ sameBrowser: true, chanel: 'demo' })
  expect(result.code).toBe(1)
  expect(result.said).toContain('config/online.json')
})

test.each([
  ['en', 'two places', 'room server', 'Set', 'Add'],
  ['es', 'dos plazas', 'servidor de salas', 'establece', 'Añade'],
  ['pt', 'duas vagas', 'servidor de salas', 'defina', 'Adicione'],
  ['ja', '2人分', 'ルームサーバー', '設定', '追加'],
  ['ko', '두 자리', '방 서버', '설정', '추가'],
  ['zh', '两个玩家席位', '房间服务器', '设为', '添加'],
] as const)('online errors and fixes use %s', async (language, places, server, set, add) => {
  const { said } = await onlineGame(1)({}, language)
  for (const word of [places, server, set, add, 'players.most', 'sameBrowser']) expect(said).toContain(word)
})

test.each([
  'https://example.org',
  'wss://example.org',
  'ws://localhost:9000',
  'http://127.0.0.1:9000',
  'ws://127.0.0.1',
  'http://localhost',
])('check accepts %s', async (server) => {
  expect(await onlineGame()({ server })).toMatchObject({ code: 0 })
})

test.each([
  'ws://localhost.example.org',
  'http://localhost@evil.org',
  'http://example.org',
  'ftp://localhost',
  'wrong',
])('check rejects %s even with a demo channel', async (server) => {
  const result = await onlineGame()({ server, sameBrowser: true })
  expect(result.code).toBe(1)
  expect(result.said).toContain('config/online.json')
})
