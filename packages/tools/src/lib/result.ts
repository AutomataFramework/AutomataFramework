import type { Problem, Result } from '@automataframework/core'

export const ok = <Value>(value: Value): Result<Value> => ({ ok: true, value })
export const fail = (problems: Problem[]): Result<never> => ({ ok: false, problems })
