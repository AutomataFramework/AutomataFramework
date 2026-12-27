/** One mistake in a game's files, written so a person can act on it. */
export type Problem = { file: string; line: number; message: string; fix: string }

/** Distinguishes a successful value from reported problems. */
export type Result<Value, Found = Problem> = { ok: true; value: Value } | { ok: false; problems: Found[] }

export const ok = <Value>(value: Value): { ok: true; value: Value } => ({ ok: true, value })
export const fail = <Found = Problem>(problems: Found[]): { ok: false; problems: Found[] } => ({ ok: false, problems })
