<script lang="ts">
  import { getContext } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { buttonPx, moved, sizeLevel, stickPush, stickPx } from './layout.ts'

  /** `editing` is the move-and-resize panel: a drag moves a control instead of pressing it. */
  let { editing = false }: { editing?: boolean } = $props()
  const host = getContext<Host>('host')
  const { t, touchControls, touchPick } = host
  const sizeWords = ['sizeSmall', 'sizeNormal', 'sizeBig', 'sizeBiggest']

  let box: HTMLElement | undefined = $state()
  let pushes: Record<string, [number, number]> = $state({})

  function stickAt(event: PointerEvent, action: string): void {
    const part = event.currentTarget as HTMLElement
    const r = part.getBoundingClientRect()
    const push = stickPush(event.clientX - (r.left + r.width / 2), event.clientY - (r.top + r.height / 2), r.width / 2)
    pushes[action] = push
    host.touchInput(action, push)
  }
  function dragTo(event: PointerEvent, index: number): void {
    const r = box?.getBoundingClientRect()
    const place = $touchControls[index]?.place
    if (!r || !place || r.width === 0 || r.height === 0) return
    const next = moved(place, (event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height)
    host.moveTouch(index, next.x, next.y)
  }

  function down(event: PointerEvent, index: number, action: string, kind: 'button' | 'stick'): void {
    event.preventDefault()
    const part = event.currentTarget as HTMLElement
    part.setPointerCapture?.(event.pointerId)
    if (editing) {
      touchPick.set(index)
      return
    }
    if (kind === 'stick') stickAt(event, action)
    else host.touchInput(action, true)
  }
  function move(event: PointerEvent, index: number, action: string, kind: 'button' | 'stick'): void {
    const part = event.currentTarget as HTMLElement
    if (!part.hasPointerCapture?.(event.pointerId)) return
    if (editing) dragTo(event, index)
    else if (kind === 'stick') stickAt(event, action)
  }
  function up(action: string, kind: 'button' | 'stick'): void {
    if (editing) return
    if (kind === 'stick') {
      pushes[action] = [0, 0]
      host.touchInput(action, [0, 0])
    } else host.touchInput(action, false)
  }
</script>

<div class="touch" class:editing bind:this={box}>
  {#each $touchControls as control, index (control.action)}
    {@const px = (control.kind === 'stick' ? stickPx : buttonPx) * control.place.size}
    {@const push = pushes[control.action] ?? [0, 0]}
    <button
      class="pad {control.kind}"
      class:picked={editing && index === $touchPick}
      tabindex={editing ? 0 : -1}
      aria-label={$t(control.label)}
      style:width="{px}px"
      style:height="{px}px"
      style:left="clamp({px / 2}px, {control.place.x * 100}%, 100% - {px / 2}px)"
      style:top="clamp({px / 2}px, {control.place.y * 100}%, 100% - {px / 2}px)"
      onpointerdown={(e) => down(e, index, control.action, control.kind)}
      onpointermove={(e) => move(e, index, control.action, control.kind)}
      onpointerup={() => up(control.action, control.kind)}
      onpointercancel={() => up(control.action, control.kind)}
      onclick={() => editing && touchPick.set(index)}
    >
      {#if control.kind === 'stick'}
        <b style:transform="translate({push[0] * px * 0.3}px, {push[1] * px * 0.3}px)"></b>
      {:else}
        <span>{$t(control.label).slice(0, 1)}</span>
      {/if}
      {#if editing && index === $touchPick}
        <span class="size">{$t(control.label)} · {$t(sizeWords[sizeLevel(control.place)] ?? 'sizeNormal')}</span>
      {/if}
    </button>
  {/each}
</div>
