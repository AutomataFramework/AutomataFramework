import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseJson, type Problem } from '@automataframework/core'
import { besideOrNext } from '../../lib/beside.ts'
import type { Loaded } from '../../check-words/words.ts'

type Plan = {
  id: string
  navigationMesh?: boolean
  sectors: { id: string; components?: { navigationLink3D?: unknown } }[]
}
type Worlds = { readNavigation3D(file: unknown, links: unknown[]): { unattached: number[] } }

export async function linkProblems(cwd: string, files: readonly Loaded[]) {
  const problems: Problem[] = []
  const plans = files.filter((file) => file.kind === 'sectors3D' && (file.value as Plan).navigationMesh)
  if (!plans.length) return problems
  const worlds = await besideOrNext<Worlds>(cwd, '@automataframework/worlds', 'index')
  for (const { path, text, value } of plans) {
    const plan = value as Plan
    const sectors = plan.sectors.filter((sector) => sector.components?.navigationLink3D)
    const mesh = join(cwd, 'public/built', plan.id, 'navigation-mesh.json')
    if (!sectors.length || !existsSync(mesh)) continue
    if (!worlds?.readNavigation3D) {
      problems.push({
        file: path,
        line: 1,
        message: 'Cannot check navigation links for ' + plan.id + '.',
        fix: 'Use the matching @automataframework/worlds package to check baked links.',
      })
      continue
    }
    const parsed = parseJson(text)
    try {
      const routes = worlds.readNavigation3D(
        JSON.parse(readFileSync(mesh, 'utf8')),
        sectors.map((sector) => sector.components!.navigationLink3D),
      )
      for (const index of routes.unattached) {
        const sector = sectors[index]!
        problems.push({
          file: path,
          line: parsed.ok
            ? parsed.lineOf(['sectors', plan.sectors.indexOf(sector), 'components', 'navigationLink3D'])
            : 1,
          message: sector.id + ' navigationLink3D has an end farther than 0.5 metres from the baked mesh.',
          fix: 'Move both ends onto walkable polygons and rebuild the environment.',
        })
      }
    } catch {
      problems.push({
        file: path,
        line: 1,
        message: 'Cannot read the navigation mesh for ' + plan.id + '.',
        fix: 'Rebuild the environment.',
      })
    }
  }
  return problems
}
