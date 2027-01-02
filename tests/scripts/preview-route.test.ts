import { describe, expect, spyOn, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  bodyMarker,
  bodyWithLink,
  commentBody,
  headline,
  marker,
  primaryRoute,
  pullPreview,
} from '../../scripts/preview.ts'

const override = '<!-- automata-preview-route: /camera/ -->'
const link = 'https://preview.example'
const root = join(import.meta.dirname, '../..')

function folders(path: string) {
  return readdirSync(join(root, path), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== 'dist')
    .map((entry) => entry.name)
}

describe('primaryRoute', () => {
  test('opens the lighting budget before the examples that supply its artwork', () => {
    expect(primaryRoute(['examples/yard/art.ts', 'examples/budget/main.ts'])).toBe('/budget/')
  })
  test('opens the yard for grounded shadows', () => {
    expect(primaryRoute(['examples/yard/main.ts', 'packages/2d/src/light/draw/slots.ts'])).toBe('/yard/')
  })
  test('the dungeon leads when the cellar shares its stage and fire', () => {
    expect(primaryRoute(['examples/cellar/stage.ts', 'examples/dungeon/main.ts'])).toBe('/dungeon/')
  })
  test('shell and tools sources and their feature tests open the test game', () => {
    for (const path of [
      'packages/shell/src/start/start.ts',
      'packages/shell/tests/features/formats/page.test.ts',
      'packages/tools/src/commands/registry.ts',
      'packages/tools/tests/features/commands/registry.test.ts',
    ])
      expect(primaryRoute([path])).toBe('/')
  })
  test('a blueprint change with a playable harbour opens the world first', () => {
    const route = primaryRoute(['packages/world-builder/src/index.ts', 'packages/examples-3d/world/src/main.ts'])
    expect(route).toBe('/world/')
    expect(bodyWithLink('Harbour', link, route)?.split('\n')[0]).toBe(headline(link, '/world/') + ' ' + bodyMarker)
  })
  test('maps Step 23 packages and the active previews', () => {
    const routes = {
      '3d/src/retro': 'looks',
      '3d/src/look-engine/retro': 'looks',
      '3d/src/look-engine/grid': 'looks',
      '3d/src/pixel-grid': 'looks',
      '3d/tests/vintage': 'looks',
      '3d/src/physical': 'modern',
      '3d/src/look-engine/physical': 'modern',
      '3d/src/film': 'modern',
      '3d/src/water': 'modern',
      '3d/src/sky/gradient': 'modern',
      '3d/tests/modern': 'modern',
      'base-figures': 'figure',
      characters: 'figure',
      'world-builder': 'sectors',
      'examples-3d': 'figure',
      'examples-3d/shared': 'looks',
      'sample-3d': 'sample-3d',
      'create-automata/template-3d': 'starter-3d',
      '3d': 'sectors',
      '3d/tests/features/camera-collision': 'camera',
      'core/tests/features/audio-3d': 'sample-3d',
      'physics/tests/features/floating-capsule': 'capsule',
      '3d/tests/features/figure-live': 'seams',
      '3d/tests/features/figures': 'figure',
      '3d/tests/fixtures/calibration': 'modern',
      '3d/tests/fixtures/camera-yard': 'camera',
      '3d/tests/fixtures/mixes': 'looks',
      '3d/tests/fixtures/orbit-room': 'orbit',
      '3d/tests/fixtures/pose-numbers': 'pose',
      '3d/tests/fixtures/splats': 'figure',
      'physics/tests/fixtures/capsule-ground': 'capsule',
      'physics/tests/fixtures/falling-boxes': 'physics',
      'worlds/tests/fixtures/harbour': 'world',
    }
    expect(primaryRoute(['packages/tools/tests/journeys/starter-3d.spec.ts'])).toBe('/starter-3d/')
    expect(primaryRoute(['packages/tools/tests/lib/install-3d.ts'])).toBe('/starter-3d/')
    expect(primaryRoute(['packages/3d/src/camera-modes/orbit.ts'])).toBe('/orbit/')
    expect(primaryRoute(['packages/3d/src/draw/beautify.ts'])).toBe('/looks/')
    expect(primaryRoute(['packages/extensions/src/sequence-content/steps.ts'])).toBe('/camera/')
    expect(primaryRoute(['packages/extensions/tests/features/camera-steps-3d/steps.test.ts'])).toBe('/camera/')
    expect(primaryRoute(['packages/core/src/requests/sound-position-3d.ts'])).toBe('/sample-3d/')
    expect(primaryRoute(['packages/core/src/numbers/vector-3d.ts'])).toBe('/sectors/')
    expect(primaryRoute(['packages/physics/src/movement/capsule.ts'])).toBe('/capsule/')
    expect(primaryRoute(['packages/3d/src/look.ts'])).toBe('/looks/')
    for (const [prefix, route] of Object.entries(routes)) {
      expect(primaryRoute([`packages/${prefix}/index.ts`])).toBe(`/${route}/`)
    }
    for (const name of [
      'seams',
      'coplanar',
      'corners',
      'tinted-glass',
      'figure',
      'sectors',
      'looks',
      'world',
      'camera',
      'orbit',
      'props',
      'pose',
      'capsule',
      'troupe',
      'physics',
      'modern',
      'starter-3d',
      'sample-3d',
    ]) {
      expect(primaryRoute([`packages/examples-3d/${name}/public/content/a.json`])).toBe(`/${name}/`)
    }
  })

  test('checks every 3D package and example directory on disk, including the older fixtures', () => {
    for (const name of folders('packages')) {
      const path = `packages/${name}`
      const manifest = join(root, path, 'package.json')
      const description = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).description : ''
      if (!/(^|-)3d$/.test(name) && !/\b3D\b/.test(description)) continue
      expect(primaryRoute([`${path}/package.json`]), path).not.toBe('/')
      if (name === 'examples-3d') {
        for (const folder of folders(path)) {
          const directory = `${path}/${folder}/`
          const index = directory + 'index.html'
          if (existsSync(join(root, index))) expect(primaryRoute([index])).toBe(`/${folder}/`)
          else expect(primaryRoute([directory]), directory).not.toBe('/')
        }
      }
      const fixtures = `${path}/tests/fixtures`
      if (existsSync(join(root, fixtures))) {
        for (const folder of folders(fixtures)) {
          const file = `${fixtures}/${folder}/browser.ts`
          expect(primaryRoute([file]), file).not.toBe('/')
        }
      }
    }
  })

  test('keeps the root for unrelated files and accepts only a local override on its own line', () => {
    expect(
      primaryRoute(['README.md', 'packages/2d/src/game.ts', 'packages/create-automata/template/src/main.ts']),
    ).toBe('/')
    expect(primaryRoute(['scripts/check-base-figure-3d.ts'])).toBe('/figure/')
    expect(primaryRoute(['packages/3d/package.json', 'packages/examples-3d/pose/tests/reach.spec.ts'])).toBe('/pose/')
    expect(primaryRoute(['packages/examples-3d/capsule/tests/replay.spec.ts'])).toBe('/capsule/')
    const changed = ['packages/sample-3d/src/game.ts', 'packages/3d/src/look.ts']
    expect(primaryRoute(changed, `Text\r\n${override}\r\nMore`)).toBe('/camera/')
    expect(primaryRoute(changed, `Mention ${override}`)).toBe(primaryRoute(changed))
    expect(primaryRoute(changed, '<!-- automata-preview-route: //elsewhere/ -->')).toBe(primaryRoute(changed))
  })

  test('a station override keeps its query in both preview links', () => {
    const path = '/modern/?station=materials'
    const reflections = '/modern/?station=reflections'
    expect(primaryRoute([], '<!-- automata-preview-route: ' + reflections + ' -->')).toBe(reflections)
    const body = '<!-- automata-preview-route: ' + path + ' -->'
    const changed = ['packages/3d/src/decals/pool.ts']
    const route = primaryRoute(changed, body)
    expect(route).toBe(path)
    const title = '**[Play the modern example for this pull request](' + link + path + ')**'
    expect(bodyWithLink(body, link, route)).toContain(title)
    expect(commentBody(link, '1234567', route)).toContain(title)
    for (const query of ['?station=', '?station=//elsewhere', '?station=a&b=1', '?url=elsewhere'])
      expect(primaryRoute(changed, body.replace('?station=materials', query))).toBe(primaryRoute(changed))
  })

  test('unmapped 3D changes and root overrides tell the author how to fix the link', () => {
    for (const path of [
      'packages/new-3d/index.ts',
      'packages/examples-3d/unknown/index.html',
      'packages/3d/tests/fixtures/new/browser.ts',
    ]) {
      expect(() => primaryRoute([path])).toThrow(override)
      expect(primaryRoute([path], override)).toBe('/camera/')
    }
    expect(() => primaryRoute(['packages/3d/index.ts'], '<!-- automata-preview-route: / -->')).toThrow(override)
  })
})

test('the example leads both links, even with an old or manually linked preview lower down', () => {
  const line = `**[Play the looks example for this pull request](${link}/looks/)**`
  expect(headline(link, '/looks/')).toBe(line)
  const comment = commentBody(link + '/', '1234567', '/looks/')
  expect(comment.startsWith(`${marker}\n${line}\n`)).toBe(true)
  expect(comment).toContain(headline(link, '/'))
  const original = `Text about ${link}\n${override}`
  const next = `${line} ${bodyMarker}\n\n${original}`
  expect(bodyWithLink(original, link, '/looks/')).toBe(next)
  expect(bodyWithLink(`${original}\n${headline(link, '/')} ${bodyMarker}`, link, '/looks/')).toBe(next)
  expect(bodyWithLink(next, link, '/looks/')).toBeNull()
})

describe('pullPreview', () => {
  test('reads all pages and the body before choosing a route', async () => {
    const full = Array.from({ length: 100 }, () => ({ filename: 'README.md' }))
    const request = spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ body: 'Text', changed_files: 101 }))
      .mockResolvedValueOnce(Response.json(full))
      .mockResolvedValueOnce(Response.json([{ filename: 'packages/3d/src/retro/scene/a.ts' }]))
      .mockResolvedValueOnce(Response.json({ body: override, changed_files: 0 }))
      .mockResolvedValueOnce(Response.json([]))
      .mockRejectedValue(new Error('unexpected request'))
    try {
      expect(await pullPreview('owner/repo', '42')).toEqual({ body: 'Text', route: '/looks/' })
      const pull = 'https://api.github.com/repos/owner/repo/pulls/42'
      expect(request.mock.calls.map(([url]) => url)).toEqual([
        pull,
        `${pull}/files?per_page=100&page=1`,
        `${pull}/files?per_page=100&page=2`,
      ])
      expect((await pullPreview('owner/repo', '42')).route).toBe('/camera/')
    } finally {
      request.mockRestore()
    }
  })

  test('keeps a renamed 3D file in scope and rejects incomplete lists', async () => {
    const request = spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ body: null, changed_files: 1 }))
      .mockResolvedValueOnce(Response.json([{ filename: 'moved.ts', previous_filename: 'packages/physics/a.ts' }]))
      .mockResolvedValueOnce(Response.json({ body: null, changed_files: 1 }))
      .mockResolvedValueOnce(Response.json([]))
      .mockRejectedValue(new Error('unexpected request'))
    try {
      expect((await pullPreview('owner/repo', '42')).route).toBe('/physics/')
      await expect(pullPreview('owner/repo', '42')).rejects.toThrow('Could not read')
    } finally {
      request.mockRestore()
    }
  })

  test('a failed page or network error gives one sentence and never falls back to the root', async () => {
    const request = spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ body: override }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockRejectedValue(new Error('network details'))
    try {
      const message = /^Could not read the pull request and its changed files for the preview\.$/
      await expect(pullPreview('owner/repo', '42')).rejects.toThrow(message)
      await expect(pullPreview('owner/repo', '42')).rejects.toThrow(message)
    } finally {
      request.mockRestore()
    }
  })
})
