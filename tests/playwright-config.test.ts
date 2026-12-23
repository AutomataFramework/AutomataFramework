import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'

test('a Chromium executable override reaches only Chromium projects', () => {
  const output = execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
    import config from './playwright.config.ts'
    console.log(JSON.stringify(config.projects.map(({ name, use }) => [
      name, use.browserName ?? use.defaultBrowserType,
      (use.launchOptions ?? config.use.launchOptions)?.executablePath,
    ])))
  `,
    ],
    { encoding: 'utf8', env: { ...process.env, AUTOMATA_CHROMIUM: 'custom-chromium' } },
  )
  expect(JSON.parse(output)).toEqual([
    ['small-phone', 'chromium', 'custom-chromium'],
    ['tablet', 'webkit', null],
    ['computer', 'chromium', 'custom-chromium'],
    ['phone-webkit', 'webkit', null],
  ])
})
