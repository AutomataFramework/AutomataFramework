import type { Path } from '@automataframework/core'
/** An upgraded lane came from a single step in a legacy together group. */
export function writtenPath(source: unknown, path: Path) {
  if (
    source &&
    typeof source === 'object' &&
    'kind' in source &&
    source.kind === 'sequence' &&
    'format' in source &&
    Number(source.format) < 3 &&
    path[2] === 'lanes'
  ) {
    return [...path.slice(0, 2), 'steps', path[3]!, ...path.slice(6)]
  }
  return path
}
