import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const allowed = new Set([
  'groundShadowShader2D',
  'radialShadowShader2D',
  'lightReceiverShader2D',
  'lightShader2D',
  'LightModuleOptions2D',
  'lightModule2D',
  'tilemapNotes2D',
  'LightQuality2D',
  'lightQualityPresets2D',
  'setLightQuality2D',
  'LightReport2D',
  'lightReport2D',
  'Light2D',
  'light2D',
  'Occluder2D',
  'occluder2D',
  'TilemapOccluder2D',
  'tilemapOccluder2D',
  'GroundShadow2D',
  'groundShadow2D',
  'drawLight2D',
  'drawOccluder2D',
  'drawGroundShadow2D',
])

const candidates = [
  '([a-z0-9_]*(light|shadow|occluder|atmosphere|frameView)|lamp)[a-z0-9_]*2d[a-z0-9_]*',
  'tilemapNotes2D',
  'lampTrait|ambientColour|keyLight|shadowLength',
  '(planes|shadows|occluders|light|water|bloom|palette-snap)-2d',
].join('|')
const names = new RegExp('\\b(' + candidates + ')\\b', 'gi')

function violations(text: string) {
  return (text.match(names) ?? []).filter((name) => !allowed.has(name))
}

test('A26 allows exactly the exported names and components in the radial light API', () => {
  const design = readFileSync('docs/superpowers/specs/2026-12-26-2d-radial-and-grounded-shadows-design.md', 'utf8')
  const api = design.split('## Public API and content schema')[1]!.split('## Rendering architecture')[0]!
  const declarations = api.matchAll(/^export (?:type|declare function|declare const) (\w+)/gm)
  const declared = [...declarations].map((match) => match[1]!)
  const components = ['light2D', 'occluder2D', 'tilemapOccluder2D', 'groundShadow2D']
  for (const component of components) expect(api).toContain('`' + component + '`')
  const shaders = ['groundShadowShader2D', 'radialShadowShader2D', 'lightReceiverShader2D', 'lightShader2D']
  for (const shader of shaders)
    expect(design.split('### Where the code and the shaders live')[1]).toContain('`' + shader + '`')
  const approved = [...declared, ...components, ...shaders]
  expect(new Set(approved)).toEqual(allowed)
  const sample = approved.join(', ')
  expect([...(sample.match(names) ?? [])]).toEqual(approved)
  expect(violations(sample)).toEqual([])
})

test('A17 still rejects each withdrawn name beside an approved light', () => {
  for (const name of [
    'atmosphere2D',
    'lampTrait',
    'lamp2D',
    'lightNode2D',
    'lightPass2D',
    'shadowPass2D',
    'lightPreset2D',
    'frameView2D',
    'ambientColour',
    'keyLight',
    'shadowLength',
    'planes-2d',
    'shadows-2d',
    'occluders-2d',
    'light-2d',
    'water-2d',
    'bloom-2d',
    'palette-snap-2d',
    'LightNode2D',
    'LightPresets2D',
    'LampTrait2D',
    'LightModule2D',
    'light2DExtra',
  ])
    expect(violations('light2D, ' + name), name).toEqual([name])
  expect(violations('light3D, atmosphere3D, hazeColour, clampLength2D')).toEqual([])
})

test('packages and tools contain no withdrawn 2D light names', () => {
  const files = execFileSync('git', ['grep', '--untracked', '-IlizwE', candidates, '--', 'packages', 'tools'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean)
  expect(files.some((file) => file.startsWith('packages/2d/'))).toBe(true)
  const hits = files.flatMap((file) => violations(readFileSync(file, 'utf8')).map((name) => ({ file, name })))
  expect(hits).toEqual([])
})
