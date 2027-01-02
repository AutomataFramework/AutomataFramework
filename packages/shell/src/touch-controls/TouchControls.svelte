<script lang="ts">
  import { aside, type ClearPlace } from '../touch-layout/aside.ts'
  import { getContext, onMount, tick, type Snippet } from 'svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import { placedButtonsFor } from '../host/placed-buttons.ts'
  import type { Host } from '../host/host.ts'
  import { fadeTo } from '../theme/moves.ts'
  import { fadeAfterMs, strengthOf } from './fade.ts'
  import { type Spot, controlMeant } from '../touch-layout/nearest.ts'
  import { returnStick, stickHome, stickPlace, stickTakes } from './floating.ts'
  import { padStyle, sizeLevel } from '../touch-layout/places.ts'
  import { stickPush } from '../touch-layout/push.ts'

  /** `editing` is the move-and-resize panel: a drag moves a control instead of pressing it. */
  let {
    editing = false,
    children,
    clearPlace,
  }: { editing?: boolean; clearPlace: ClearPlace; children: Snippet<[typeof attributes, Snippet<[number]>]> } = $props()
  const host = getContext<Host>('host')
  const { t, touchControls, touchDrawn, touchPick, settings } = host
  const sizeWords = ['sizeSmall', 'sizeNormal', 'sizeBig', 'sizeBiggest']

  let box: HTMLElement | undefined = $state()
  let pushes: Record<string, [number, number]> = $state({})
  const holding = new SvelteMap<string, 'button' | 'stick'>()
  let stopReturn: (() => void) | undefined
  function letGo(): void {
    stopReturn?.()
    for (const [action, kind] of holding) host.touchInput(action, kind === 'stick' ? [0, 0] : false)
    holding.clear()
    followed.clear()
    floatAt = null
    pushes = {}
  }
  onMount(() => letGo)
  const followed = new Map<number, { action: string; kind: 'button' | 'stick' }>()
  let floatOrigin: [number, number]
  let floatAt: [number, number] | null = $state(null)
  const placement = $derived(
    editing
      ? null
      : {
          clearPlace,
          store: host.signBox,
          controls: $touchDrawn,
          floating: !!floatAt,
          placedButtons: placedButtonsFor(host.actionRow),
        },
  )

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
  const main = $derived($touchDrawn.findIndex((one) => one.kind === 'button'))
  $effect(() => {
    if (box) fadeTo(box, strength)
  })

  function stickAt(
    event: PointerEvent,
    action: string,
    middle = middleOf((event.currentTarget as HTMLElement).getBoundingClientRect()),
  ): void {
    const axis = $touchDrawn.find((control) => control.action === action)?.axis
    const push = stickPush(event.clientX - middle.x, event.clientY - middle.y, middle.radius, axis)
    pushes[action] = push
    host.touchInput(action, push)
  }
  function dragTo(event: PointerEvent, index: number): void {
    const r = box?.getBoundingClientRect()
    if (r && r.width > 0 && r.height > 0) host.moveTouch(index, event.clientX - r.left, event.clientY - r.top)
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
    else if (kind === 'stick' && holding.has(action)) stickAt(event, action)
  }
  function up(action: string, kind: 'button' | 'stick'): void {
    if (editing) return
    holding.delete(action)
    if (kind === 'stick') {
      pushes[action] = [0, 0]
      host.touchInput(action, [0, 0])
    } else host.touchInput(action, false)
  }

  const pressable = 'button, a, input, select, textarea, [role="button"], [role="slider"], [role="switch"]'
  const pads = (): HTMLElement[] => [...(box?.querySelectorAll<HTMLElement>('button.pad') ?? [])]
  const middleOf = (r: DOMRect, from = { left: 0, top: 0 }): Spot => ({
    x: r.left + r.width / 2 - from.left,
    y: r.top + r.height / 2 - from.top,
    radius: r.width / 2,
  })
  // Chromium can send a touch just outside the stick to its button. Check where the finger actually landed.
  function landed(event: PointerEvent): void {
    if (host.game.wheel.player.get() !== undefined) return
    const pressed = event.target instanceof Element ? event.target.closest(pressable) : null
    if (editing || !box || event.pointerType !== 'touch' || (pressed && !pressed.matches('button.pad'))) return
    const r = box.getBoundingClientRect()
    const point: [number, number] = [event.clientX - r.left, event.clientY - r.top]
    if (point[0] < 0 || point[1] < 0 || point[0] > r.width || point[1] > r.height) return
    const buttons = pads()
    const all = buttons.map((pad) => middleOf(pad.getBoundingClientRect(), r))
    const controls = buttons.map((button) => $touchDrawn[Number(button.dataset['index'])]!)
    const at = controls.findIndex((control) => control.kind === 'stick')
    const stick = controls[at]
    if (stick && host.touchStick === 'floating')
      all[at] = stickHome(stick, r, $settings.touch.length ? undefined : buttons[at])
    const home = host.touchStick === 'floating' ? all[at] : undefined
    const floats = home && stickTakes(point, r, home, all)
    if (floatAt && pressed === buttons[at]) return event.stopPropagation()
    if (!floats && pressed) return
    const control = controls[floats ? at : (controlMeant(point, all) ?? -1)]
    if (!control || (home && !floats && control.kind === 'stick')) return
    if (control.kind === 'stick' && holding.has(control.action)) {
      event.stopPropagation()
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (event.isTrusted) box.setPointerCapture(event.pointerId)
    if (floats) {
      stopReturn?.()
      buttons[at]?.getAnimations().forEach((animation) => animation.cancel())
      floatOrigin = point
      floatAt = stickPlace(point, home.radius, r)
    }
    followed.set(event.pointerId, control)
    holding.set(control.action, control.kind)
    if (control.kind === 'button') host.touchInput(control.action, true)
    else pushed(event)
  }
  /** An edge press moves the disc inward, but the thumb still starts at rest. */
  function pushed(event: PointerEvent): void {
    const control = followed.get(event.pointerId)
    const pad = pads().find((one) => one.classList.contains('stick'))
    const r = box?.getBoundingClientRect()
    if (control?.kind !== 'stick' || !pad || !r) return
    const middle = middleOf(pad.getBoundingClientRect())
    if (floatAt) {
      middle.x = r.left + floatOrigin[0]
      middle.y = r.top + floatOrigin[1]
    }
    stickAt(event, control.action, middle)
  }
  /** A finger lifted or cancelled lets go of what it held; the page left behind (not a part of it) lets go of all. */
  function lifted(event: Event): void {
    if (!(event instanceof PointerEvent) && event.target !== window) return
    for (const [finger, control] of followed) {
      if (event instanceof PointerEvent && event.pointerId !== finger) continue
      followed.delete(finger)
      up(control.action, control.kind)
      if (control.kind === 'stick' && floatAt) void slideHome()
    }
  }
  /** The floating stick goes home, sliding, or there at once with Less motion. */
  async function slideHome(): Promise<void> {
    const stick = pads().find((pad) => pad.classList.contains('stick'))
    const from = floatAt
    floatAt = null
    await tick()
    if (stick?.isConnected && from && !floatAt) stopReturn = returnStick(stick, from)
  }
  onMount(() => {
    const heard = {
      pointerdown: landed,
      pointermove: pushed,
      pointerup: lifted,
      pointercancel: lifted,
      blur: lifted,
      resize: letGo,
    }
    for (const [name, then] of Object.entries(heard)) window.addEventListener(name, then as EventListener, true)
    return () => {
      for (const [name, then] of Object.entries(heard)) window.removeEventListener(name, then as EventListener, true)
    }
  })
  function attributes(index: number, grid = false) {
    const control = $touchDrawn[index]!
    const { action, kind } = control
    const floating = kind === 'stick' ? floatAt : null
    return {
      class: ['pad', kind, index === main && 'main', editing && index === $touchPick && 'picked'],
      tabindex: editing ? 0 : -1,
      'aria-label': $t(control.label),
      'data-index': index,
      'data-floating': floating ? '' : undefined,
      'data-held': holding.has(action) ? '' : undefined,
      style: grid ? '' : padStyle(control, !editing && !$settings.touch.length, floating),
      onpointerdown: (event: PointerEvent) => down(event, index, action, kind),
      onpointermove: (event: PointerEvent) => move(event, index, action, kind),
      onpointerup: () => up(action, kind),
      onpointercancel: () => up(action, kind),
      onclick: () => editing && touchPick.set(index),
    }
  }
</script>

<div
  class="touch"
  class:editing
  data-standard={!editing && !$settings.touch.length ? '' : undefined}
  bind:this={box}
  use:aside={placement}
  data-film="out"
>
  {#if editing}<div class="grid" aria-hidden="true"></div>{/if}
  {#snippet pad(index: number)}
    {@const control = $touchDrawn[index]!}
    {@const push = pushes[control.action] ?? [0, 0]}
    {#if control.kind === 'stick'}
      <b data-part="knob" style:transform="translate({push[0] * 70}%, {push[1] * 70}%)"></b>
      {#if control.axis}
        {@const heads = 'M17 40 9 50 17 60 M83 40 91 50 83 60'}
        <svg
          aria-hidden="true"
          class="absolute inset-0 size-full pointer-events-none"
          viewBox="0 0 100 100"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <g transform={control.axis === 'vertical' ? 'rotate(90 50 50)' : undefined}>
            <path d={heads} stroke="black" stroke-width="7" />
            <path d={heads} stroke="white" stroke-width="3.4" />
          </g>
        </svg>
      {/if}
    {/if}
    {#if editing && index === $touchPick}
      {@const kept = $touchControls[index]?.place ?? control.place}
      <span class="size">{$t(control.label)} · {$t(sizeWords[sizeLevel(kept)] ?? 'sizeNormal')}</span>
    {/if}
  {/snippet}
  {@render children(attributes, pad)}
</div>
