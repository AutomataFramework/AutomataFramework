import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bakes } from './characterization/bakes.ts'
import { compare } from './characterization/compare.ts'
import { measure, withBuild } from './characterization/games.ts'
import { recordPipelines } from './characterization/pipelines.ts'
import { journeys, publicApi } from './characterization/inventory.ts'

const changedProgram = (line: string) => {
  const name = line.split(' | ')[1] ?? ''
  return (
    name.endsWith(' splat') ||
    (name === 'lit surface' && / \| lit surface \| (PICTURE \| )?blend none /.test(line)) ||
    (name === 'plain look' && /EDGES|SEAMS/.test(line)) ||
    [
      'screen finish',
      'retro finish',
      'automata look',
      'vintage screen',
      'modern late cards',
      'modern ambient occlusion',
      'modern blur',
    ].includes(name) ||
    (name === 'modern colour copy' && line.includes(' | OCCLUSION | ')) ||
    /^(vintage|modern) (sprite|scene|mesh|decal|rain|pond|clear and water|light clusters)/.test(name)
  )
}
const paletteVariant = (line: string) =>
  /^(webgpu|webgl2) \| (palette grid|palette snap \| (TABLE|DITHER)) \| /.test(line)
const radialLight = (line: string) =>
  /^(webgpu|webgl2) \| (groundShadowShader2D|radialShadowShader2D|lightReceiverShader2D|lightShader2D) \| /.test(line)
const baseline = 'tests/characterization'
const [mode, output] = process.argv.slice(2)
if (mode === '--times' && output) {
  const { chromium, times } = await withBuild((directory) => measure(directory, true))
  writeFileSync(output, JSON.stringify({ chromium, platform: process.platform, times }, null, 2) + '\n')
} else {
  if (mode && mode !== '--record' && mode !== '--three')
    throw Error('Use --record, --three, --times <path> or no arguments')
  if (mode === '--record') mkdirSync(baseline, { recursive: true })
  function check(name: string, result: unknown) {
    const file = join(baseline, name + '.snap')
    if (mode === '--record') writeFileSync(file, JSON.stringify(result, null, 2) + '\n')
    else compare(name, JSON.parse(readFileSync(file, 'utf8')), result)
    console.log(name, mode === '--record' ? 'recorded' : 'matched')
  }
  await withBuild(async (directory) => {
    if (mode === '--record') await recordPipelines(directory)
    for (let run = 1; run <= (mode === '--three' ? 3 : 1); run++) {
      console.log('Characterization run ' + run)
      check('api', publicApi())
      check('journeys', journeys())
      const { digests, stamps } = bakes(directory)
      check('digests', digests)
      check('stamps', stamps)
      // oxlint-disable-next-line no-await-in-loop -- compare three sequential runs on the same build.
      const { chromium, states, findings, frames, shaders } = await measure(directory, false)
      check('states', states)
      check('plain-data', findings)
      const approved = JSON.parse(readFileSync(join(baseline, 'frames.snap'), 'utf8'))
      const { starter, shell, ...provisional } = frames
      compare('frames.starter', approved.frames.starter, starter)
      compare('frames.shell', approved.frames.shell, shell)
      const current = JSON.parse(readFileSync(join(baseline, 'frames-m4a-0.snap'), 'utf8'))
      const legacy = JSON.parse(readFileSync(join(baseline, 'frames-a-24d.snap'), 'utf8'))
      for (const name of Object.keys(current.frames)) {
        const entry = current.frames[name]
        if ('frame' in entry) entry.frame = provisional[name]
        else if ('passes' in entry) {
          const { status: _status, unit: _unit, replaces: _replaces, ...record } = entry
          compare('frames-m4a-0.' + name, record, provisional[name])
          if (name in legacy.frames) {
            compare(name + '.replaces', legacy.frames[name].presented, entry.replaces)
            delete legacy.frames[name]
          }
        } else continue
        delete provisional[name]
      }
      compare('frames-a-24d', legacy, { chromium, frames: provisional })
      check('frames-m4a-0', { ...current, chromium })
      const previous: string[] = JSON.parse(readFileSync(join(baseline, 'shaders-a-24d.snap'), 'utf8'))
      const original: string[] = JSON.parse(readFileSync(join(baseline, 'shaders.snap'), 'utf8'))
      compare(
        'shaders-a-24d',
        previous.filter((line) => !changedProgram(line)),
        shaders.filter((line) => !changedProgram(line) && !radialLight(line) && !paletteVariant(line)),
      )
      compare('shaders', original.filter(radialLight), shaders.filter(radialLight))
      check('shaders-m4a-0', shaders)
    }
  })
}
