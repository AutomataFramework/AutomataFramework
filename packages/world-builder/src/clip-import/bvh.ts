import type { Result, Vector3D } from '@automataframework/core'

const largestFloat32 = 3.4028234663852886e38
const channelNames = ['Xposition', 'Yposition', 'Zposition', 'Xrotation', 'Yrotation', 'Zrotation'] as const
export type BvhChannel = (typeof channelNames)[number]

/** Parent indices follow file order. The root has parent -1 and an End Site contributes only its offset. */
export type BvhJoint = {
  readonly name: string
  readonly parent: number
  readonly offset3D: Vector3D
  readonly channels: readonly BvhChannel[]
}

/** Each frame stores one value per channel in the order declared by the hierarchy. */
export type BvhMotion = {
  readonly joints: readonly BvhJoint[]
  readonly frames: number
  readonly frameSeconds: number
  readonly values: Float32Array
}

function decimal(text: string): number {
  const value = Number(text)
  if (!Number.isFinite(value) || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(text))
    throw SyntaxError('Expected a finite decimal number, found "' + text + '".')
  return value
}

function offset(statement: string): Vector3D {
  const [keyword, x, y, z, extra] = statement.split(/\s+/)
  if (keyword !== 'OFFSET' || !x || !y || !z || extra) throw SyntaxError('Expected OFFSET followed by three numbers.')
  return { x: decimal(x), y: decimal(y), z: decimal(z) }
}

function channels(statement: string): BvhChannel[] {
  const [keyword, count, ...names] = statement.split(/\s+/)
  if (keyword !== 'CHANNELS' || !count || !/^\d+$/.test(count) || !names.length || Number(count) !== names.length)
    throw SyntaxError('Expected CHANNELS followed by a count and that many channel names.')
  const result: BvhChannel[] = []
  for (const name of names) {
    const channel = channelNames.find((candidate) => candidate === name)
    if (!channel) throw SyntaxError('Unknown channel "' + name + '".')
    if (result.includes(channel)) throw SyntaxError('Repeated channel "' + name + '".')
    result.push(channel)
  }
  return result
}

function jointName(statement: string, parent: number): string {
  const root = parent === -1
  if (!root && /^End\s+Site$/.test(statement)) return 'End Site'
  const declaration = root ? /^ROOT\s+(\S+)$/ : /^JOINT\s+(\S+)$/
  const name = declaration.exec(statement)?.[1]
  if (!name) throw SyntaxError(root ? 'Expected ROOT and a name.' : 'Expected JOINT and a name, End Site or }.')
  return name
}

class Reader {
  private readonly lines: string[]
  line = 0
  private parts: string[] = []

  constructor(text: string) {
    const content = text.trimEnd()
    this.lines = content ? content.split(/\r?\n/) : []
  }

  private next(): string {
    while (!this.parts.length && this.line < this.lines.length) {
      const line = this.lines[this.line++]!
      this.parts = line
        .split(/([{}])/)
        .map((part) => part.trim())
        .filter(Boolean)
        .toReversed()
    }
    if (!this.parts.length) this.line = this.lines.length + 1
    return this.parts.pop() ?? ''
  }

  private expect(keyword: string) {
    if (this.next() !== keyword) throw SyntaxError('Expected ' + keyword + '.')
  }

  private hierarchy(): BvhJoint[] {
    this.expect('HIERARCHY')
    const joints: BvhJoint[] = []
    let parent = -1
    do {
      const statement = this.next()
      if (statement === '}' && parent >= 0) {
        parent = joints[parent]!.parent
        continue
      }
      const name = jointName(statement, parent)
      const end = name === 'End Site'
      this.expect('{')
      const offset3D = offset(this.next())
      joints.push({ name, parent, offset3D, channels: end ? [] : channels(this.next()) })
      if (end) this.expect('}')
      else parent = joints.length - 1
    } while (parent !== -1)
    return joints
  }

  motion(): BvhMotion {
    const joints = this.hierarchy()
    this.expect('MOTION')
    const frames = Number(/^Frames\s*:\s*(\d+)$/.exec(this.next())?.[1])
    if (!Number.isSafeInteger(frames) || frames < 1) throw SyntaxError('Expected Frames: and a positive integer.')
    const time = /^Frame\s+Time\s*:\s*(\S+)$/.exec(this.next())?.[1]
    if (!time) throw SyntaxError('Expected Frame Time: and the duration in seconds.')
    const frameSeconds = decimal(time)
    if (frameSeconds <= 0) throw SyntaxError('Frame Time must be positive.')
    const width = joints.reduce((sum, joint) => sum + joint.channels.length, 0)
    return { joints, frames, frameSeconds, values: this.samples(frames, width) }
  }

  private samples(frames: number, width: number): Float32Array {
    if (this.parts.length) throw SyntaxError('Expected a new line after Frame Time.')
    const samples: number[] = []
    for (let frame = 1; frame <= frames; frame++) {
      const row = this.lines[this.line++]
      if (row === undefined) throw SyntaxError('Missing frame ' + frame + ' of ' + frames + '.')
      const fields = row.match(/\S+/g) ?? []
      if (fields.length !== width) throw SyntaxError(`Frame ${frame} needs ${width} values, found ${fields.length}.`)
      for (const field of fields) {
        const value = decimal(field)
        if (value < -largestFloat32 || value > largestFloat32) throw SyntaxError('Number exceeds the float32 range.')
        samples.push(value)
      }
    }
    if (this.next()) throw SyntaxError('Expected only ' + frames + ' frames.')
    return new Float32Array(samples)
  }
}

/** Reads a single BVH capture and reports the first malformed line in the source file. */
export function readBvh(file: string, text: string): Result<BvhMotion> {
  const reader = new Reader(text)
  try {
    return { ok: true, value: reader.motion() }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return {
      ok: false,
      problems: [
        { file, line: reader.line, message: error.message, fix: 'Correct the BVH declaration or frame on this line.' },
      ],
    }
  }
}
