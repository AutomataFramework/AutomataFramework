import type { LinkCheck, Path, Problem } from '@automataframework/core'
import type { BrainFile, BrainNode } from '@automataframework/extensions/brains'

const locations = Symbol('locations')
export const brainLinks3D: LinkCheck = {
  kind: 'brain',
  locate(file, lineOf) {
    Object.defineProperty(file, locations, { value: lineOf, configurable: true })
  },
  problems({ manifest, files }) {
    const places = new Set<string>()
    const problems: Problem[] = []
    for (const { kind, id } of manifest.content) {
      if (kind !== 'environment3D' || !files[id]) continue
      const { sectors, portals } = files[id] as Record<'sectors' | 'portals', { id: string }[]>
      for (const place of [...sectors, ...portals]) places.add(place.id)
    }
    for (const { kind, id, path: file } of manifest.content) {
      if (kind !== 'brain' || !files[id]) continue
      const brain = files[id] as BrainFile
      const visit = (node: BrainNode, path: Path): void => {
        if ('children' in node) node.children.forEach((child, index) => visit(child, [...path, 'children', index]))
        if (node.type !== 'action' || node.name !== 'walk-to-3d') return
        const place = node.params?.['place']
        if (typeof place !== 'string' || !places.has(place))
          problems.push({
            file,
            line: (brain as { [locations]?: (path: Path) => number })[locations]?.([...path, 'params', 'place']) ?? 1,
            message:
              typeof place === 'string'
                ? `No sector or portal named "${place}" is listed.`
                : '"walk-to-3d" needs a place.',
            fix: 'Set "place" to a sector or portal id in a listed environment3D file.',
          })
      }
      brain.wants.forEach((want, index) => visit(want.tree, ['wants', index, 'tree']))
    }
    return problems
  },
}
