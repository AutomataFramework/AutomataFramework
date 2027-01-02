import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { decodePng } from '../../packages/art/src/lib/png.ts'
import { bakedSkyFrame } from '../../scripts/characterization/baked-sky.ts'

const snapshot = (name: string) => JSON.parse(readFileSync('tests/characterization/' + name + '.snap', 'utf8'))

test('baked sky captures retain the prior presented hash and match their review PNGs', () => {
  const { frames, history } = snapshot('frames-m4b-2')
  const prior = Object.assign(
    {},
    ...[
      'frames',
      'frames-a-24d',
      'frames-m4a-0',
      'frames-m4a-1',
      'frames-unify',
      'frames-unify-2',
      'coplanar-unify',
      'corners-unify',
      'tinted-glass-unify',
    ].map((name) => snapshot(name).frames),
    history,
  )
  const entries = Object.keys(frames).filter((name) => frames[name].unit === 'M4B.2g')
  const additions = []
  // Several quality tiers produce the same PNG. Verify every file but decode identical bytes only once.
  const pixels = new Map<string, string>()
  for (const name of entries) {
    const entry = frames[name]
    const previous = prior[name]?.frame ?? prior[name]
    if (previous) {
      expect(bakedSkyFrame(name, previous).presented, name).not.toBe(previous.presented)
      expect(() => bakedSkyFrame(name, entry)).toThrow(name + '.replaces')
    } else {
      additions.push(name)
      expect(entry.replaces, name).toBeUndefined()
    }
    const file = 'docs/superpowers/audits/m4b-2-frames/M4B.2g/' + name.replaceAll('/', '-') + '.png'
    const bytes = readFileSync(file)
    const key = createHash('sha256').update(bytes).digest('hex')
    if (!pixels.has(key)) pixels.set(key, createHash('sha256').update(decodePng(bytes).rgba).digest('hex'))
    expect(pixels.get(key), name).toBe(entry.presented)
  }
  expect(entries).toContain('looks')
  expect(entries).toContain('modern')
  expect(additions).toHaveLength(18)
}, 120_000)
