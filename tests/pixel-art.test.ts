import { expect, test } from 'bun:test'
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { main } from '../packages/art/src/bin.ts'
import { blownUp } from '../packages/art/tests/features/clean/blown-up.ts'
import { checkPixelArt } from '../packages/art/src/pixel-cleanup/index.ts'
import { decodePng, encodePng } from '../packages/art/src/lib/png.ts'
import { prepareAsset } from '../packages/world-builder/src/index.ts'
import { pixelProblems } from '../packages/tools/src/check-content/check.ts'
import { cli, templateGame } from '../packages/tools/tests/lib/tools.ts'
import { gate } from '../packages/tools/src/export/check.ts'

test('asset prepare and the build gate reject a marked 2,000-colour picture until make-art cleans it offline', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pixel-game-'))
  try {
    const rgba = new Uint8Array(64 * 64 * 4)
    for (let i = 0; i < 2000; i++) rgba.set([i >> 8, i, 128, 255], i * 4)
    const bytes = encodePng(64, 64, rgba)
    for (const folder of ['public', 'intake']) {
      mkdirSync(join(root, folder))
      writeFileSync(join(root, folder, 'item.png'), bytes)
    }
    const prepare = () =>
      Promise.resolve(
        prepareAsset(root, {
          file: 'intake/item.png',
          id: 'item',
          class: 'decal',
          origin: 'generated',
          clearance: 'Cleared 2026-12-22',
        }),
      )
    const publicProblems = async () => (await gate(root)).problems.filter((problem) => problem.file.includes('item.'))
    expect(await publicProblems()).toEqual([])
    for (const folder of ['public', 'intake'])
      writeFileSync(join(root, folder, 'item.art.json'), JSON.stringify({ maxColours: 8, cell: 1 }))
    expect((await publicProblems())[0]?.message).toContain('2000')
    const limit = 'The picture has 2000 colours. The limit is 8.'
    const found = { path: [], message: limit, fix: 'Reduce the picture to the requested number of colours.' }
    expect(pixelProblems(join(root, 'public'))).toEqual([{ file: 'item.png', ...found }])
    await expect(prepare()).rejects.toMatchObject({
      message: `intake/item.png ${limit} Run make-art clean intake/item.png.`,
      problems: [{ file: 'intake/item.png', ...found }],
    })
    await Promise.all(
      ['public', 'intake'].map(async (folder) => {
        const file = join(root, folder, 'item.png')
        expect(await main(['clean', file], {}, () => {})).toBe(0)
        expect(readFileSync(file)).not.toEqual(bytes)
      }),
    )
    expect(await publicProblems()).toEqual([])
    expect(await prepare()).toBe('public/textures/item')
    writeFileSync(join(root, 'public/item.png'), bytes)
    expect((await publicProblems())[0]?.message).toContain('2000')
    writeFileSync(join(root, 'public/item.art.json'), '{}')
    expect((await publicProblems())[0]?.file).toBe('public/item.art.json')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

for (const softEdge of [false, true])
  test(
    'clean shrinks a noisy local sprite once before both checks' + (softEdge ? ' with a soft edge' : ''),
    async () => {
      const root = mkdtempSync(join(tmpdir(), 'pixel-game-'))
      try {
        const request = { cell: 8, maxColours: softEdge ? 8 : 4 }
        const { png } = blownUp(softEdge)
        expect(checkPixelArt(decodePng(png), request).map(({ rule }) => rule)).toEqual(
          softEdge ? ['colours', 'alpha'] : ['colours'],
        )
        const intake = join(root, 'intake')
        mkdirSync(intake)
        const file = join(intake, 'hero.png')
        const sidecar = join(intake, 'hero.art.json')
        writeFileSync(file, png)
        writeFileSync(sidecar, JSON.stringify(request))
        const cleanAndCheck = async () => {
          expect(await main(['clean', file], {}, () => {})).toBe(0)
          const picture = decodePng(readFileSync(file))
          expect([picture.width, picture.height]).toEqual([16, 16])
          expect(JSON.parse(readFileSync(sidecar, 'utf8'))).toMatchObject(request)
          expect(checkPixelArt(picture, request)).toEqual([])
          cpSync(intake, join(root, 'public'), { recursive: true })
          expect((await gate(root)).problems.filter((problem) => problem.file.includes('hero.'))).toEqual([])
          return picture
        }
        const finished = await cleanAndCheck()
        expect(
          await prepareAsset(root, {
            file: 'intake/hero.png',
            id: 'hero',
            class: 'albedo',
            origin: 'generated',
            clearance: 'Cleared 2026-12-22',
          }),
        ).toBe('public/textures/hero')

        finished.rgba.set([255, 0, 0, 128])
        writeFileSync(file, encodePng(16, 16, finished.rgba))
        await cleanAndCheck()
      } finally {
        rmSync(root, { recursive: true, force: true })
      }
    },
  )

test('a palette file beside a mark controls check, asset prepare and offline cleanup', async () => {
  const root = mkdtempSync(join(tmpdir(), 'marked-'))
  try {
    const intake = join(root, 'intake')
    mkdirSync(intake)
    const file = join(intake, 'tile.png')
    const mark = join(intake, 'tile.art.json')
    const palette = join(intake, 'ink.json')
    cpSync('docs/examples/palette.json', palette)
    const rgba = new Uint8Array(16 * 16 * 4).fill(255)
    rgba[0] = 100
    rgba[7] = 0
    writeFileSync(file, encodePng(16, 16, rgba))
    writeFileSync(mark, JSON.stringify({ palette: 'ink.json', maxColours: 5, cell: 1 }))
    const prepare = () =>
      prepareAsset(root, {
        file: 'intake/tile.png',
        id: 'tile',
        class: 'decal',
        origin: 'generated',
        clearance: 'Cleared 2026-12-22',
      })
    expect(pixelProblems(root, 'intake')[0]?.message).toContain('outside its palette')
    await expect(Promise.resolve(prepare())).rejects.toThrow('outside its palette')
    expect(await main(['clean', file], {}, () => {})).toBe(0)
    expect(pixelProblems(root, 'intake')).toEqual([])
    expect(JSON.parse(readFileSync(mark, 'utf8')).palette).toBe('ink.json')
    expect(await prepare()).toBe('public/textures/tile')
    const published = join(root, 'public')
    cpSync(palette, join(published, 'colours.json'))
    const listed = { kind: 'palette', id: 'ink', path: 'colours.json' }
    writeFileSync(join(published, 'automata.json'), JSON.stringify({ content: [listed] }))
    writeFileSync(mark, JSON.stringify({ palette: 'ink', maxColours: 5, cell: 1 }))
    expect(pixelProblems(root, 'intake')).toEqual([])
    expect(await prepare()).toBe('public/textures/tile')
    writeFileSync(
      join(published, 'colours.json'),
      JSON.stringify({ kind: 'palette', format: 1, id: 'other', colours: ['#ffffff'] }),
    )
    expect(pixelProblems(root, 'intake')[0]?.file).toBe('intake/tile.art.json')
    await expect(Promise.resolve(prepare())).rejects.toThrow('Check the PNG and pixel-art mark')
    writeFileSync(mark, JSON.stringify({ palette: 'ink.json', maxColours: 5, cell: 1 }))
    writeFileSync(palette, JSON.stringify({ colours: ['#000000'] }))
    expect(pixelProblems(root, 'intake')[0]?.message).toContain('outside its palette')
    writeFileSync(mark, JSON.stringify({ palette: '../ink.json', maxColours: 5, cell: 1 }))
    expect(pixelProblems(root, 'intake')[0]?.file).toBe('intake/tile.art.json')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('automata check uses the listed palette for an intake picture', async () => {
  const root = templateGame()
  try {
    const manifest = join(root, 'public/automata.json')
    const game = JSON.parse(readFileSync(manifest, 'utf8'))
    const ink = JSON.parse(readFileSync('docs/examples/palette.json', 'utf8'))
    const path = 'content/ink.json'
    game.content.push({ id: ink.id, uid: ink.uid, kind: ink.kind, path })
    writeFileSync(manifest, JSON.stringify(game))
    cpSync('docs/examples/palette.json', join(root, 'public', path))
    mkdirSync(join(root, 'intake'), { recursive: true })
    writeFileSync(join(root, 'intake/tile.art.json'), JSON.stringify({ palette: ink.id, maxColours: 5, cell: 1 }))
    const picture = join(root, 'intake/tile.png')
    const rgba = new Uint8Array(16 * 16 * 4).fill(255)
    writeFileSync(picture, encodePng(16, 16, rgba))
    expect(await cli(root, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
    rgba[0] = 0
    writeFileSync(picture, encodePng(16, 16, rgba))
    const { code, said } = await cli(root, ['check'])
    expect(code).toBe(1)
    expect(said).toContain('intake/tile.png')
    expect(said).toContain('outside its palette')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
