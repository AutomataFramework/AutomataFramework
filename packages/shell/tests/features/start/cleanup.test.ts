import { expect, spyOn, test } from 'bun:test'
import * as svelte from 'svelte'
import { stopLoading } from '../../../src/start-hosts/cleanup.ts'

test('startup finishes loading and unmounts the screen before removing its holder', () => {
  const calls: string[] = []
  const loadingScreen = {}
  const unmount = spyOn(svelte, 'unmount').mockImplementation(async (screen) => {
    expect(screen).toBe(loadingScreen)
    calls.push('unmount')
  })
  try {
    stopLoading({
      loading: { finish: () => calls.push('finish') },
      loadingScreen,
      holder: { remove: () => calls.push('remove') },
    })
    expect(calls).toEqual(['finish', 'unmount', 'remove'])
  } finally {
    unmount.mockRestore()
  }
})
