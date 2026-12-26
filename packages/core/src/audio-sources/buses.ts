import { type AudioBusLayout, checkBusRoutes, originalBuses } from '../audio-content/layout.ts'
import { clamp } from '../numbers/numbers.ts'

export function createBuses(context: BaseAudioContext, layout?: AudioBusLayout) {
  const rows: AudioBusLayout['buses'] = layout && !checkBusRoutes(layout).length ? layout.buses : originalBuses
  const nodes = new Map(rows.map(({ id }) => [id, context.createGain()]))
  const levels = new Map<string, number>()
  const bySetting = new Map<string, GainNode | undefined>()
  for (const { id, setting } of rows) {
    if (setting) bySetting.set(setting, bySetting.has(setting) ? undefined : nodes.get(id))
  }
  const output = (id: string) => nodes.get(id) ?? bySetting.get(id) ?? nodes.get('master')!
  let muted = false

  // AudioParam.value can still reflect the preceding block after a slider change.
  const gain = (id: string) => (id === 'master' && muted ? 0 : (levels.get(id) ?? 0))
  function setGain(id: string, value: number) {
    const row = rows.find((item) => item.id === id)
    if (!row) return
    levels.set(id, (row.gain ?? 1) * clamp(value))
    output(id).gain.value = gain(id)
  }
  for (const { id, to } of rows) {
    output(id).connect(id === 'master' ? context.destination : output(to ?? 'master'))
    setGain(id, 1)
  }
  return {
    output,
    setGain,
    gain,
    settings(values: Readonly<Record<string, number | boolean>>) {
      for (const { id, setting } of rows) {
        const value = setting && values[setting]
        if (typeof value === 'number') setGain(id, value)
      }
    },
    mute(on: boolean) {
      muted = on
      output('master').gain.value = gain('master')
    },
  }
}
