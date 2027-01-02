import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { modern } from '../../packages/3d/src/look.ts'
import { passNotes3D, traceTable } from '../../packages/3d/src/look/notes.ts'

test('only plain and engine select trace rules', () => {
  for (const key of ['staticSunShadow', 'softShadows', 'capsuleShadows'] as const)
    expect(traceTable[key], key).toEqual({ plain: 'unread', engine: 'read' })
  const locked = /(lighting|retro|physical|painted)/i
  for (const [key, row] of Object.entries(traceTable)) {
    expect(Object.keys(row).toSorted(), key).toEqual(['engine', 'plain'])
    expect(String(row.engine), key).not.toMatch(locked)
  }
  for (const file of ['rules.ts', 'notes.ts']) {
    const source = readFileSync('packages/3d/src/look/later/' + file, 'utf8')
    expect(file === 'notes.ts' ? source.replace(/^  painted:/m, '') : source, file).not.toMatch(locked)
  }
})

test('only plain skips the reflection fallback note', () => {
  for (const reflections of ['probes', 'planar'] as const) {
    for (const lighting of ['plain', 'retro', 'painted', 'physical', 'custom']) {
      const notes = passNotes3D({ ...modern, lighting }, { ...modern.passes.high, reflections })
      expect(notes.unread.includes('reflections')).toBe(lighting === 'plain')
      expect(notes.omitted.reflections?.node).toBe(lighting === 'plain' ? undefined : reflections + '-reflections')
    }
  }
})

test('only plain leaves light cookies, global light, culling, particles and grass unread', () => {
  for (const lighting of ['plain', 'retro', 'painted', 'physical', 'custom']) {
    const settings = {
      lightCookies: true,
      areaLights: 2,
      globalLight: 'probes' as const,
      gpuCulling: true,
      gpuParticles: 4096,
      grassBlades: 2000,
    }
    const notes = passNotes3D({ ...modern, lighting }, { ...modern.passes.high, ...settings })
    for (const key of Object.keys(settings)) expect(notes.unread.includes(key), key).toBe(lighting === 'plain')
  }
})
