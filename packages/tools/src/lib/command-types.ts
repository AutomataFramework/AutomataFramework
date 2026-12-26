import type { Result } from '@automataframework/core'
import type { z } from 'zod'

type Page = {
  goto(url: string): Promise<unknown>
  evaluate<Value, Argument = void>(
    read: (argument: Argument) => Value | Promise<Value>,
    argument?: Argument,
  ): Promise<Value>
  screenshot(): Promise<Uint8Array>
  close(): Promise<void>
}

export type Io = {
  cwd: string
  env: Record<string, string | undefined>
  say(line: string): void
  colour?: boolean
  command?(name: string): ((input: unknown) => Promise<Result<unknown>>) | undefined
  browser?(): Promise<Page>
}

export type Command = {
  name: string
  tool: string
  summary: string
  input: z.ZodObject
  run(input: never, io: Io): Promise<Result<unknown>>
}
