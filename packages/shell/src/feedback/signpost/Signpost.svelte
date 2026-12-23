<script lang="ts">
  import type { WritableAtom } from 'nanostores'
  import { shape, type ShapeSize } from '../../theme/shape.ts'

  let {
    box,
    corner,
    label,
    words,
  }: {
    box: WritableAtom<HTMLElement | null>
    corner: ShapeSize
    label: string
    words: string
  } = $props()
  function measure(node: HTMLElement) {
    box.set(node)
    return { destroy: () => box.set(null) }
  }
</script>

<div role="status" aria-atomic="true" class:sr-only={!words}>
  {#if words}
    <div
      class="absolute -z-1 [inset:var(--safe-top,0px)_var(--safe-right,0px)_var(--safe-bottom,0px)_var(--safe-left,0px)]"
    >
      <div
        class="signpost absolute isolate bottom-7 [@container(max-height:190px)]:bottom-2 left-7 right-7 mx-auto max-w-[22em] flex items-start gap-6 px-10 pt-7 pb-8 font-semibold [@container(max-height:260px)]:px-8 [@container(max-height:260px)]:pt-5.5 [@container(max-height:260px)]:pb-6 [&>.shape_.body]:fill-page [&>.shape_.body]:stroke-words [&>.shape_.body]:[stroke-width:var(--outline)] [&>.shape]:[filter:drop-shadow(0_0.4em_1em_rgba(0,0,0,0.35))]"
        use:shape={{ corner }}
        use:measure
      >
        <svg
          class="size-[1.6em] mt-1 flex-none fill-muted [@container(max-height:260px)]:hidden"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <rect x="11" y="9" width="2.4" height="13" rx="1" />
          <path d="M3.5 3.5h14l3 3-3 3h-14z" />
        </svg>
        <span class="min-w-0 wrap-anywhere"
          ><span class="block text-[.8em] text-muted [@container(max-height:260px)]:sr-only">{label}</span>
          {words}</span
        >
      </div>
    </div>
  {/if}
</div>
