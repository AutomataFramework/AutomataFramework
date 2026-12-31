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
  if (id.split('?')[0]!.endsWith('/3d/src/look.ts'))
    return replace('ready?.({', '((controls) => { if (physical) window.unifyModern = controls; ready?.(controls) })({')
  if (id.endsWith('/sample-3d/src/game.ts'))
    return (
      "import { createLook, vintage, modern } from '@automataframework/3d/look'\n" +
      replace('looks: [plainLook()]', 'looks: [plainLook(), createLook(vintage), createLook(modern)]')
    )
}
