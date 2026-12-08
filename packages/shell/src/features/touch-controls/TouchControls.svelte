<script lang="ts">
  import { getContext, onMount } from 'svelte'
  import type { Host } from '../host/host.ts'
  import { fadeTo } from '../theme/moves.ts'
  import { fadeAfterMs, strengthOf } from './fade.ts'
  import { buttonPx, moved, sizeLevel, stickPush, stickPx } from './layout.ts'

  /** `editing` is the move-and-resize panel: a drag moves a control instead of pressing it. */
  let { editing = false }: { editing?: boolean } = $props()
  const host = getContext<Host>('host')
  const { t, touchControls, touchPick, settings } = host
  const sizeWords = ['sizeSmall', 'sizeNormal', 'sizeBig', 'sizeBiggest']

  let box: HTMLElement | undefined = $state()
  let pushes: Record<string, [number, number]> = $state({})
  // What a finger holds now. When the controls go away (a menu opens, the game ends, a key hides them) the finger is
  // lifted where no control hears it, so each one is let go here instead: a held stick never keeps walking.
  const holding = new Map<string, 'button' | 'stick'>()
  onMount(() => () => {
    for (const [action, kind] of holding) host.touchInput(action, kind === 'stick' ? [0, 0] : false)
    holding.clear()
  })

  // The editor works on a draft: opened, it copies what is kept; left without Save, it keeps nothing.
  onMount(() => {
    if (!editing) return
    host.touchEdit.begin()
    return () => host.touchEdit.cancel()
  })
  // In play the buttons fade two seconds after the last touch, and a touch brings them back.
  let faded = $state(false)
  onMount(() => {
    let timer = setTimeout(() => (faded = true), fadeAfterMs)
    const touched = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch') return
      faded = false
      clearTimeout(timer)
      timer = setTimeout(() => (faded = true), fadeAfterMs)
    }
    window.addEventListener('pointerdown', touched, { capture: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointerdown', touched, { capture: true })
    }
  })
  const strength = $derived(strengthOf($settings.touchOpacity / 100, faded ? fadeAfterMs : 0, editing))
  $effect(() => {
    if (box) fadeTo(box, strength)
  })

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
    holding.set(action, kind)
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
    holding.delete(action)
    if (kind === 'stick') {
      pushes[action] = [0, 0]
      host.touchInput(action, [0, 0])
    } else host.touchInput(action, false)
  }
</script>

<div class="touch" class:editing bind:this={box}>
  {#if editing}<div class="grid" aria-hidden="true"></div>{/if}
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
