<script lang="ts">
  import { aside } from '../touch-aside/aside.ts'
  import { waapi } from 'animejs/waapi'
  import { getContext, onMount, tick } from 'svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import type { Host } from '../host/host.ts'
  import { easeOf, fadeTo } from '../theme/moves.ts'
  import { fadeAfterMs, strengthOf } from './fade.ts'
  import { nearbyControl, stickPlace, stickTakes } from '../floating-stick/floating.ts'
  import { pxOf, sizeLevel } from '../touch-places/places.ts'
  import type { Spot } from '../touch-places/nearest.ts'
  import { stickPush } from '../touch-places/push.ts'
  import { wordOrLetter } from './word.ts'

  /** `editing` is the move-and-resize panel: a drag moves a control instead of pressing it. */
  let { editing = false }: { editing?: boolean } = $props()
  const host = getContext<Host>('host')
  const { t, touchControls, touchDrawn, touchPick, settings } = host
  const sizeWords = ['sizeSmall', 'sizeNormal', 'sizeBig', 'sizeBiggest']

  let box: HTMLElement | undefined = $state()
  let pushes: Record<string, [number, number]> = $state({})
  // What a finger holds now. When the controls go away (a menu opens, the game ends, a key hides them) the finger is
  // lifted where no control hears it, so each one is let go here instead: a held stick never keeps walking. A turned
  // phone moves every control from under its finger: each is let go once, and that finger is heard no more.
  const holding = new SvelteMap<string, 'button' | 'stick'>()
  function letGo(): void {
    for (const [action, kind] of holding) host.touchInput(action, kind === 'stick' ? [0, 0] : false)
    holding.clear()
    followed.clear()
    pushes = {}
  }
  onMount(() => letGo)
  // Fingers that missed every control but meant one, or brought the floating stick, by their pointer; and where the
  // floating stick sits now, in the box's pixels.
  const followed = new Map<number, { action: string; kind: 'button' | 'stick' }>()
  let floatAt: [number, number] | null = $state(null)
  const placement = $derived(editing ? null : { store: host.signBox, controls: $touchDrawn, floating: !!floatAt })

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
  // The first button is the main one: drawn lighter, as the arc mockup draws it.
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
    if (editing || !box || event.pointerType !== 'touch' || (pressed && !pressed.matches('button.pad.stick'))) return
    const r = box.getBoundingClientRect()
    const point: [number, number] = [event.clientX - r.left, event.clientY - r.top]
    if (point[0] < 0 || point[1] < 0 || point[0] > r.width || point[1] > r.height) return
    const all = pads().map((pad) => middleOf(pad.getBoundingClientRect(), r))
    const controls = host.touchControls.get()
    const at = controls.findIndex((control) => control.kind === 'stick')
    const home = host.touchStick === 'floating' ? all[at] : undefined
    const floats = home && stickTakes(point, r, home, all)
    const control = controls[floats ? at : (nearbyControl(point, r, all, home) ?? -1)]
    if (!control || (pressed && !floats && control.kind === 'stick')) return
    event.preventDefault()
    if (pressed) {
      event.stopPropagation()
      if (pressed.hasPointerCapture(event.pointerId)) box.setPointerCapture(event.pointerId)
    }
    if (floats && home) floatAt = stickPlace(point, r, home.radius)
    followed.set(event.pointerId, control)
    holding.set(control.action, control.kind)
    if (control.kind === 'button') host.touchInput(control.action, true)
    else pushed(event)
  }
  /** A followed finger on the stick pushes it from its middle: where it floats, else where it is drawn. */
  function pushed(event: PointerEvent): void {
    const control = followed.get(event.pointerId)
    const pad = pads().find((one) => one.classList.contains('stick'))
    const r = box?.getBoundingClientRect()
    if (control?.kind !== 'stick' || !pad || !r) return
    const middle = middleOf(pad.getBoundingClientRect())
    if (floatAt) {
      middle.x = r.left + floatAt[0]
      middle.y = r.top + floatAt[1]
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
  /** The floating stick goes home, sliding on anime.js, or there at once with Less motion. */
  async function slideHome(): Promise<void> {
    const stick = pads().find((pad) => pad.classList.contains('stick'))
    const from = { left: stick?.style.left ?? '', top: stick?.style.top ?? '' }
    floatAt = null
    await tick()
    if (!stick || !(Number.parseFloat(getComputedStyle(stick).getPropertyValue('--mo')) >= 1)) return
    const to = getComputedStyle(stick)
    const frames = { left: [from.left, to.left], top: [from.top, to.top] }
    waapi.animate(stick, { ...frames, duration: 220, ease: easeOf('ease'), onComplete: (slide) => void slide.revert() })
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
</script>

<div class="touch" class:editing bind:this={box} use:aside={placement}>
  {#if editing}<div class="grid" aria-hidden="true"></div>{/if}
  <!-- Each control's middle is measured from a bottom corner of the safe box, held whole inside it. -->
  {#each $touchDrawn as control, index (control.action)}
    {@const px = pxOf(control)}
    {@const at = control.place}
    {@const push = pushes[control.action] ?? [0, 0]}
    <button
      class="pad {control.kind}"
      class:main={index === main}
      class:picked={editing && index === $touchPick}
      tabindex={editing ? 0 : -1}
      aria-label={$t(control.label)}
      style:width="{px}px"
      style:height="{px}px"
      data-held={holding.has(control.action) ? '' : undefined}
      style:left={floatAt && control.kind === 'stick'
        ? `${floatAt[0]}px`
        : `clamp(${px / 2}px, ${at.from === 'left' ? `${at.across}px` : `100% - ${at.across}px`}, 100% - ${px / 2}px)`}
      style:top={floatAt && control.kind === 'stick'
        ? `${floatAt[1]}px`
        : `clamp(${px / 2}px, 100% - ${at.up}px, 100% - ${px / 2}px)`}
      onpointerdown={(e) => down(e, index, control.action, control.kind)}
      onpointermove={(e) => move(e, index, control.action, control.kind)}
      onpointerup={() => up(control.action, control.kind)}
      onpointercancel={() => up(control.action, control.kind)}
      onclick={() => editing && touchPick.set(index)}
    >
      {#if control.kind === 'stick'}
        <b style:transform="translate({push[0] * px * 0.3}px, {push[1] * px * 0.3}px)"></b>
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
      {:else}
        <span
          aria-hidden="true"
          use:wordOrLetter={{
            word: $t(control.label),
            ring: px,
            looks: [$settings.textSize, $settings.readableFont],
            report: (face) => host.touchFaces.setKey(control.action, face),
          }}
        ></span>
      {/if}
      {#if editing && index === $touchPick}
        {@const kept = $touchControls[index]?.place ?? control.place}
        <span class="size">{$t(control.label)} · {$t(sizeWords[sizeLevel(kept)] ?? 'sizeNormal')}</span>
      {/if}
    </button>
  {/each}
</div>
