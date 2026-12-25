import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { bundle } from '../../../../../tests/lib/bundle.ts'

test('the shell cue keeps both pitches, timing, gain envelope and left pan', async ({ page }) => {
  const body = await bundle(fileURLToPath(new URL('../../../src/access/tones.ts', import.meta.url)))
  const matches = await page.evaluate(async (code) => {
    const { createTones } = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    const actual = new OfflineAudioContext(2, 9600, 48000)
    Object.defineProperty(window, 'AudioContext', {
      value: function () {
        return actual
      },
    })
    createTones(() => 0.5).play('cue', 'left')
    const reference = new OfflineAudioContext(2, 9600, 48000)
    const pan = reference.createStereoPanner()
    pan.pan.value = -0.8
    pan.connect(reference.destination)
    for (const [index, pitch] of [523, 784].entries()) {
      const start = index * 0.09
      const gain = reference.createGain()
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.125, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09)
      const note = reference.createOscillator()
      note.frequency.value = pitch
      note.connect(gain).connect(pan)
      note.start(start)
      note.stop(start + 0.09)
    }
    const [before, after] = await Promise.all([reference.startRendering(), actual.startRendering()])
    return [0, 1].every((channel) => {
      const samples = after.getChannelData(channel)
      return samples.some(Boolean) && before.getChannelData(channel).every((value, index) => value === samples[index])
    })
  }, body)
  expect(matches).toBe(true)
})
