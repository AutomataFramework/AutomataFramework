<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import type { Item } from '../formats/formats.ts'
  import * as ui from '../theme/classes.ts'

  let {
    item,
    value,
    onchange,
  }: { item: Extract<Item, { type: 'slider' }>; value: number; onchange(value: number): void } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  const input = $derived(`slider-${item.id}`)
  // The buttons never fade out of sight: how much they show goes down to 30.
  const lowest = $derived(item.setting === 'touchOpacity' ? 30 : 0)
</script>

<label class="item slider {ui.slider}" for={input} use:shape={{ corner: host.look.corners.button }}>
  <span class="lbl {ui.label}">{$t(item.label)}</span>
  <span class="out {ui.out}">{value}</span>
  <input
    id={input}
    type="range"
    class={ui.range}
    min={lowest}
    max="100"
    step="5"
    {value}
    aria-label={$t(item.label)}
    style:--p="{((value - lowest) / (100 - lowest)) * 100}%"
    onpointerdown={(e) => {
      // A tap on the track sets the value there (the 28 px thumb's middle runs from 14 px in to 14 px from the end), in every browser (Safari's own slider only moves by its thumb).
      if (e.pointerType !== 'touch') return
      const r = e.currentTarget.getBoundingClientRect()
      const share = Math.min(1, Math.max(0, (e.clientX - r.left - 14) / (r.width - 28)))
      onchange(Math.round((lowest + share * (100 - lowest)) / 5) * 5)
    }}
    oninput={(e) => onchange(Number(e.currentTarget.value))}
  />
</label>
