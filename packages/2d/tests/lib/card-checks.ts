export function cardChecks() {
  const { device, renderer, text, sprites, shapes, pixel } = window.two
  const { owner } = renderer.started(device).cards
  const paper = Object.assign(document.createElement('canvas'), { width: 160, height: 48 })
  const context = paper.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = 'white'
  context.fillRect(0, 0, 160, 48)
  sprites.addTexture(device, 'white', paper)
  renderer.beginFrame(device)
  for (let index = 0; index < 100; index++) sprites.drawSprite2D(device, 'white', index + 10, 0, { frame: index })
  shapes.drawRect2D(device, 10, 0, 50, 48, 'green')
  sprites.drawSprite2D(device, 'white', 0, 0, { alpha: 0.5 })
  renderer.present(device)
  const { drawCalls, triangles } = owner.renderer.info.render
  const grey = pixel(3, 3)
  renderer.beginFrame(device)
  shapes.drawRect2D(device, 0, 0, 160, 48, '#1c2b39')
  shapes.drawCircle2D(device, 30, 20, 9, '#ffd23f')
  renderer.present(device)
  const edge = pixel(26, 11)[0]
  const words = Object.assign(document.createElement('canvas'), { width: 160, height: 48 })
  const pen = words.getContext('2d')!
  pen.font = '28px system-ui, sans-serif'
  pen.textBaseline = 'top'
  pen.fillStyle = '#ed692d'
  pen.fillText('Automata', 5, 5)
  const errors = ['#101820', '#eeeeee'].map((ground) => {
    renderer.beginFrame(device)
    renderer.clear2D(device, ground)
    text.drawText2D(device, 'Automata', 5, 5, { size: 28, color: '#ed692d' })
    renderer.present(device)
    context.fillStyle = ground
    context.fillRect(0, 0, 160, 48)
    context.drawImage(words, 0, 0)
    const reference = context.getImageData(0, 0, 160, 48).data
    context.drawImage(document.querySelector('canvas')!, 0, 0)
    const actual = context.getImageData(0, 0, 160, 48).data
    return reference.filter((value, index) => Math.abs(value - actual[index]!) > 1).length
  })
  return { api: owner.gpu.api, drawCalls, triangles, grey, edge, errors }
}

export async function changingLabels() {
  const { device, renderer, text } = window.two
  const { owner } = renderer.started(device).cards
  const memory = () => [owner.bytes().textures, owner.renderer.info.memory.textures]
  renderer.beginFrame(device)
  renderer.present(device)
  const before = memory()
  for (let frame = 0; frame < 600; frame++) {
    renderer.beginFrame(device)
    for (let index = 0; index < 100; index++)
      text.drawText2D(device, String(frame * 100 + index), index % 10, Math.floor(index / 10))
    renderer.present(device)
    // oxlint-disable-next-line no-await-in-loop -- let the browser retire submitted work
    if (frame % 10 === 9) await new Promise(requestAnimationFrame)
  }
  const cached = text.textCacheSize(device)
  device.shutdown()
  const after = memory()
  device.destroy()
  return { api: owner.gpu.api, cached, before, after }
}
