import type { Result } from '@automataframework/core'
import type { Outside } from '../asset-adapters/contract/outside.ts'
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

/** Provides project access and output for commands. */
export type Io = {
  cwd: string
  env: Record<string, string | undefined>
  say(line: string): void
  colour?: boolean
  command?(name: string): ((input: unknown) => Promise<Result<unknown>>) | undefined
  outside?: Outside
  browser?(): Promise<Page>
}

/** Defines a command's inputs and execution behaviour. */
export type Command = {
  name: string
  tool: string
  summary: string
  input: z.ZodObject
  run(input: never, io: Io): Promise<Result<unknown>>
}
