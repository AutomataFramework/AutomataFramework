export function layerNames(names: readonly string[]): string[] {
  return [...new Set([...names, 'world'])]
}

export function collisionGroups(layers: readonly string[], layer = 'world', mask?: readonly string[]): number {
  function bit(name: string) {
    const index = layers.indexOf(name)
    if (index < 0) throw new Error(`Add layer "${name}" to the physics settings before using it.`)
    return 1 << index
  }
  const filter = mask === undefined ? 0xffff : mask.reduce((bits, name) => bits | bit(name), 0)
  return ((bit(layer) << 16) | filter) >>> 0
}
