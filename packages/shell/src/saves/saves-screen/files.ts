import type { createSaves, HostPort } from '@automataframework/core'
import type { SaveRow } from '../../host/host.ts'
import { exportName, importSlot } from './saves-screen.ts'

/**
 * A save the player brings in from the device, and a copy of the newest save written to it as a plain JSON file.
 * Each says how it went in one sentence, through `notice`.
 */
export function createSaveFiles(options: {
  deliver: HostPort['deliver']
  flush(): Promise<void>
  box: HTMLElement
  gameId: string
  saves: ReturnType<typeof createSaves>
  rows(): SaveRow[]
  changed(): void
  notice(word: 'saveBroughtIn' | 'saveNotRead' | 'nothingSaved' | 'copySaved' | 'cannotKeepSaves'): void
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
    if (!done.ok) return options.notice('saveNotRead')
    await options.flush().then(
      () => options.notice('saveBroughtIn'),
      () => options.notice('cannotKeepSaves'),
    )
  })
  return {
    bringIn: (): void => picker.click(),
    async copyNewest() {
      const newest = saves.list().toSorted((a, b) => b.savedAt - a.savedAt)[0]
      if (!newest) return options.notice('nothingSaved')
      const file = new Blob([saves.exportSlot(newest.slot)], { type: 'application/json' })
      const result = await options.deliver(file, exportName(options.gameId, newest.slot, newest.savedAt))
      options.notice(result.how === 'refused' ? 'cannotKeepSaves' : 'copySaved')
    },
  }
}
