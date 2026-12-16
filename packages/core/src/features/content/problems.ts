import type { Problem } from '../../lib/result.ts'

export const problem = (file: string, line: number, message: string, fix: string): Problem => ({
  file,
  line,
  message,
  fix,
})
