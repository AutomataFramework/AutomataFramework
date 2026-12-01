#!/usr/bin/env node
import pc from 'picocolors'
import { main } from './features/commands/registry.ts'

process.exitCode = await main(process.argv.slice(2), {
  cwd: process.cwd(),
  env: process.env,
  say: (line) => console.log(line),
  colour: pc.isColorSupported,
})
