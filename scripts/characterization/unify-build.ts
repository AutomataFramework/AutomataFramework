// Vite runs these probes only in the private U1a build. The public trace omits resource declarations.
export function unifyBuild(source: string, id: string) {
  function replace(anchor: string, replacement: string) {
    if (!source.includes(anchor)) throw Error('Missing characterization anchor in ' + id + ': ' + anchor)
    return source.replace(anchor, replacement)
  }
  if (id.endsWith('/3d/src/render-graph/execution/graph.ts'))
    return replace('node: node.name,', 'node: node.name, reads: node.reads, writes: node.writes,')
  if (id.endsWith('/3d/src/look-engine/state/state.ts'))
    return replace(
      'currentFrame = frame',
      'currentFrame = window.unifyScattering ? { ...frame, air: { ...frame.air, scattering: window.unifyScattering } } : frame',
    )
  if (id.endsWith('/3d/src/modern.ts'))
    return replace(
      'ready?.({ ...view, update',
      '((controls) => { window.unifyModern = controls; ready?.(controls) })({ ...view, update',
    )
  if (id.endsWith('/sample-3d/src/game.ts'))
    return (
      "import { vintageLook } from '@automataframework/3d/vintage'\n" +
      "import { modernLook } from '@automataframework/3d/modern'\n" +
      replace('looks: [plainLook()]', 'looks: [plainLook(), vintageLook(), modernLook()]')
    )
}
