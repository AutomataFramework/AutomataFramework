import { type Context, partOf } from '../context/context.ts'

type Level = 0 | 1 | 2
const key = Symbol('motion')
const motion = (own?: Context) => partOf(key, (): { level: Level } => ({ level: 0 }), own)

export function setMotion(level: Level, own?: Context): void {
  motion(own).level = level
}

export function motionLevel(): Level {
  return motion().level
}
