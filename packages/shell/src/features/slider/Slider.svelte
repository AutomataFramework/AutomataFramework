<script lang="ts">
  import { clamp } from '@automataframework/core'
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import { type Item, sliderRanges } from '../formats/formats.ts'
  import * as ui from '../theme/classes.ts'

  let {
    item,
    value,
    onchange,
  }: { item: Extract<Item, { type: 'slider' }>; value: number; onchange(value: number): void } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  const input = $derived(`slider-${item.id}`)
  // Each slider's lowest value and step from the table (0 to 100 in fives when it has no line there).
  const range = $derived(sliderRanges[item.setting] ?? { lowest: 0, step: 5 })
  const highest = $derived(range.highest ?? 100)
  const lowest = $derived(range.lowest)
</script>

<label class="item slider {ui.slider}" for={input} use:shape={{ corner: host.look.corners.button }}>
  <span class="lbl {ui.label}">{$t(item.label)}</span>
  <span class="out {ui.out}">{value}{range.percent ? '%' : ''}</span>
  <input
    id={input}
    type="range"
    class={ui.range}
    min={lowest}
    max={highest}
    step={range.step}
    {value}
    aria-label={$t(item.label)}
    style:--p="{((value - lowest) / (highest - lowest)) * 100}%"
    onpointerdown={(e) => {
      // A tap on the track sets the value there (the 28 px thumb's middle runs from 14 px in to 14 px from the end), in every browser (Safari's own slider only moves by its thumb).
      if (e.pointerType !== 'touch') return
      const r = e.currentTarget.getBoundingClientRect()
      const share = clamp((e.clientX - r.left - 14) / (r.width - 28))
      onchange(lowest + Math.round((share * (highest - lowest)) / range.step) * range.step)
    }}
    oninput={(e) => onchange(Number(e.currentTarget.value))}
  />
</label>
