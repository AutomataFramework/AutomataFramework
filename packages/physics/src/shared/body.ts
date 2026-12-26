import type { BodyType } from './fields.ts'

export function rigidDescription<Description>(
  builder: {
    fixed(): Description
    dynamic(): Description
    kinematicPositionBased(): Description
    kinematicVelocityBased(): Description
  },
  body: { type: BodyType; movedBy?: string | undefined },
) {
  switch (body.type) {
    case 'static':
      return builder.fixed()
    case 'rigidbody':
      return builder.dynamic()
    case 'kinematic':
      return body.movedBy === 'position' ? builder.kinematicPositionBased() : builder.kinematicVelocityBased()
  }
}

export function requirePosition(
  id: string,
  body: { bodyType(): number; isFixed(): boolean; isDynamic(): boolean },
  position: number,
) {
  if (body.bodyType() === position) return
  const type = body.isFixed() ? 'static' : body.isDynamic() ? 'rigidbody' : 'kinematic moved by velocity'
  throw Error(`Body "${id}" is ${type}. Use a kinematic body with movedBy: 'position'.`)
}
