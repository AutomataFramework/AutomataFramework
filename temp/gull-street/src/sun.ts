import atmosphere from '../public/content/sundown.json' with { type: 'json' }

const { x, y, z } = atmosphere.sun.direction3D
const length = Math.hypot(x, y, z)
/** The way to the sun, one long. */
export const toSun = { x: x / length, y: y / length, z: z / length }
