import { checkFile, parseJson, type Entry, type Path, type Problem, type Result } from '@automataframework/core'
import { sectorsSchema, surfaceMaterials, type SectorsPlan } from '@automataframework/3d/scene'
import { trianglesOverlap, triangulate2D, type Triangle2D } from '../plan/polygon-geometry.ts'
import { checkNavigationLinks3D } from '../plan-compile/ground.ts'
import {
  type CompiledSectors,
  splitPerimeter,
  buildShell,
  meshSector,
  floorAt,
  ceilingAt,
  standingHeight,
} from '../plan-compile/compile.ts'

export type { CompiledSectors }
const kinds = { sectors3D: { check: sectorsSchema, own: false, shape: undefined } }
/**
 * Checks sector source text and compiles the layout.
 * @param text - JSON source.
 * @param entry - Manifest entry for diagnostics.
 */
export function checkSectors(text: string, entry: Entry): Result<CompiledSectors> {
  const parsed = parseJson(text)
  const checked = checkFile(text, entry, kinds)
  if (!checked.ok)
    return {
      ok: false,
      problems: checked.problems.map((problem) => {
        if (problem.fix || problem.message.startsWith('"kind" should be ')) return problem
        const fix = problem.message.includes('"format"') ? 'Set "format" to 1.' : 'Use the value shown in the message.'
        return { ...problem, fix }
      }),
    }
  if (!parsed.ok || entry.kind !== 'sectors3D')
    return {
      ok: false,
      problems: [
        { file: entry.path, line: 1, message: 'This file is not a sector plan.', fix: 'Choose a sectors3D file.' },
      ],
    }
  const plan = checked.value as SectorsPlan
  for (const key of ['tintedShadows', 'coplanarCull'] as const) {
    if (plan.bake?.[key] !== false) continue
    delete plan.bake[key]
    if (!Object.keys(plan.bake).length) delete plan.bake
  }
  for (const sector of plan.sectors) {
    const tag = sector.components?.navigation3D
    if (tag !== undefined) sector.walkable = tag !== 'blocked'
  }
  const problems: Problem[] = []
  function issue(path: Path, message: string, fix: string) {
    problems.push({ file: entry.path, line: parsed.ok ? parsed.lineOf(path) : 1, message, fix })
  }
  const byId = new Map(plan.sectors.map((s) => [s.id, s]))
  if (!byId.get(plan.start)?.walkable)
    issue(['start'], 'The start must name a walkable sector.', 'Choose a walkable sector from the list.')
  const { failures, ...shell } = buildShell(plan)
  for (const { index, reason } of failures) {
    const opening = plan.openings[index]!
    const path = ['openings', index]
    const missing = (['from', 'to'] as const).filter((end) => !byId.has(opening[end]))
    if (missing.length) {
      for (const end of missing)
        issue([...path, end], 'The opening names a missing sector.', 'Choose an id from sectors.')
    } else if (reason === 'ceiling')
      issue([...path, 'height'], 'The opening goes above the ceiling.', 'Lower the sill or reduce the height.')
    else if (reason === 'overlap') issue(path, 'Two openings overlap.', 'Move one opening clear of the other.')
    else
      issue(
        [...path, 'a2D'],
        'The opening does not fit on a shared wall.',
        'Place both ends on the same edge shared by the two sectors.',
      )
  }
  for (const [index, id] of plan.reach.entries()) {
    if (!byId.has(id)) issue(['reach', index], 'The destination is missing.', 'Choose an id from sectors.')
    else if (!failures.length && !Object.hasOwn(shell.routes, id))
      issue(
        ['reach', index],
        'There is no walking route to ' + id + '.',
        'Connect it to the start with walkable openings.',
      )
  }
  const meshes: Triangle2D[][] = []
  for (const [index, s] of plan.sectors.entries()) {
    const path = ['sectors', index]
    for (const [side, surface] of Object.entries(s.surfaces)) {
      if (surface && !Object.hasOwn(surfaceMaterials, surface.material))
        issue(
          [...path, 'surfaces', side, 'material'],
          `Unknown material "${surface.material}" on ${s.id} ${side}.`,
          'Choose a material from ' + Object.keys(surfaceMaterials).join(', ') + '.',
        )
    }
    try {
      meshes.push(triangulate2D(splitPerimeter(s, shell.portals)))
    } catch {
      issue([...path, 'loop2D'], 'The floor cannot be divided into triangles.', 'Move the loop points farther apart.')
      meshes.push([])
    }
    const clearance = s.walkable ? standingHeight : 0
    if (s.loop2D.some((p) => ceilingAt(s, p) - floorAt(s, p) + 1e-12 < clearance || ceilingAt(s, p) <= floorAt(s, p)))
      issue(
        [...path, 'ceiling'],
        'The ceiling is too low in ' + s.id + '.',
        s.walkable ? 'Leave at least 1.7 metres above the entire floor.' : 'Raise the ceiling above the floor.',
      )
    for (const [slot, other] of plan.sectors.slice(0, index).entries()) {
      if (
        trianglesOverlap(meshes[index]!, meshes[slot]!, [
          (p) => ceilingAt(s, p) - floorAt(other, p),
          (p) => ceilingAt(other, p) - floorAt(s, p),
        ])
      )
        issue(
          [...path, 'loop2D'],
          s.id + ' and ' + other.id + ' overlap at the same height.',
          'Separate their floors or move their edges apart.',
        )
    }
  }
  if (problems.length) return { ok: false, problems }
  const value = { ...shell, sectors: plan.sectors.map((sector, index) => meshSector(sector, meshes[index]!)) }
  checkNavigationLinks3D(value, issue)
  return problems.length ? { ok: false, problems } : { ok: true, value }
}
/**
 * Compiles and validates a sector plan.
 * @param plan - Sector definitions and connections.
 */
export function compileSectors(plan: SectorsPlan) {
  return checkSectors(JSON.stringify(plan), { id: plan.id, kind: 'sectors3D', path: plan.id + '.json' })
}
