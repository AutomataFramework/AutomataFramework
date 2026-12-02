// 4 by 4 matrices in column order, as WebGL and WebGPU read them. Drawing only: nothing here is ever in the state.
export type Mat4 = Float32Array
export type Vec3 = readonly [number, number, number]
export type Quat = readonly [number, number, number, number]

export const identity = (): Mat4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

export function multiply(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  const r = new Float32Array(16)
  for (let col = 0; col < 4; col += 1)
    for (let row = 0; row < 4; row += 1) {
      let sum = 0
      for (let k = 0; k < 4; k += 1) sum += (a[k * 4 + row] ?? 0) * (b[col * 4 + k] ?? 0)
      r[col * 4 + row] = sum
    }
  out.set(r)
  return out
}

/** Moved to `at`, turned by `turn`, then sized by `size` (applied in the other order: size, turn, move). */
export function compose(out: Mat4, at: Vec3, turn: Quat, size: Vec3): Mat4 {
  const [x, y, z, w] = turn
  const [sx, sy, sz] = size
  out.set([
    (1 - 2 * (y * y + z * z)) * sx,
    2 * (x * y + z * w) * sx,
    2 * (x * z - y * w) * sx,
    0,
    2 * (x * y - z * w) * sy,
    (1 - 2 * (x * x + z * z)) * sy,
    2 * (y * z + x * w) * sy,
    0,
    2 * (x * z + y * w) * sz,
    2 * (y * z - x * w) * sz,
    (1 - 2 * (x * x + y * y)) * sz,
    0,
    at[0],
    at[1],
    at[2],
    1,
  ])
  return out
}

/** The view from a camera at `at` turned by `turn`: the inverse of where the camera is. */
export function viewOf(out: Mat4, at: Vec3, turn: Quat): Mat4 {
  const [x, y, z, w] = turn
  compose(out, [0, 0, 0], [-x, -y, -z, w], [1, 1, 1])
  const tx = -((out[0] ?? 0) * at[0] + (out[4] ?? 0) * at[1] + (out[8] ?? 0) * at[2])
  const ty = -((out[1] ?? 0) * at[0] + (out[5] ?? 0) * at[1] + (out[9] ?? 0) * at[2])
  const tz = -((out[2] ?? 0) * at[0] + (out[6] ?? 0) * at[1] + (out[10] ?? 0) * at[2])
  out[12] = tx
  out[13] = ty
  out[14] = tz
  return out
}

/**
 * A perspective lens: `fov` in degrees from top to bottom. WebGPU keeps depth from 0 to 1, WebGL from -1 to 1, so
 * `zeroToOne` picks which.
 */
export function perspective(out: Mat4, fov: number, aspect: number, near: number, far: number, zeroToOne: boolean): Mat4 {
  const f = 1 / Math.tan((fov * Math.PI) / 360)
  out.fill(0)
  out[0] = f / aspect
  out[5] = f
  out[11] = -1
  if (zeroToOne) {
    out[10] = far / (near - far)
    out[14] = (far * near) / (near - far)
  } else {
    out[10] = (far + near) / (near - far)
    out[14] = (2 * far * near) / (near - far)
  }
  return out
}

/** A turn of `angle` radians about the z axis. */
export const aboutZ = (angle: number): Quat => [0, 0, Math.sin(angle / 2), Math.cos(angle / 2)]

/** Where `point` lands on the screen, from -1 to 1 each way (y up), or null when it is behind the camera. */
export function project(m: Mat4, point: Vec3): [number, number] | null {
  const [x, y, z] = point
  const at = (i: number): number => m[i] ?? 0
  const w = at(3) * x + at(7) * y + at(11) * z + at(15)
  if (w <= 0) return null
  return [(at(0) * x + at(4) * y + at(8) * z + at(12)) / w, (at(1) * x + at(5) * y + at(9) * z + at(13)) / w]
}
