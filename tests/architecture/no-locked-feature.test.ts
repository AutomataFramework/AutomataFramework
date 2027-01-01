import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { modern } from '../../packages/3d/src/look.ts'
import { passNotes3D, traceTable } from '../../packages/3d/src/look/notes.ts'

test('only plain and engine select trace rules', () => {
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

test('only plain ignores reflections and only planar needs a fallback note', () => {
  for (const reflections of ['probes', 'planar'] as const) {
    for (const lighting of ['plain', 'retro', 'painted', 'physical', 'custom']) {
      const notes = passNotes3D({ ...modern, lighting }, { ...modern.passes.high, reflections })
      expect(notes.unread.includes('reflections')).toBe(lighting === 'plain')
      if (reflections === 'planar' && lighting !== 'plain')
        expect(notes.omitted.reflections?.node).toBe('planar-reflections')
      else expect(notes.omitted.reflections).toBeUndefined()
    }
  }
})

test('only plain leaves the compute particle budget unread', () => {
  for (const lighting of ['plain', 'retro', 'painted', 'physical', 'custom']) {
    const notes = passNotes3D({ ...modern, lighting }, { ...modern.passes.high, gpuParticles: 4096 })
    expect(notes.unread.includes('gpuParticles')).toBe(lighting === 'plain')
  }
})
