import type { Problem, Vector3D } from '@automataframework/core'
import type { Picture, Surface, View } from '../check-poses/views.ts'
import { drawTriangles } from '../layer-raster/raster.ts'
import { drawSplats, ink, type Cloud } from '../layer-raster/cover.ts'

/** Identifies where an inner layer shows through an outer layer in a test pose. */
export type LayerLeak = {
  readonly pose: string
  readonly direction: string
  readonly inner: string
  readonly outer: string
  /** A pixel on the exposed surface, in metres. */
  readonly position3D: Vector3D
  readonly pixels: number
  readonly source: 'mesh' | 'splats'
}
/** Minimum connected leak area in pixels at 256 by 512. */
export const leakLimit = 4

function scaledLeakLimit({ width, height }: Picture) {
  return (leakLimit * width * height) / (256 * 512)
}

/**
 * Convert leaks at or above the area-scaled limit into actionable diagnostics.
 * @param file - Source asset or recipe to repair.
 * @param leaks - Joined pixel groups from the layer report.
 * @param picture - Dimensions used for the report, in pixels.
 */
export function leakProblems(file: string, leaks: readonly LayerLeak[], picture: Picture): readonly Problem[] {
  const limit = scaledLeakLimit(picture)
  return leaks
    .filter(({ pixels }) => pixels >= limit)
    .map(({ pose, direction, inner, outer, position3D, source }) => {
      const { x, y, z } = position3D
      const place = [x, y, z].map((value) => value.toFixed(3)).join(', ')
      return {
        file,
        line: 1,
        message: `In ${pose} from ${direction}, "${inner}" shows through "${outer}" at (${place}) metres (${source}).`,
        fix: `Raise the layer of "${outer}", or move it clear of "${inner}" at this place.`,
      }
    })
}

export type Layer = { name: string; order: number }
export const tolerance = 0.04

// A cut-out has no depth of its own. Only bridge a fully enclosed gap,
// never a neckline or a hem open to the outside of the garment.
function holes(
  depth: Float64Array,
  exits: Float64Array,
  width: number,
  scratch: Scratch,
  layer: number,
  start: number,
  end: number,
) {
  const { seen, queue, nearest, expected } = scratch
  seen.fill(0, start, end)
  seen.fill(1, start - width, start)
  seen.fill(1, end, end + width)
  // Discard the exterior spans on each row before searching the few gaps between them.
  for (let row = start; row < end; row += width) {
    let left = row,
      right = row + width - 1
    while (left <= right && depth[left] === -Infinity) seen[left++] = 1
    while (right >= left && depth[right] === -Infinity) seen[right--] = 1
  }
  function fillGap(seed: number) {
    let folded = false,
      open = false,
      closed = true,
      head = 0,
      tail = 1
    let maxNearest = -Infinity,
      near = -Infinity,
      far = Infinity
    queue[0] = seed
    seen[seed] = 2
    function visit(next: number) {
      if (seen[next] === 1) closed = false
      if (seen[next]) return
      const value = depth[next]!
      if (value === -Infinity) {
        seen[next] = 2
        queue[tail++] = next
      } else if (closed) {
        if (exits[next]! > value - 0.002) folded = true
        if (exits[next] === -Infinity) open = true
        near = Math.max(near, value)
        far = Math.min(far, value)
      }
    }
    while (head < tail) {
      const pixel = queue[head++]!
      maxNearest = Math.max(maxNearest, nearest[pixel]!)
      visit(pixel + 1)
      visit(pixel - 1)
      visit(pixel + width)
      visit(pixel - width)
    }
    if (
      !closed ||
      maxNearest > near + 0.002 ||
      folded ||
      (tail === 1 &&
        open &&
        Math.abs(depth[seed - 1]! + depth[seed + 1]! - depth[seed - width]! - depth[seed + width]!) > 0.002) ||
      near - far > 2 * tolerance
    )
      return
    for (let i = 0; i < tail; i++) {
      const pixel = queue[i]!
      if (Math.abs(nearest[pixel]! - (near + far) / 2) <= tolerance) expected[pixel] = layer
    }
  }
  for (let i = start; i < end; i++) if (!seen[i] && depth[i] === -Infinity) fillGap(i)
}

function groups(frame: View, pixels: Uint32Array, { nearest, queue, candidates }: Scratch, countPixels: number) {
  const { width } = frame
  const minimumPixels = Math.min(leakLimit, scaledLeakLimit(frame))
  const results = []
  for (let index = 0; index < countPixels; index++) {
    const start = candidates[index]!
    const pair = pixels[start]!
    if (!pair) continue
    queue[0] = start
    pixels[start] = 0
    let count = 1
    function visit(next: number) {
      if (pixels[next] !== pair) return
      pixels[next] = 0
      queue[count++] = next
    }
    for (let i = 0; i < count; i++) {
      const pixel = queue[i]!
      visit(pixel + 1)
      visit(pixel - 1)
      visit(pixel + width)
      visit(pixel - width)
    }
    if (count < minimumPixels) continue
    const middle = queue[Math.floor(count / 2)]!
    results.push({ pair, pixels: count, position3D: frame.position(middle, nearest[middle]!) })
  }
  return results
}

type Scratch = ReturnType<typeof workspace>
export function workspace(size: number, layers: Layer[], surfaces: Surface[]) {
  const depths = () => layers.map(() => new Float64Array(size))
  return {
    faces: layers.map(() => new Uint32Array(size)),
    oppositeFaces: layers.map(() => new Uint32Array(size)),
    front: depths(),
    back: depths(),
    exits: depths(),
    reverseExits: depths(),
    points: new Float64Array(surfaces.reduce((length, surface) => Math.max(length, surface.positions.length), 0)),
    nearest: new Float64Array(size),
    visible: new Uint16Array(size),
    expected: new Uint16Array(size),
    queue: new Uint32Array(size),
    candidates: new Uint32Array(size),
    seen: new Uint8Array(size),
    mesh: new Uint32Array(size),
    splats: new Uint32Array(size),
    cache: new Map<
      string,
      {
        faces: Uint32Array
        oppositeFaces: Uint32Array
        frame: View
        front: Float64Array
        back: Float64Array
        exit: Float64Array
        reverseExit: Float64Array
      }
    >(),
  }
}

export function rasterPair(frame: View, surfaces: Surface[], scratch: Scratch) {
  const { front, back, cache, points } = scratch
  for (let layer = 0; layer < front.length; layer++) {
    const faces = scratch.faces[layer]!,
      oppositeFaces = scratch.oppositeFaces[layer]!
    const first = front[layer]!,
      second = back[layer]!,
      exit = scratch.exits[layer]!,
      reverseExit = scratch.reverseExits[layer]!
    // Limit the extra depth copies to the two smaller report sizes.
    const rest = first.length <= 128 * 256 && !surfaces.some((s) => s.layer === layer && s.moved)
    const key = frame.name + layer
    const cached = rest && cache.get(key)
    if (
      cached &&
      cached.frame.scale === frame.scale &&
      cached.frame.offsetX === frame.offsetX &&
      cached.frame.offsetY === frame.offsetY &&
      cached.frame.reverseX === frame.reverseX &&
      cached.frame.reverseY === frame.reverseY
    ) {
      faces.set(cached.faces)
      oppositeFaces.set(cached.oppositeFaces)
      first.set(cached.front)
      second.set(cached.back)
      exit.set(cached.exit)
      reverseExit.set(cached.reverseExit)
      continue
    }
    first.fill(-Infinity)
    second.fill(-Infinity)
    exit.fill(-Infinity)
    reverseExit.fill(-Infinity)
    for (const surface of surfaces)
      if (layer === surface.layer)
        drawTriangles(surface, frame, first, second, points, exit, reverseExit, faces, oppositeFaces)
    if (rest && !cached)
      cache.set(key, {
        frame,
        faces: faces.slice(),
        oppositeFaces: oppositeFaces.slice(),
        front: first.slice(),
        back: second.slice(),
        exit: exit.slice(),
        reverseExit: reverseExit.slice(),
      })
  }
}

function meshPictures(width: number, layers: Layer[], scratch: Scratch, depths: Float64Array[], exits: Float64Array[]) {
  const { nearest, visible, expected } = scratch
  nearest.fill(-Infinity)
  expected.fill(0)
  for (const [layer, depth] of depths.entries()) {
    for (let i = 0; i < depth.length; i++)
      if (depth[i] !== -Infinity && depth[i]! >= nearest[i]!) {
        nearest[i] = depth[i]!
        visible[i] = layer
      }
  }
  for (let layer = 1; layer < layers.length; layer++) {
    if (layers[layer]!.order === Infinity) continue
    const depth = depths[layer]!
    let first = 0,
      last = depth.length - 1
    while (first <= last && depth[first] === -Infinity) first++
    if (first > last) continue
    while (depth[last] === -Infinity) last--
    const start = Math.floor(first / width) * width,
      end = (Math.floor(last / width) + 1) * width
    holes(depth, exits[layer]!, width, scratch, layer, start, end)
    for (let i = start; i < end; i++) if (nearest[i]! - depth[i]! <= tolerance) expected[i] = layer
  }
}

function insideSilhouette(nearest: Float64Array, pixel: number, width: number) {
  return (
    nearest[pixel] !== -Infinity &&
    nearest[pixel - 1] !== -Infinity &&
    nearest[pixel + 1] !== -Infinity &&
    nearest[pixel - width] !== -Infinity &&
    nearest[pixel + width] !== -Infinity
  )
}

export function compareLayers(
  frame: View,
  layers: Layer[],
  scratch: Scratch,
  reverse: boolean,
  cloud?: Cloud,
  paint?: ReturnType<typeof ink>,
  associated?: (outer: number, outerFace: number, face: number, splat?: number) => boolean,
) {
  const { nearest, visible, expected, mesh, splats } = scratch
  const { width } = frame
  const size = nearest.length
  const depths = reverse ? scratch.back : scratch.front
  const exits = reverse ? scratch.reverseExits : scratch.exits
  const faces = reverse ? scratch.oppositeFaces : scratch.faces
  meshPictures(width, layers, scratch, depths, exits)
  let meshCount = 0,
    splatCount = 0
  for (let i = width; i < size - width; i++) {
    const outer = expected[i]!
    if (!outer) continue
    if (exits[outer]![i]! > depths[outer]![i]! + 0.002 || !insideSilhouette(nearest, i, width)) expected[i] = 0
    else if (layers[visible[i]!]!.order < layers[outer]!.order) {
      const exit = exits[visible[i]!]![i]!
      if (depths[outer]![i] !== -Infinity && exit < nearest[i]! && exit > depths[outer]![i]! + 0.002) {
        expected[i] = 0
        continue
      }
      if (
        associated &&
        depths[outer]![i] !== -Infinity &&
        !associated(outer, faces[outer]![i]!, faces[visible[i]!]![i]!)
      ) {
        expected[i] = 0
        continue
      }
      mesh[i] = outer * layers.length + visible[i]!
      expected[i] = 0
      scratch.candidates[meshCount++] = i
    }
  }
  const results = meshCount ? collect(mesh, 'mesh', meshCount) : []
  if (cloud) {
    const cover = drawSplats(cloud, frame, layers.length, expected, paint, reverse, {
      associated,
      faces,
      expected,
      depths,
      exits,
      layers,
      tolerance,
    })
    for (let i = width; i < size - width; i++) {
      const outer = expected[i]!
      if (!outer) continue
      let dominant = 0
      for (let j = 1; j < cover.length; j++) if (cover[j]![i]! > cover[dominant]![i]!) dominant = j
      if (cover[dominant]![i]! > 0 && layers[dominant]!.order < layers[outer]!.order) {
        const gap = depths[outer]![i]! - depths[dominant]![i]!
        if (
          !(gap >= 0 && gap <= tolerance) &&
          (expected[i - 1] !== outer ||
            expected[i + 1] !== outer ||
            expected[i - width] !== outer ||
            expected[i + width] !== outer)
        )
          continue
        splats[i] = outer * layers.length + dominant
        scratch.candidates[splatCount++] = i
      }
    }
  }
  function collect(picture: Uint32Array, source: LayerLeak['source'], count: number) {
    return groups(frame, picture, scratch, count).map(({ pair, pixels, position3D }) => ({
      pixels,
      position3D,
      source,
      inner: layers[pair % layers.length]!.name,
      outer: layers[Math.floor(pair / layers.length)]!.name,
    }))
  }
  return splatCount ? results.concat(collect(splats, 'splats', splatCount)) : results
}
