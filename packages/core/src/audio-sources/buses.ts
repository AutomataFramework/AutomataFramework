import { type AudioBusEffect, type AudioBusLayout, checkBusRoutes, originalBuses } from '../audio-content/layout.ts'
import { clamp } from '../numbers/numbers.ts'

export function createBuses(
  context: BaseAudioContext,
  layout?: AudioBusLayout,
  chain?: (input: AudioNode, effects: readonly AudioBusEffect[], output: (id: string) => AudioNode) => AudioNode,
) {
  const rows: AudioBusLayout['buses'] = layout && !checkBusRoutes(layout).length ? layout.buses : originalBuses
  const nodes = new Map(rows.map(({ id }) => [id, context.createGain()]))
  const levels = new Map<string, number>()
  const bySetting = new Map<string, GainNode | undefined>()
  for (const { id, setting } of rows) {
    if (setting) bySetting.set(setting, bySetting.has(setting) ? undefined : nodes.get(id))
  }
  const output = (id: string) => nodes.get(id) ?? bySetting.get(id) ?? nodes.get('master')!
  // Keep mute after a master reverb's tail. Layouts without master effects need no extra gain.
  const master = rows.find((row) => row.id === 'master')?.effects?.length ? context.createGain() : output('master')
  if (master !== output('master')) master.connect(context.destination)
  let muted = false

  // AudioParam.value can still reflect the preceding block after a slider change.
  const gain = (id: string) => (id === 'master' && muted ? 0 : (levels.get(id) ?? 0))
  function setGain(id: string, value: number) {
    const row = rows.find((item) => item.id === id)
    if (!row) return
    levels.set(id, (row.gain ?? 1) * clamp(value))
    const control = id === 'master' ? master : output(id)
    control.gain.value = gain(id)
  }
  for (const { id, to, effects } of rows) {
    const end = effects?.length && chain ? chain(output(id), effects, output) : output(id)
    const destination = master === output('master') ? context.destination : master
    end.connect(id === 'master' ? destination : output(to ?? 'master'))
    setGain(id, 1)
  }
  return {
    dispose() {
      for (const node of nodes.values()) node.disconnect()
      if (master !== output('master')) master.disconnect()
    },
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
      master.gain.value = gain('master')
    },
  }
}
