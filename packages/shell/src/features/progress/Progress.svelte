<script lang="ts">
  import { animate } from 'animejs/animation'
  function move(node: HTMLElement) {
    if (parseFloat(getComputedStyle(node).getPropertyValue('--mo')) < 1) return
    const bar = animate(node, {
      translateX: ['0%', '200%'],
      loop: true,
      alternate: true,
      duration: 850,
      ease: 'inOutSine',
    })
    return () => {
      bar.cancel()
    }
  }
</script>

<span class="block mt-4 h-[5px] rounded-full overflow-hidden bg-button" aria-hidden="true"
  ><span class="block w-1/3 h-full bg-primary rounded-full" {@attach move}></span></span
>
