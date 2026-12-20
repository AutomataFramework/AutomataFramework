import type { PlayerInput } from '@automataframework/core'
function stick(id: string) {
  const button = document.getElementById(id)!
  let value: [number, number] = [0, 0]
  function read(event: PointerEvent) {
    const bounds = button.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) * 2) / bounds.width - 1
    const y = ((event.clientY - bounds.top) * 2) / bounds.height - 1
    const length = Math.max(1, Math.sqrt(x * x + y * y))
    value = [x / length, y / length]
  }
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId)
    read(event)
  })
  button.addEventListener('pointermove', (event) => {
    if (button.hasPointerCapture(event.pointerId)) read(event)
  })
  button.addEventListener('lostpointercapture', () => {
    value = [0, 0]
  })
  return () => value
}
const move = stick('move')
const look = stick('look')
const keys = new Set<string>()
window.addEventListener('keydown', (event) => keys.add(event.code))
window.addEventListener('keyup', (event) => keys.delete(event.code))
window.addEventListener('blur', () => keys.clear())
export function controls(): PlayerInput {
  const pad = navigator.getGamepads?.()[0]
  const axis = (positive: string, negative: string, index: number) =>
    Number(keys.has(positive)) - Number(keys.has(negative)) + (pad?.axes[index] ?? 0)
  return {
    down: keys.has('KeyC') || pad?.buttons[11]?.pressed ? ['recenter'] : [],
    sticks: {
      move: [move()[0] + axis('KeyD', 'KeyA', 0), move()[1] + axis('KeyS', 'KeyW', 1)],
      look: [look()[0] + axis('ArrowRight', 'ArrowLeft', 2), look()[1] + axis('ArrowDown', 'ArrowUp', 3)],
    },
  }
}
