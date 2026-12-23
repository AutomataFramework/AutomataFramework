import { beforeAll, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { publicApi } from '../scripts/characterization/inventory.ts'

type Declarations = Record<string, string[]>
const changelog = readFileSync('CHANGELOG.md', 'utf8')
let published: Declarations

beforeAll(() => {
  published = publicApi('declarations')
}, 30_000)

// A shallow PR checkout has no base commit. Each migration records the declarations it introduces.
function checkEntry(text: string, declarations: Declarations) {
  const digest = createHash('sha256').update(JSON.stringify(declarations)).digest('hex')
  const marker = `<!-- Public API: ${digest} -->`
  const entry = text.split(/^### /m).at(1)
  if (!entry?.trimEnd().endsWith(marker) || !/^- \S/m.test(entry))
    throw Error(`Add a CHANGELOG.md entry explaining the edit and end it with\n${marker}`)
}

test('the latest changelog entry covers the published exports and signatures', () => {
  checkEntry(changelog, published)
})

test('an export removal or a changed argument needs a new entry', () => {
  const entry = '@automataframework/2d'
  const drawing = published[entry]!
  const withoutCircle = drawing.filter((line) => !line.startsWith('drawCircle2D:'))
  const changed = drawing.map((line) => line.replace('radius: number', 'radius: string'))
  expect(() => checkEntry(changelog, { ...published, [entry]: withoutCircle })).toThrow('CHANGELOG.md')
  expect(() => checkEntry(changelog, { ...published, [entry]: changed })).toThrow('CHANGELOG.md')
})
