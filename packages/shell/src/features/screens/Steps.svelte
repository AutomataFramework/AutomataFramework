<script lang="ts">
  import { getContext } from 'svelte'
  import { shape } from '../theme/shape.ts'
  import type { Host } from '../host/host.ts'
  import * as ui from '../theme/classes.ts'

  /** A row of steps: − and + either side of the level's word and its pips. `less` and `more` name the two buttons. */
  type Props = { label: string; levels: readonly string[]; value: number; onchange(value: number): void }
  let {
    label,
    levels,
    value,
    onchange,
    less = 'less',
    more = 'more',
  }: Props & { less?: string; more?: string } = $props()
  const host = getContext<Host>('host')
  const { t } = host
  const last = $derived(levels.length - 1)
</script>

<div
  class="item steps {ui.setting}"
  role="group"
  aria-label={$t(label)}
  use:shape={{ corner: host.look.corners.button }}
>
  <span class="lbl {ui.label}">{$t(label)}</span>
  <div class="stepper {ui.stepper}">
    <button
      class="step {ui.step}"
      disabled={value <= 0}
      aria-label="{$t(label)}: {$t(less)}"
      use:shape={{ corner: host.look.corners.small }}
      onclick={() => onchange(value - 1)}>−</button
    >
    <span class="stepval {ui.level}" aria-live="polite">
      <span>{$t(levels[value] ?? '')}</span>
      <span class="pips {ui.pips}" aria-hidden="true">
        {#each { length: last } as _, i (i)}<i class={[ui.pip(i < value), { on: i < value }]}></i>{/each}
      </span>
    </span>
    <button
      class="step {ui.step}"
      disabled={value >= last}
      aria-label="{$t(label)}: {$t(more)}"
      use:shape={{ corner: host.look.corners.small }}
      onclick={() => onchange(value + 1)}>+</button
    >
  </div>
</div>
