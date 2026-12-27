/** Returns texture limits and triangle targets for each class of model. */
export function modelBudgets() {
  const sides = {
    'prop-small': 512,
    prop: 1024,
    'prop-large': 2048,
    structure: 2048,
    tree: 1024,
    foliage: 1024,
    soft: 1024,
    figure: 2048,
  }
  const targets = {
    'prop-small': [1500, 400, 10],
    prop: [4000, 1000, 14],
    'prop-large': [12000, 3000, 24],
    structure: [20000, 5000, 40],
    tree: [6000, 1500, 24],
    foliage: [3000, 800, 14],
    soft: [3000, 800, 14],
  } as const
  type Kind = keyof typeof targets
  function limits(kind: Kind) {
    const [lod0, lod1, far] = targets[kind]
    const side = sides[kind]
    return { lod0, lod1, far, side, textureBytes: 3 * 4 * side * side + atlasBytes }
  }

  const atlasBytes = 2 * 512 * 512 * 4
  return { sides, limits, figureTriangles: 20000, targets }
}
