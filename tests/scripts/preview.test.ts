import { execFileSync } from 'node:child_process'
import { automataBase } from '../../packages/base-figures/src/index.ts'
import { describe, expect, test } from 'bun:test'
import { gzipSync } from 'node:zlib'
import {
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { firstUid } from '../../packages/core/src/index.ts'
import {
  bodyMarker,
  bodyWithLink,
  build3D,
  buildWorld,
  buildStarter,
  buildPose,
  buildCapsule,
  buildPhysics,
  checkPreviewSizes,
  commentBody,
  marker,
  ourComment,
  previewLink,
  primaryRoute,
} from '../../scripts/preview.ts'

test('the preview accepts 25 MiB and reports every larger file before upload', () => {
  using folder = mkdtempDisposableSync(join(tmpdir(), 'preview-size-'))
  mkdirSync(join(folder.path, 'nested'))
  function file(name: string, bytes: number) {
    const path = join(folder.path, name)
    writeFileSync(path, '')
    truncateSync(path, bytes)
  }
  file('index.html', 100)
  file('nested/limit.bin', 26214400)
  expect(() => checkPreviewSizes(folder.path)).not.toThrow()
  file('big.bin', 26214401)
  file('nested/huge.bin', 30000000)
  expect(() => checkPreviewSizes(folder.path)).toThrow(
    /25 MiB[\s\S]*big.bin.*26214401 bytes[\s\S]*nested\/huge.bin.*30000000 bytes/,
  )
})

test('A-32 a plain Node preview loads the art package from source before any build', () => {
  const run = `
    import { sourceHook } from './scripts/source-3d.ts'
    const hook = await sourceHook()
    const source = await import('./packages/art/src/index.ts')
    const art = await import('@automataframework/art')
    hook.deregister()
    process.stdout.write(String(art.glbPictures === source.glbPictures && art.preparePixelPng === source.preparePixelPng))
  `
  expect(execFileSync('node', ['--input-type=module', '-e', run], { encoding: 'utf8' }).trim()).toBe('true')
})

test('A-31c a plain Node preview loads Beacon Bay without a core build', () => {
  const run = `
    import { registerHooks } from 'node:module'
    import { loadBeaconBay } from './scripts/preview.ts'
    registerHooks({
      resolve(name, context, next) {
        if (name === '@automataframework/core') throw Error('core has no dist')
        return next(name, context)
      },
    })
    const { addBay } = await loadBeaconBay()
    process.stdout.write(String(typeof addBay === 'function'))
  `
  expect(execFileSync('node', ['--input-type=module', '-e', run], { encoding: 'utf8' }).trim()).toBe('true')
})

// What `wrangler versions upload --preview-alias pr-67` prints (wrangler 4.168.0), trimmed.
const uploaded = `
 ⛅️ wrangler 4.168.0
───────────────────
🌀 Building list of assets...
✨ Success! Uploaded 12 files (2.31 sec)
Worker Startup Time: 3 ms
Uploaded automata-framework-preview (4.20 sec)
Worker Version ID: 0c1d2e3f-4a5b-6c7d-8e9f-0a1b2c3d4e5f
Version Preview URL: https://0c1d2e3f-automata-framework-preview.ruken-beta.workers.dev
Version Preview Alias URL: https://pr-67-automata-framework-preview.ruken-beta.workers.dev
`

describe('previewLink', () => {
  test('takes the pull request link, which stays the same on every push', () => {
    expect(previewLink(uploaded)).toBe('https://pr-67-automata-framework-preview.ruken-beta.workers.dev')
  })

  test('falls back to the one-version link when there is no pull request link', () => {
    const noAlias = uploaded.replace(/^Version Preview Alias URL.*$/m, '')
    expect(previewLink(noAlias)).toBe('https://0c1d2e3f-automata-framework-preview.ruken-beta.workers.dev')
  })

  test('gives nothing when wrangler printed no link, so the job fails instead of posting a dead one', () => {
    expect(previewLink('✘ [ERROR] Authentication error [code: 10000]')).toBeNull()
    expect(previewLink('Version Preview URL: http://example.com')).toBeNull()
  })
})

describe('commentBody', () => {
  test('gives the link first, in plain words, with the commit it was built from', () => {
    const body = commentBody('https://pr-67-x.ruken-beta.workers.dev', '1a2b3c4d5e6f')
    expect(body.startsWith(marker)).toBe(true)
    expect(body).toContain('**[Play the test game for this pull request](https://pr-67-x.ruken-beta.workers.dev)**')
    expect(body).toContain('`1a2b3c4`')
  })

  test('also links the game a newcomer gets from the starter, under /starter/', () => {
    const body = commentBody('https://pr-67-x.ruken-beta.workers.dev', '1a2b3c4d5e6f')
    expect(body).toContain('[Play the 2D game the starter makes](https://pr-67-x.ruken-beta.workers.dev/starter/)')
  })
})

test('the flashlight corridor leads when the cellar shares its stage', () => {
  expect(primaryRoute(['examples/cellar/stage.ts', 'examples/corridor/main.ts'])).toBe('/corridor/')
})

test('the rebuilt camera leads for spring arm and fade sweeps', () => {
  expect(primaryRoute(['packages/3d/src/cameras/arm.ts'])).toBe('/camera/')
  expect(primaryRoute(['packages/3d/tests/features/fade-sweep/sweep.test.ts'])).toBe('/camera/')
})

test('the physics preview compiles the room and serves the shell with relative imports', async () => {
  expect(commentBody('https://preview.example/', '1234567')).toContain(
    '[Drop crates and barrels](https://preview.example/physics/)',
  )
  const to = join(mkdtempSync(join(tmpdir(), 'preview-physics-')), 'physics')
  await buildPhysics(to)
  expect(readFileSync(join(to, 'index.html'), 'utf8')).toContain('./assets/')
  expect(existsSync(join(to, 'built/room/colliders.json'))).toBe(true)
}, 60_000)

function shellEntry(folder: string) {
  const html = readFileSync(join(folder, 'index.html'), 'utf8')
  const entry = html.match(/src="(\.\/assets\/index-[\w-]+\.js)"/)?.[1]
  expect(entry).toBeDefined()
  const file = join(folder, entry!)
  expect(existsSync(file)).toBe(true)
  return file
}

test('the capsule preview has a relative entry and a play link', async () => {
  expect(commentBody('https://preview.example/', '1234567')).toContain(
    '[Play the capsule course](https://preview.example/capsule/)',
  )
  const to = join(mkdtempSync(join(tmpdir(), 'preview-course-')), 'capsule')
  await buildCapsule(to)
  checkCourse(to, 'keeper')
}, 60_000)
test('the harbour preview includes its compiled shell and relative entry', async () => {
  expect(commentBody('https://preview.example/', '1234567')).toContain(
    '[Walk the harbour](https://preview.example/world/)',
  )
  const to = join(mkdtempSync(join(tmpdir(), 'preview-harbour-')), 'world')
  await buildWorld(to)
  checkActors(to, ['watchman'])
  expect(readFileSync(shellEntry(to), 'utf8')).toContain('harbour')
  expect(readFileSync(join(to, 'built/harbour/shell.glb'), 'utf8').slice(0, 4)).toBe('glTF')
}, 60_000)
function expectNoDevicePreview(folder: string) {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(
    (file) => file.endsWith('.js') || file.endsWith('.html'),
  )
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const text = readFileSync(join(folder, file), 'utf8')
    expect(text, file).not.toMatch(
      /node_modules\/uqr\/|renderUnicodeCompact|automata:report|automata:restart|x-automata-reconnect|\?automata=/,
    )
  }
}

function expectNoNavigationBaker(modules: Set<string>) {
  expect(modules.size).toBeGreaterThan(0)
  expect([...modules].filter((id) => /\/node_modules\/navcat\//.test(id))).toEqual([])
}

describe('buildStarter', () => {
  test('the 3D starter ships without device preview code', async () => {
    const to = join(mkdtempSync(join(tmpdir(), 'preview-starter-')), 'starter-3d')
    const modules = new Set<string>()
    await buildStarter(to, 'template-3d', modules)
    expectNoNavigationBaker(modules)
    expectNoDevicePreview(to)
  }, 60_000)

  test('builds the starter’s 2D game, with its name filled in, so the preview plays it under /starter/', async () => {
    const to = join(mkdtempSync(join(tmpdir(), 'preview-starter-')), 'starter')
    const modules = new Set<string>()
    await buildStarter(to, 'template', modules)
    expectNoNavigationBaker(modules)
    expect([...modules].filter((id) => /\/node_modules\/(@pmndrs\/klipp|math)\//.test(id))).toEqual([])
    expect([...modules].filter((id) => id.includes('/packages/shell/compiled/'))).toEqual([])
    expect([...modules].some((id) => id.endsWith('/core/src/render/shaders/quad-card.ts'))).toBe(true)
    expect([...modules].filter((id) => /\/packages\/(3d\/src|2d\/src\/light)\//.test(id))).toEqual([])
    expectNoDevicePreview(to)
    expect(existsSync(join(to, 'index.html'))).toBe(true)
    const manifest = JSON.parse(readFileSync(join(to, 'automata.json'), 'utf8')) as { id: string; name: string }
    expect(manifest).toMatchObject({ id: 'my-game', name: 'My game' })
    // A-22 measured every production script, including lazy chunks, with gzip level 9.
    const scripts = readdirSync(to, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.js'))
    const bytes = scripts.map((file) => readFileSync(join(to, file)))
    expect(bytes.length).toBeGreaterThan(0)
    for (const script of bytes)
      expect(script.toString()).not.toMatch(/editor2D|editor session|editor-overlay|studioLobe|sceneProgram/)
    expect(bytes.reduce((sum, script) => sum + script.length, 0)).toBeLessThanOrEqual(3_531_724 * 1.05)
    expect(bytes.reduce((sum, script) => sum + gzipSync(script, { level: 9 }).length, 0)).toBeLessThanOrEqual(
      1_155_062 * 1.05,
    )
    // Relative paths, so it plays from /starter/ on the preview link.
    expect(readFileSync(join(to, 'index.html'), 'utf8')).toContain('src="./assets/')
  }, 60_000)

  test('a folder given relative to where it runs, as CI gives it, holds the built starter afterwards', async () => {
    const to = join(mkdtempSync(join(tmpdir(), 'preview-starter-')), 'starter')
    await buildStarter(relative(process.cwd(), to))
    expect(existsSync(join(to, 'index.html'))).toBe(true)
  }, 60_000)
})

describe('ourComment', () => {
  test('finds the one comment this job wrote before, so a push updates it instead of adding another', () => {
    const comments = [
      { id: 1, body: 'a review', user: { login: 'mcthaydt' } },
      { id: 2, body: `${marker}\nold link`, user: { login: 'github-actions[bot]' } },
    ]
    expect(ourComment(comments)).toBe(2)
  })

  test('ignores a person quoting the marker', () => {
    expect(ourComment([{ id: 3, body: `${marker} quoted`, user: { login: 'mcthaydt' } }])).toBeNull()
  })
})

describe('bodyWithLink', () => {
  const link = 'https://pr-67-automata-framework-preview.ruken-beta.workers.dev'
  const line = `**[Play the test game for this pull request](${link})** ${bodyMarker}`
  const attribution = '<!-- claude-projects-attribution: {} -->\n_Requested by **Someone** · [thread](https://x)_'

  test('puts the link on the first line, so it is the first thing anyone sees', () => {
    expect(bodyWithLink('## Lane\n\n2\n\nRequested by **McThayDT**', link)).toBe(
      `${line}\n\n## Lane\n\n2\n\nRequested by **McThayDT**`,
    )
  })

  test('keeps the two attribution lines first and the last line last', () => {
    const next = bodyWithLink(`${attribution}\n\n## Lane\n\nRequested by **McThayDT**`, link)
    expect(next).toBe(`${attribution}\n\n${line}\n\n## Lane\n\nRequested by **McThayDT**`)
    expect(next?.split('\n').at(-1)).toBe('Requested by **McThayDT**')
  })

  test('replaces its own line on a later push instead of adding another', () => {
    const old = `**[Play](https://old.example)** ${bodyMarker}\n\ntext`
    expect(bodyWithLink(old, link)).toBe(`${line}\n\ntext`)
    expect(bodyWithLink(`${line}\n\ntext`, link)).toBeNull()
  })

  test('leaves alone a line that only mentions the marker', () => {
    const mention = `- the line ends with \`${bodyMarker}\` and the next push replaces it`
    expect(bodyWithLink(`${mention}\n\ntext`, link)).toBe(`${line}\n\n${mention}\n\ntext`)
  })

  test('leaves alone a body where a person already put the link', () => {
    expect(bodyWithLink(`Play it: ${link}\n\ntext`, link)).toBeNull()
  })

  test('works on an empty body and keeps Windows line endings', () => {
    expect(bodyWithLink(null, link)).toBe(line)
    expect(bodyWithLink('a\r\nb', link)).toBe(`${line}\r\n\r\na\r\nb`)
  })
})

describe('the preview workflow', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/preview.yml', import.meta.url), 'utf8')

  test('shows the link on the check and the pull request as a deployment', () => {
    expect(workflow).toMatch(/environment:\n\s+name: .*\n\s+url: \$\{\{ steps\.upload\.outputs\.link/)
    expect(workflow).toMatch(/- name: Upload this pull request's \w+\n\s+id: upload/)
    expect(workflow).toContain('echo "link=$link" >> "$GITHUB_OUTPUT"')
  })

  test('gives each pull request its own environment, so one push never hides the button on another one', () => {
    expect(workflow).toContain(
      "name: ${{ github.event_name == 'pull_request' && format('preview-pr-{0}', github.event.pull_request.number) || 'preview' }}",
    )
  })

  test('writes the link in the run summary and at the top of the pull request', () => {
    expect(workflow).toContain('>> "$GITHUB_STEP_SUMMARY"')
    expect(workflow).toContain('run: node scripts/preview.ts body')
  })
})

test('3D-49 both 3D links lead to builds with relative imports', async () => {
  const body = commentBody('https://preview.example/', '1234567')
  const root = mkdtempSync(join(tmpdir(), 'preview-3d-'))
  await build3D(root)
  expect(body).toContain('(https://preview.example/props/)')
  expect(body).toContain('(https://preview.example/lit2d/)')
  expect(body).toContain('(https://preview.example/hd2d/)')
  expect(readFileSync(join(root, 'lit2d/index.html'), 'utf8')).toContain('./assets/')
  expect(readFileSync(join(root, 'hd2d/index.html'), 'utf8')).toContain('./assets/')
  expect(body).toContain('(https://preview.example/modern/)')
  expect(body).toContain('(https://preview.example/troupe/)')
  expect(body).toContain('(https://preview.example/looks/)')
  expect(existsSync(join(root, 'props/built/public/models/quay/model.glb'))).toBe(true)
  expect(readFileSync(join(root, 'modern/index.html'), 'utf8')).toContain('./assets/')
  expect(readFileSync(join(root, 'troupe/index.html'), 'utf8')).toContain('./assets/')
  expect(existsSync(join(root, 'modern/built/hall/light.bin'))).toBe(true)
  for (const name of ['looks', 'sectors', 'props']) shellEntry(join(root, name))
  for (const file of ['manifest.json', 'shell.glb', 'light.bin'])
    expect(existsSync(join(root, 'looks/built/courtyard', file))).toBe(true)
  for (const name of ['3d', 'beautify']) {
    expect(body).not.toContain('(https://preview.example/' + name + '/)')
    expect(existsSync(join(root, name))).toBe(false)
  }
  for (const file of ['manifest.json', 'shell.glb', 'light.bin'])
    expect(existsSync(join(root, 'sectors/built/hall', file))).toBe(true)
  for (const name of ['camera', 'orbit']) {
    expect(body).toContain('(https://preview.example/' + name + '/)')
    shellEntry(join(root, name))
    for (const file of ['world.json', 'colliders.json', 'anatomy.glb', 'splats.json', 'light.bin'])
      expect(existsSync(join(root, name, 'built/courtyard', file))).toBe(true)
  }
  for (const route of ['camera', 'orbit', 'props', 'looks', 'modern', 'sectors'])
    checkActors(join(root, route), ['looks', 'sectors'].includes(route) ? ['watchman', 'keeper'] : ['watchman'])
  expect(body).toContain('(https://preview.example/figure/)')
  expect(body).toContain('(https://preview.example/figure/?surface=splat)')
  expect(existsSync(join(root, '3d-figure'))).toBe(false)
  expect(body).toContain('(https://preview.example/seams/)')
  shellEntry(join(root, 'seams'))
  expect(body).toContain('(https://preview.example/corners/)')
  expect(body).toContain('(https://preview.example/tinted-glass/)')
  shellEntry(join(root, 'tinted-glass'))
  for (const file of ['light.bin', 'opaque.bin'])
    expect(existsSync(join(root, 'tinted-glass/built/gallery', file))).toBe(true)
  expect(body).toContain('(https://preview.example/coplanar/)')
  shellEntry(join(root, 'coplanar'))
  for (const file of ['inlay/shell.glb', 'inlay/light.bin', 'unculled.glb', 'unculled.bin'])
    expect(existsSync(join(root, 'coplanar/built', file))).toBe(true)
  shellEntry(join(root, 'corners'))
  expect(existsSync(join(root, 'corners/built/cove/light.bin'))).toBe(true)
  shellEntry(join(root, 'figure'))
  for (const id of ['keeper', 'watchman'])
    for (const suffix of ['.json', '-splat.json', '.glb', '.splat.glb'])
      for (const route of ['figure', 'troupe']) expect(existsSync(join(root, route, 'built', id + suffix))).toBe(true)
  expect(body).toContain('(https://preview.example/sectors/)')
  expect(body).toContain('[Play the 3D sample game](https://preview.example/sample-3d/)')
  expect(readFileSync(join(root, 'sample-3d/index.html'), 'utf8')).toContain('src="./assets/')
  expect(existsSync(join(root, 'sample-3d/models/oak.glb'))).toBe(true)
  expect(body).toContain('(https://preview.example/starter-3d/)')
  expect(readFileSync(join(root, 'starter-3d/index.html'), 'utf8')).toContain('src="./assets/')
  for (const file of [
    'automata.json',
    'base-figures/clips/' + automataBase[0].id + '/stride.json',
    'base-figures/clips/' + automataBase[0].id + '/walk.glb',
    'base-figures/clips/' + automataBase[0].id + '/run.glb',
    'base-figures/clips/content/stride.json',
    'base-figures/' + automataBase[0].asset.path,
  ])
    expect(existsSync(join(root, 'starter-3d', file)), file).toBe(true)
  for (const file of ['world.json', 'colliders.json', 'shell.glb', 'anatomy.glb', 'light.bin'])
    expect(existsSync(join(root, 'starter-3d/built/room', file)), file).toBe(true)
}, 120_000)

test('the pose preview ships the full figure and its module', async () => {
  expect(commentBody('https://preview.example/', '1234567')).toContain('https://preview.example/pose/')
  const to = join(mkdtempSync(join(tmpdir(), 'preview-pose-')), 'pose')
  await buildPose(to)
  checkCourse(to, 'watchman')
  for (const file of ['index.html', 'built/course/shell.glb', 'built/watchman.glb'])
    expect(existsSync(join(to, file))).toBe(true)
}, 60_000)

function checkCourse(folder: string, actor: string) {
  const script = readFileSync(shellEntry(folder), 'utf8')
  expect(script).not.toMatch(/bendy/i)
  expect(script).toContain('motion3D')
  expect(existsSync(join(folder, 'built/course/colliders.json'))).toBe(true)
  const bytes = readFileSync(join(folder, 'built', actor + '.glb'))
  const manifest = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8'))
  expect(manifest.content).toContainEqual(figureRow(actor))
  expect(existsSync(join(folder, 'built', actor + '.splat.glb'))).toBe(true)
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  expect(model.skins[0].joints).toHaveLength(63)
  expect(model.meshes[0].primitives[0].attributes['_CLOTH_PARTICLES']).toBeDefined()
}

function checkActors(folder: string, actors: string[]) {
  const manifest = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8'))
  expect(
    manifest.assets
      .filter((asset: { role: string }) => asset.role === 'figure')
      .map((asset: { id: string }) => asset.id),
  ).toEqual(actors.map((id) => id + '-body'))
  for (const actor of actors) {
    expect(manifest.content).toContainEqual(figureRow(actor))
    for (const suffix of ['.json', '.glb']) expect(existsSync(join(folder, 'built', actor + suffix))).toBe(true)
  }
}

function figureRow(actor: string) {
  const id = actor + '-figure'
  return { id, uid: firstUid('figure3D', id), kind: 'figure3D', path: 'built/' + actor + '.json' }
}
