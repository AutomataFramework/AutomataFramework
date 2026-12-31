import { expect, test } from 'bun:test'
import { migrateLookEntry } from '../../scripts/migrate-look-entry.ts'

const entry = '@automataframework/3d/'
const retro = 'vintage'
const physical = 'modern'

test('migrate imports, direct options and live controls without renaming other data', () => {
  const source = `
import { ${retro}Look as open, type VintageControls } from '${entry}${retro}'
import { ${physical}Look, type Material, modernTier, renderGraph } from '${entry}${physical}'
const vintage = open({ pointLights: lights, ready(view) { view.update({ pointLights: [] }) } })
const film = ${physical}Look({ points, now: clock })
const graph = renderGraph(modernTier(3, true))
const panel: Partial<Material> = {}
score.update({ points: 1 })
`
  const migrated = migrateLookEntry('game.ts', source)
  expect(migrated.match(/from .@automataframework\/3d\/look./g)).toHaveLength(1)
  expect(migrated).toContain('createLook(vintagePreset, { lamps: lights')
  expect(migrated).toContain('view.update({ lamps: [] })')
  expect(migrated).toContain('createLook(modern, { lamps: points, time: clock })')
  expect(migrated).toContain('graphOutline(tierFor(3, true))')
  expect(migrated).toContain('Partial<PhysicalMaterial>')
  expect(migrated).toContain('score.update({ points: 1 })')
  expect(migrateLookEntry('game.ts', migrated)).toBe(migrated)
})

test('namespace and type-only imports retain their scope', () => {
  const migrated = migrateLookEntry(
    'game.ts',
    `import * as studio from '${entry}${physical}'
import type { VintageControls } from '${entry}${retro}'
const look = studio.${physical}Look()
const budget = studio.modernTiers.high
type Finish = studio.Material`,
  )
  expect(migrated).toContain("import type { LookControls } from '@automataframework/3d/look'")
  expect(migrated).toContain('studio.createLook(studio.modern)')
  expect(migrated).toContain('studio.tierBudgets.high')
  expect(migrated).toContain('type Finish = studio.PhysicalMaterial')
})

test('tier arrays and namespace types use the keys of the corresponding budgets', () => {
  const migrated = migrateLookEntry(
    'game.ts',
    `import type { ModernTier } from '${entry}${physical}'
import * as ns from '${entry}${physical}'
type Tiers = ModernTier[]
type Tier = ns.ModernTier`,
  )
  expect(migrated).toContain('type Tiers = (keyof typeof tierBudgets)[]')
  expect(migrated).toContain('type Tier = (keyof typeof ns.tierBudgets)')
})
