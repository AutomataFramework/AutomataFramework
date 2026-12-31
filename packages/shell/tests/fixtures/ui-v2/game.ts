import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { canonicalFiles, coreKinds, kindsOf } from '@automataframework/core'
import type { MapGeometryFile } from '../../../../extensions/src/entries/maps.ts'
import { shellKindsWith } from '../../../src/kinds.ts'
import { extensions } from './extensions.ts'
import { changeFile } from '../../lib/change-file.ts'
import { addMarket } from '../../lib/market.ts'
import { buildGame, gameDir, serve, setRoundSeconds } from '../../lib/test-game.ts'

function writeContent(directory: string, bars: boolean, geometry: MapGeometryFile | undefined, replay: boolean) {
  addMarket(directory)
  setRoundSeconds(directory)
  const extra = [
    { kind: 'goals', id: 'quest', goals: [{ id: 'east', words: 'findEast' }] },
    {
      kind: 'map',
      id: 'town',
      ...(geometry ? { format: 3, level: 'one' } : { format: 2, picture: 'spark', size: { width: 640, height: 360 } }),
      legend: [{ id: 'gates', label: 'gates', icon: 'boot' }],
      places: [{ id: 'east', name: 'eastGate', legend: 'gates', position2D: { x: 520, y: 90 }, found: true }],
    },
    ...(geometry
      ? [
          geometry,
          {
            kind: 'places',
            id: 'one',
            doors: [],
            signs: [],
            checkpoints: [{ id: 'forge', position2D: { x: 160, y: 270 } }],
          },
        ]
      : []),
    { kind: 'page', id: 'page', ...(bars && { topBar: {}, controlsBanner: true }) },
  ]
  const entries = extra.map((file) => {
    const path = file.id + '.json'
    writeFileSync(join(directory, path), JSON.stringify({ format: 1, ...file }))
    return { id: file.id, kind: file.kind, path }
  })
  cpSync(join(import.meta.dirname, '../themes/dark.json'), join(directory, 'theme.json'))
  entries.push({ kind: 'theme', id: 'theme', path: 'theme.json' })
  changeFile(directory, 'pack.json', (file) => ({
    ...file,
    tabs: [
      { type: 'inventory', id: 'bag', items: 'items' },
      { type: 'map', id: 'map', map: 'town' },
      { type: 'journal', id: 'journal', goals: 'quest' },
      { type: 'skills', id: 'skills', skills: 'tree' },
      { type: 'shop', id: 'smith' },
    ],
  }))
  if (!replay)
    changeFile(directory, 'screens/hud.json', (file) => ({
      ...file,
      items: [
        { type: 'text', shows: 'game.score', label: 'stars', icon: 'star', where: 'top-left' },
        { type: 'count', shows: 'game.score', label: 'stars', icon: 'heart', of: 3, where: 'top-left' },
        { type: 'text', shows: 'game.seconds', label: 'time', icon: 'circle', where: 'top-left' },
        { type: 'goal', goals: 'quest', where: 'top-left', show: { when: ['always'] } },
        {
          type: 'minimap',
          ...(geometry ? { level: 'game.episode' } : { map: 'town' }),
          where: 'top-right',
          show: { when: ['always'] },
        },
      ],
    }))
  changeFile(directory, 'automata.json', (file) => ({
    ...file,
    extensions: extensions.map((extension) => extension.name),
    content: [...(file['content'] as unknown[]), ...entries],
  }))
  const manifest = readFileSync(join(directory, 'automata.json'), 'utf8')
  const { content } = JSON.parse(manifest) as { content: { path: string }[] }
  const texts: Record<string, string> = { 'automata.json': manifest }
  for (const { path } of content) texts[path] = readFileSync(join(directory, path), 'utf8')
  const kinds = { ...coreKinds, ...shellKindsWith(extensions), ...kindsOf(extensions) }
  for (const [path, text] of Object.entries(canonicalFiles(texts, kinds))) writeFileSync(join(directory, path), text)
}

export async function uiGame(bars = false, geometry?: MapGeometryFile, replay = false) {
  const directory = mkdtempSync(join(gameDir, '../../../node_modules/.ui-v2-'))
  const remove = () => rmSync(directory, { recursive: true, force: true })
  try {
    for (const path of ['index.html', 'messages', 'public'])
      cpSync(join(gameDir, path), join(directory, path), { recursive: true })
    symlinkSync(import.meta.dirname, join(directory, 'src'), 'junction')
    const built = join(directory, 'dist')
    const aliases = replay ? [{ find: './encode.ts', replacement: join(import.meta.dirname, 'replay-encoder.ts') }] : []
    await buildGame(directory, built, undefined, aliases)
    writeContent(built, bars, geometry, replay)
    const server = await serve(built)
    return {
      built,
      url: server.url + '?market&wayfind',
      hudUrl: server.url + '?pack',
      async close() {
        await server.close()
        remove()
      },
    }
  } catch (error) {
    remove()
    throw error
  }
}
