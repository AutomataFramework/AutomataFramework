import type { Result } from '@automataframework/core'
export function failure(error: unknown): Result<never> {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : 'Check the inspection settings and try again.'
  return { ok: false, problems: [{ file: '', line: 0, message, fix: '' }] }
}
