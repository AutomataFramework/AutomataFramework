import type { createSaves } from '@automataframework/core'
import type { SaveRow } from '../../host/host.ts'
import { exportName, importSlot } from './saves-screen.ts'

/**
 * A save the player brings in from the device, and a copy of the newest save written to it as a plain JSON file.
 * Each says how it went in one sentence, through `notice`.
 */
export function createSaveFiles(options: {
  box: HTMLElement
  gameId: string
  saves: ReturnType<typeof createSaves>
  rows(): SaveRow[]
  changed(): void
  notice(word: 'saveBroughtIn' | 'saveNotRead' | 'nothingSaved' | 'copySaved'): void
}) {
  const { saves } = options
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = 'application/json,.json'
  picker.hidden = true
  options.box.append(picker)
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    const slot = importSlot(options.rows())
    if (slot === undefined) return options.notice('saveNotRead')
    const done = saves.importInto(slot, await file.text())
    options.changed()
    options.notice(done.ok ? 'saveBroughtIn' : 'saveNotRead')
  })
  return {
    bringIn: (): void => picker.click(),
    copyNewest(): void {
      const newest = saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]
      if (!newest) return options.notice('nothingSaved')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([saves.exportSlot(newest.slot)], { type: 'application/json' }))
      link.download = exportName(options.gameId, newest.slot, newest.savedAt)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
      options.notice('copySaved')
    },
  }
}
