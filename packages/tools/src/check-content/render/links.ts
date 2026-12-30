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
type Worlds = { readNavigation(file: unknown, links: unknown[]): { unattached: number[] } }

export async function linkProblems(cwd: string, files: readonly Loaded[]) {
  const plans = files.filter((file) => file.kind === 'sectors3D' && (file.value as Plan).navigationMesh)
  if (!plans.length) return []
  const worlds = await besideOrNext<Worlds>(cwd, '@automataframework/worlds', 'index')
  return plans.flatMap(({ path, text, value }): Problem[] => {
    const plan = value as Plan
    const links = plan.sectors.flatMap(({ id, components }, index) => {
      const link = components?.navigationLink3D
      return link ? [{ id, index, link }] : []
    })
    const mesh = join(cwd, 'public/built', plan.id, 'navigation-mesh.json')
    if (!links.length || !existsSync(mesh)) return []
    const problem = (message: string, fix: string, line = 1) => ({ file: path, line, message, fix })
    if (!worlds?.readNavigation)
      return [
        problem(
          'Cannot check navigation links for ' + plan.id + '.',
          'Use the matching @automataframework/worlds package to check baked links.',
        ),
      ]
    try {
      const routes = worlds.readNavigation(
        JSON.parse(readFileSync(mesh, 'utf8')),
        links.map(({ link }) => link),
      )
      const parsed = parseJson(text)
      return routes.unattached.map((index) => {
        const sector = links[index]!
        return problem(
          sector.id + ' navigationLink3D has an end farther than 0.5 metres from the baked mesh.',
          'Move both ends onto walkable polygons and rebuild the environment.',
          parsed.ok ? parsed.lineOf(['sectors', sector.index, 'components', 'navigationLink3D']) : 1,
        )
      })
    } catch {
      return [problem('Cannot read the navigation mesh for ' + plan.id + '.', 'Rebuild the environment.')]
    }
  })
}
