import { readFileSync } from 'node:fs'
import { compare } from './compare.ts'

const pictures = JSON.parse(readFileSync('tests/characterization/frames-m4b-2.snap', 'utf8')).frames

/** Resolve only the frames whose ambient light changed. Preserve the complete prior capture for review. */
export function bakedSkyFrame(name: string, prior: { presented: string }) {
  const entry = pictures[name]
  if (entry?.unit !== 'M4B.2g') return
  const { unit: _unit, status, replaces, ...frame } = entry
  compare(name + '.status', 'provisional', status)
  compare(name + '.replaces', prior.presented, replaces)
  return frame
}
