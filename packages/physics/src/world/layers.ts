export const allCollisionLayers = 0xffff

export function layerNames(names: readonly string[]): string[] {
  const layers = new Set([...names, 'world'])
  if (layers.size < 16) layers.add('props')
  return [...layers]
}

export function collisionGroups(layers: readonly string[], layer = 'world', mask?: readonly string[]): number {
  function bit(name: string, filter = false) {
    const index = layers.indexOf(name)
    // Older scenes may already use all sixteen slots. A props query there has no matches.
    if (filter && index < 0 && name === 'props' && layers.length === 16) return 0
    if (index < 0) throw new Error(`Add layer "${name}" to the physics settings before using it.`)
    return 1 << index
  }
  const filter = mask === undefined ? allCollisionLayers : mask.reduce((bits, name) => bits | bit(name, true), 0)
  return ((bit(layer) << 16) | filter) >>> 0
}
