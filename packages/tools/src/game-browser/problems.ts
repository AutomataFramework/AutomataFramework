import type { Problem } from '@automataframework/core'
import type { Page } from 'playwright-core'

export type RunnerProblem = {
  level: 'error' | 'warning'
  source: 'console' | 'page' | 'request' | 'game'
  message: string
  url?: string
  count: number
}

export const problem = (message: string, fix = ''): Problem => ({ file: '', line: 0, message, fix })

export function collectProblems(page: Page) {
  const found = new Map<string, RunnerProblem>()
  function add(
    source: RunnerProblem['source'],
    message: string,
    url?: string,
    level: RunnerProblem['level'] = 'error',
  ) {
    const key = JSON.stringify([level, source, message, url])
    const previous = found.get(key)
    if (previous) previous.count++
    else found.set(key, { level, source, message, ...(url && { url }), count: 1 })
  }
  page.on('console', (entry) => {
    const level = entry.type()
    if (level === 'error' || level === 'warning') add('console', entry.text(), entry.location().url, level)
  })
  page.on('pageerror', (error) => add('page', error.message))
  page.on('requestfailed', (request) => {
    add('request', `${request.failure()?.errorText ?? 'Request failed'}: ${request.url()}`, request.url())
  })
  page.on('response', (response) => {
    if (response.status() >= 400) add('request', `HTTP ${response.status()}: ${response.url()}`, response.url())
  })
  const ranked = () => [...found.values()].toSorted((left, right) => right.count - left.count)
  const seen = new Set<string>()
  return {
    problems: () => ranked().slice(0, 20),
    errors: () =>
      ranked()
        .filter(({ level }) => level === 'error')
        .slice(0, 20)
        .map(({ message }) => problem(message)),
    async readCard() {
      const cards = await page
        .locator('[data-automata="box"][role="alert"], .room .card[role="alert"]')
        .allTextContents()
      for (const text of cards) {
        if (!seen.has(text)) add('game', text)
        seen.add(text)
      }
    },
  }
}
