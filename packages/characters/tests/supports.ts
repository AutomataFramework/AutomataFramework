import { bakeDigest, checkPoses } from '@automataframework/3d/bake'
import { automataBase } from '@automataframework/base-figures'
import { readFileSync } from 'node:fs'
import { harbour } from '../fixtures/harbour.ts'
import { defaultTemplate, defaultAppearance, shapeBody } from '../src/author.ts'
import { bodySupports } from '../src/garment-support/support.ts'

const { third, body } = harbour()
export const forms = [
  ...automataBase.map(({ id, asset }) => ({
    id,
    template: defaultTemplate(id),
    bytes: readFileSync(new URL('../../base-figures/' + asset.path, import.meta.url)),
  })),
  { id: third.id, template: third, bytes: body },
]
export function hullDigest(base: (typeof forms)[number]) {
  const mesh = shapeBody(base, defaultAppearance(base.template).body)
  const supports = bodySupports(mesh, checkPoses(mesh.rig))
  const sections = []
  for (const { joints, reach } of supports) {
    const samples = [0, 0.25, 0.5, 0.75, 1].flatMap((along) => [
      reach({ x: 1, y: 0, z: 0 }, along),
      reach({ x: 0, y: 0, z: 1 }, along),
    ])
    sections.push([joints, ...samples])
  }
  return bakeDigest(JSON.stringify(sections))
}
