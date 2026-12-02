/** One mistake in a game's files, written so a person can act on it. */
export type Problem = { file: string; line: number; message: string; fix: string }

export type Result<Value> = { ok: true; value: Value } | { ok: false; problems: Problem[] }

export const ok = <Value>(value: Value): Result<Value> => ({ ok: true, value })
export const fail = (problems: Problem[]): Result<never> => ({ ok: false, problems })
