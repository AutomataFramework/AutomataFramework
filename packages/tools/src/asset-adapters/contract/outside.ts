import type { Client } from '@modelcontextprotocol/sdk/client/index.js'

type ProcessOptions = { cwd: string; env: Record<string, string | undefined> }
export type Outside = {
  send(request: Request): Promise<Response>
  start(
    command: readonly string[],
    standardInput: string,
    options: ProcessOptions,
  ): Promise<{ code: number; output: string }>
  connect(
    server: { url: string } | { command: string; args?: string[]; cwd: string; env: Record<string, string> },
  ): Promise<Client>
  wait(milliseconds: number): Promise<void>
  now(): Date
}
