<script lang="ts">
  import { clamp } from '@automataframework/core'
  import { waapi } from 'animejs/waapi'
  import { shape, type ShapeSize } from '../theme/shape.ts'
  import * as ui from '../theme/classes.ts'
  let {
    landscape,
    still,
    title,
    label,
    corner,
    dismiss,
  }: {
    landscape: boolean
    still: boolean
    title: string
    label: string
    corner: ShapeSize
    dismiss(): void
  } = $props()

  function rotate(node: SVGGElement) {
    if (still) return
    const frames = ['rotate(0deg)', 'rotate(-90deg)']
    const move = waapi.animate(node, {
      transform: landscape ? frames : frames.toReversed(),
      duration: 2400,
      loop: true,
      ease: (time: number) => (1 - Math.cos(Math.PI * clamp((time - 0.18) / 0.44, 0, 1))) / 2,
    })
    return { destroy: () => void move.revert() }
  }

  function open(node: HTMLDialogElement) {
    const previous = document.activeElement
    const box = node.parentElement!
    function fit() {
      const { left, top, width, height } = box.getBoundingClientRect()
      node.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`
    }
    const sizes = new ResizeObserver(fit)
    sizes.observe(box)
    fit()
    node.showModal()
    return {
      destroy() {
        sizes.disconnect()
        node.close()
        if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
      },
    }
  }
</script>

<div class="absolute inset-0">
  <dialog
    use:open
    role="alertdialog"
    aria-labelledby="turn-title"
    oncancel={(event) => event.preventDefault()}
    class="fixed m-0 max-w-none max-h-none border-0 p-0 bg-page text-words pointer-events-auto [font:inherit]"
  >
    <div
      class="absolute [inset:var(--safe-top)_var(--safe-right)_var(--safe-bottom)_var(--safe-left)] [container-type:size]"
    >
      <div
        class="flex flex-col justify-center items-center h-full gap-[clamp(8px,8cqh,1.6em)] px-11 [@container(max-height:300px)]:flex-row [@container(max-height:300px)]:gap-[20px] [@container(max-height:300px)]:px-[16px]"
      >
        <svg
          class="flex-none size-[clamp(64px,26cqmin,150px)] [@container(max-height:300px)]:size-[clamp(64px,46cqh,110px)]"
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <g use:rotate class:landscape>
            <rect
              x="33"
              y="14"
              width="34"
              height="72"
              rx="7"
              fill="var(--page)"
              stroke="currentColor"
              stroke-width="4"
            />
            <path d="M45 22h10" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" />
            <rect x="39" y="30" width="22" height="44" rx="2" fill="currentColor" opacity="0.16" />
          </g>
          {#if still}
            <path
              d="M94 54 Q96 13 54 6 L54 24 M45 15 L54 24 L63 15"
              transform={landscape ? undefined : 'rotate(90 50 50)'}
              fill="none"
              stroke="currentColor"
              stroke-width="4"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          {/if}
        </svg>
        <div
          class="flex flex-col items-center gap-[inherit] min-w-0 max-w-[26em] [@container(max-height:300px)]:items-start [@container(max-height:300px)]:gap-[10px]"
        >
          <h1
            id="turn-title"
            class="{ui.title} {ui.bigTitle} text-center short-box:text-[length:1.3em] [@container(max-height:300px)]:text-left"
          >
            {title}
          </h1>
          <button
            id="turn-dismiss"
            class="item {ui.button({ small: true }).button} min-h-[44px]! text-[length:0.9em] max-w-full"
            use:shape={{ corner }}
            onclick={dismiss}>{label}</button
          >
        </div>
      </div>
    </div>
  </dialog>
</div>

<style>
  dialog::backdrop {
    background: transparent;
  }
  g {
    transform-origin: center;
  }
  .landscape {
    transform: rotate(-90deg);
  }
</style>
