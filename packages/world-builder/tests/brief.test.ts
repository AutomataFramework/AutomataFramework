import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assetBrief } from '../src/asset-place/brief.ts'

const forbidden = /\b(apiKey|sdk|openai|midjourney|dall-e|elevenlabs|meshy|tripo|suno|blender|stable diffusion)\b/i
test('RST-82 every class prints and saves both neutral briefs', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'brief-'))
  try {
    const classes = assetBrief.input.shape.class.options
    expect(new Set(classes).size).toBe(22)
    await Promise.all(
      classes.map(async (kind) => {
        const input = assetBrief.input.parse({ class: kind, id: 'dock', subject: 'Harbour', language: 'English' })
        const said: string[] = []
        const result = await assetBrief.run(input, { cwd, say: (text) => said.push(text) })
        if (!result.ok) throw Error(JSON.stringify(result.problems))
        expect(result.value.map((name) => readFileSync(join(cwd, name), 'utf8').trim())).toEqual(said)
        const data = JSON.parse(said[1]!)
        expect(data).toMatchObject({ format: 1, kind: 'assetBrief', class: kind, subject: 'Harbour', id: 'dock' })
        expect(data.request).toEqual({ language: 'English' })
        expect(data.prepare.class).toBe(kind === 'reference' ? 'albedo' : kind)
        if (kind === 'structure') expect(data.prepare).toMatchObject({ longest: 0.8, camera: 'world' })
        expect(data.then[0]).toStartWith('automata asset prepare ' + data.deliver.file + ' dock')
        expect(data.then[1]).toBe('automata check')
        expect(said[0]).toContain(data.deliver.file)
        expect(said.join('\n')).not.toMatch(forbidden)
        if (kind === 'sign' || kind === 'voice') expect(said[0]).toContain('“Harbour” in English')
      }),
    )
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test('RST-82 a large prop declares its camera and quotes the maker’s own clearance', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'large-'))
  try {
    const options = assetBrief.input.parse({
      id: 'gate',
      class: 'prop-large',
      subject: 'a gate',
      longest: 5,
      origin: 'made by hand',
      clearance: "2026-12-20 It's mine to ship.",
    })
    const said: string[] = []
    await assetBrief.run(options, { cwd, say: (line) => said.push(line) })
    const data = JSON.parse(said[1]!)
    expect(data.request).toEqual({ longest: 5 })
    expect(data.prepare).toEqual({
      file: 'intake/models/gate.glb',
      id: 'gate',
      class: 'prop-large',
      longest: 5,
      camera: 'props',
      origin: 'made by hand',
      clearance: "2026-12-20 It's mine to ship.",
    })
    const command = data.then[0]
    expect(command).toContain('--longest 5 --camera props')
    expect(command).toContain("--origin 'made by hand'")
    expect(command).toContain("It'\\''s mine to ship.")
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test.each([
  { kind: 'prop', request: { longest: 1.2 }, file: 'models/dock.glb', flags: { longest: 1.2 } },
  { kind: 'voice', request: { language: 'French', manner: 'calm', seconds: 2 }, file: 'sounds/dock.wav', flags: {} },
  { kind: 'ambience', request: { loop: true }, file: 'sounds/dock.wav', flags: { loop: true } },
  { kind: 'albedo', request: { tiling: true }, file: 'textures/dock.albedo.png', flags: { tiling: true } },
])('AA-1 $kind saves the requested options and preparation arguments', async ({ kind, request, file, flags }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'brief-'))
  try {
    const options = assetBrief.input.parse({ class: kind, id: 'dock', subject: 'Port', ...request })
    const said: string[] = []
    await assetBrief.run(options, { cwd, say: (line) => said.push(line) })
    const data = JSON.parse(said[1]!)
    expect(data.request).toEqual(request)
    expect(data.prepare).toEqual({ file: 'intake/' + file, class: kind, id: 'dock', ...flags })
    expect(said[0]).toContain(data.then.join('\n'))
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test('RST-82 skills and Step 23 source and builds stay neutral', () => {
  const cwd = join(import.meta.dir, '../..')
  const folders = ['tools/skills', 'create-automata/shared', 'create-automata/template', 'create-automata/template-3d']
  for (const name of ['base', 'build', 'characters', 'vintage', 'modern', 'sample', 'examples']) {
    const pack = name + '-3d'
    if (!existsSync(join(cwd, pack))) continue
    folders.push(pack)
  }
  for (const folder of folders) {
    const root = join(cwd, folder)
    for (const entry of new Bun.Glob('**/*.{ts,js,mjs,svelte,md}').scanSync({ cwd: root, dot: true })) {
      const path = entry.replaceAll('\\', '/')
      if (/(^|\/)(node_modules|tests)\//.test(path)) continue
      if (!path.endsWith('SKILL.md') && !/(^|\/)(src|dist)\//.test(path)) continue
      expect(readFileSync(join(root, path), 'utf8'), folder + '/' + path).not.toMatch(forbidden)
    }
  }
})
