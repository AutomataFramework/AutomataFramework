import type { Problem } from '@automataframework/core'
import type { Page } from 'playwright-core'

type Level = 'error' | 'warning'
export type RunnerProblem = {
  level: Level
  source: 'console' | 'page' | 'request' | 'game'
  message: string
  url?: string
  count: number
}

export const problem = (message: string, fix = ''): Problem => ({ file: '', line: 0, message, fix })

export function collectProblems(page: Page) {
  const found = new Map<string, RunnerProblem>()
  function add(source: RunnerProblem['source'], message: string, url?: string, level: Level = 'error') {
    const key = JSON.stringify([level, source, message, url])
    const previous = found.get(key)
    if (previous && source === 'game') return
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
  const ranked = (items: RunnerProblem[]) => items.toSorted((left, right) => right.count - left.count).slice(0, 20)
  const cards = page.locator('[data-automata="box"][role="alert"], .room .card[role="alert"]')
  return {
    gameError: (message: string) => add('game', message),
    problems: () => ranked([...found.values()]),
    errors: () =>
      ranked([...found.values()].filter(({ level }) => level === 'error')).map(({ message }) => problem(message)),
    async readCard() {
      for (const text of await cards.allTextContents()) add('game', text)
    },
  }
}
