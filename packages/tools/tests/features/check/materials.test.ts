import { expect, test } from 'bun:test'
import { copyFileSync, readdirSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { asWritten, templateGame } from '../../lib/tools.ts'

test('check repairs swatches once and refuses ambiguous suns and unknown shaders', async () => {
  const cwd = templateGame()
  try {
    const modules = join(cwd, 'node_modules/@automataframework')
    mkdirSync(modules, { recursive: true })
    symlinkSync(resolve(import.meta.dirname, '../../../../3d'), join(modules, '3d'), 'junction')
    const file = (name: string) => join(cwd, 'public', name)
    const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'))
    const write = (name: string, data: unknown) => writeFileSync(file(name), JSON.stringify(data))
    const manifest = read('automata.json')
    const colour = '#000000'
    const linearColour = [1, 0.9, 0.71]
    const direction3D = { x: 0, y: 1, z: 0 }
    const sun = { id: 'key', type: 'sun', direction3D, lux: 90000, kelvin: 5900, colour }
    const point = { id: 'bulb', type: 'point', position3D: direction3D, lumens: 100, range: 2, colour, linearColour }
    const objects = [sun, point].map((light) => ({ id: light.id, components: { light3D: light } }))
    const scene = { format: 2, kind: 'scene3D', id: 'room', objects }
    const material = {
      format: 1,
      kind: 'material3D',
      id: 'clay',
      colour,
      linearColour,
      roughness: 0.8,
      metallic: 0,
      normalStrength: 0.4,
      emissive: colour,
      opacity: 1,
      repeat: [1, 1],
      maps: {},
      retro: { tint: colour, linearTint: [1.4, 0.5, 0] },
    }
    function add(
      value:
        | typeof scene
        | typeof material
        | { id: string; kind: string; source: string; format: number; use: string; fields: never[] },
    ) {
      const { id, kind } = value
      const path = 'content/' + id + '.json'
      manifest.content.push({ id, kind, path })
      write(path, value)
      write('automata.json', manifest)
    }
    add(scene)
    add(material)
    const presets = resolve(import.meta.dirname, '../../../../3d/presets')
    for (const name of readdirSync(join(presets, 'textures'))) {
      if (!name.endsWith('.colour.png')) continue
      const id = name.split('.')[0]!
      const stock = JSON.parse(readFileSync(join(presets, 'materials', id + '.json'), 'utf8'))
      const maps = Object.fromEntries(
        ['colour', 'normal', 'roughness'].map((kind) => {
          const key = id + '-' + kind
          const path = id + '.' + kind + '.png'
          copyFileSync(join(presets, 'textures', path), file(path))
          manifest.assets.push({ id: key, kind: 'image', path })
          return [kind, key]
        }),
      )
      add({ ...stock, maps, tintMask: true })
    }
    const check = () => asWritten(cwd, ['check'])
    const repair = () => asWritten(cwd, ['check', '--write'])
    const found = await check()
    expect(found.code).not.toBe(0)
    expect(found.said).toContain('#fff4ea')
    expect(found.said).toContain('#ffe6b5')
    expect(found.said).toContain('#ff8000')
    const fixed = await repair()
    expect(fixed.code, fixed.said).toBe(0)
    expect(await check()).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
    expect(read('content/clay.json')).toMatchObject({ colour: '#ffe6b5', retro: { tint: '#ff8000' } })
    const changed = read('content/room.json')
    const key = changed.objects[0].components.light3D
    expect(key.colour).toBe('#fff4ea')
    expect(changed.objects[1].components.light3D.colour).toBe('#ffe6b5')
    expect(await repair()).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
    key.linearColour = linearColour
    write('content/room.json', changed)
    expect((await repair()).said).toContain('both kelvin and linearColour')
    delete key.linearColour
    write('content/room.json', changed)
    mkdirSync(join(cwd, 'src'), { recursive: true })
    writeFileSync(
      join(cwd, 'src/game.ts'),
      `
      import { module3D, plainLook } from '@automataframework/3d'
      const shaders = ['studio/pink', 'studio/link'].map(name => ({ name }))
      export const game = { modules: [module3D({ looks: [plainLook()], shaders })] }
    `,
    )
    add({ format: 1, kind: 'shader', id: 'test-ink', source: 'studio/ink', use: 'material', fields: [] })
    const unknown = await check()
    expect(unknown.said).toContain('Unknown shader module')
    expect(unknown.said).toContain('Closest names: "studio/pink", "studio/link".')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)
