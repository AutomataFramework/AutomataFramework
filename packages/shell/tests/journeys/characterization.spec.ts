import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from '@playwright/test'

test('report the middle tick and frame time of five runs per game', async () => {
  const info = test.info()
  test.setTimeout(20 * 60_000)
  const path = info.outputPath('times.json')
  execFileSync(process.execPath, ['scripts/characterize.ts', '--times', path], { stdio: 'inherit' })
  const body = readFileSync(path, 'utf8')
  console.log(body)
  await info.attach('tick and frame times in milliseconds', { body, contentType: 'application/json' })
})
