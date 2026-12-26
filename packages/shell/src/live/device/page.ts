const reconnectDelayMs = 150
const frameReportIntervalMs = 3000

type Hot = {
  on(event: string, listener: (address: string) => void): void
  send(event: string, data: unknown): void
}

export async function reconnect(
  address: string,
  request: (address: string, options: RequestInit) => Promise<Response>,
  navigate: (address: string) => void,
  wait: () => Promise<void>,
) {
  for (;;) {
    try {
      // oxlint-disable-next-line no-await-in-loop -- Only one token exchange may be in flight.
      const answer = await request(address, {
        cache: 'no-store',
        redirect: 'manual',
        headers: { 'x-automata-reconnect': '1' },
      })
      if (answer.status === 204) break
    } catch {
      // The old listener has closed and the new one has yet to bind.
    }
    // oxlint-disable-next-line no-await-in-loop -- Back off while Vite restarts.
    await wait()
  }
  navigate(address)
  // Vite awaits disconnect listeners before polling and reloading the stale page.
  await new Promise<void>(() => {})
}

export function reportDevice(hot: Hot) {
  let restarting: Promise<void> | undefined
  hot.on('automata:restart', (address) => {
    if (new URL(address).origin !== location.origin) return
    restarting = reconnect(
      address,
      fetch,
      (url) => location.replace(url),
      () => new Promise((resolve) => setTimeout(resolve, reconnectDelayMs)),
    )
  })
  hot.on('vite:ws:disconnect', () => restarting)
  const label = navigator.userAgent.match(/Android|iPhone|iPad|Windows|Macintosh|Linux/)?.[0] ?? 'Browser'
  const send = (message: string) =>
    hot.send('automata:report', { label: `${label} ${innerWidth}×${innerHeight}`, message })
  window.addEventListener('error', (event) => send(event.message))
  window.addEventListener('unhandledrejection', (event) => send(String(event.reason)))
  const error = console.error
  console.error = (...values: unknown[]) => {
    error.apply(console, values)
    send(values.map(String).join(' '))
  }
  send('Connected')
  const page = window as unknown as { __automata?: { stats(): { renderer: string | null } } }
  const sample = frameReports(performance.now(), () => page['__automata']?.stats().renderer, send)
  function draw(now: number) {
    sample(now)
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}

export function frameReports(
  first: number,
  backendName: () => string | null | undefined,
  send: (message: string) => void,
) {
  let start = first
  let last = start
  const frames: number[] = []
  return (now: number) => {
    frames.push(now - last)
    last = now
    if (now - start >= frameReportIntervalMs) {
      const renderer = backendName()
      const backend =
        renderer === 'webgpu'
          ? 'WebGPU'
          : renderer === 'webgl' || renderer === 'webgl2'
            ? 'WebGL2'
            : (renderer ?? 'Loading')
      frames.sort((left, right) => left - right)
      const middle = Math.floor(frames.length / 2)
      const median = (frames[middle]! + frames[Math.floor((frames.length - 1) / 2)]!) / 2
      send(`${backend} ${Math.round((frames.length * 1000) / (now - start))} FPS, median ${median.toFixed(1)} ms`)
      frames.length = 0
      start = now
    }
  }
}
