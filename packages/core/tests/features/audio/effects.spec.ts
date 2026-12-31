import { expect, test } from '@playwright/test'
import { openCorePage } from '../../lib/browser-page.ts'

test('M4B.7h renders bus effects and moving head audio and releases the graph', async ({ page }) => {
  await openCorePage(page)
  await page.mouse.click(5, 5)
  const result = await page.evaluate(async () => {
    const { createAudio, createSoundMixer } = await import('/core.js' as string)
    const context = new AudioContext()
    await context.resume()
    const analyser = context.createAnalyser()
    const silent = context.createGain()
    silent.gain.value = 0
    analyser.connect(silent).connect(context.destination)
    const nodes = new Set<AudioNode>()
    const disconnect = AudioNode.prototype.disconnect
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (this.context === context) {
        nodes.add(this)
        if (args[0] === context.destination) {
          Reflect.apply(connect, this, [analyser])
          return context.destination
        }
      }
      return Reflect.apply(connect, this, args)
    } as typeof connect
    AudioNode.prototype.disconnect = function (this: AudioNode, ...args: Parameters<typeof disconnect>) {
      nodes.delete(this)
      return Reflect.apply(disconnect, this, args)
    } as typeof disconnect
    const master = { id: 'master', label: 'Master' }
    const voice = { id: 'voice', label: 'Voice', to: 'master' }
    const duck = { id: 'speech', type: 'duck', by: 'voice', amount: 0.75, attack: 0.005, release: 0.01 }
    const effects = [
      { id: 'tone', type: 'equaliser', low: 2, mid: -3, high: 1 },
      { id: 'cutoff', type: 'lowPass', frequency: 4000 },
      { id: 'space', type: 'reverb', impulse: 'room', wet: 0.2 },
      duck,
    ]
    const bus = { id: 'effects', label: 'Effects', to: 'master' }
    const audio = createAudio({ buses: [master, voice, { ...bus, effects }] }, context)
    await Promise.all(
      ['room', 'wind'].map((id) =>
        audio.define({
          format: 1,
          kind: 'sound',
          id,
          voice: { wave: 'sine', hertz: { from: 400, to: 400 }, seconds: { attack: 0, hold: 0.05, release: 0.01 } },
        }),
      ),
    )
    const listener = {
      position3D: { x: 0, y: 0, z: 0 },
      forward3D: { x: 0, y: 0, z: -1 },
      up3D: { x: 0, y: 1, z: 0 },
      head: true,
    }
    const moving = { position3D: { x: 1, y: 0, z: 0 }, velocity3D: { x: -400, y: 0, z: 0 }, loop: true, mark: 'Wind' }
    const heard = audio.play('wind', moving, undefined, listener)
    const head = [...nodes].find((node) => node instanceof PannerNode)
    const source = [...nodes].find((node) => node instanceof AudioBufferSourceNode)
    const impulse = [...nodes].find((node) => node instanceof ConvolverNode)
    const rate = source?.playbackRate.value
    const loaded = impulse?.buffer === audio.buffer('room')
    audio.play('wind', { ...moving, velocity3D: { x: 400, y: 0, z: 0 } }, undefined, listener)
    const samples = new Float32Array(analyser.fftSize)
    const startedAt = context.currentTime
    await new Promise<void>((resolve) => {
      function listen() {
        analyser.getFloatTimeDomainData(samples)
        const settled = source && source.playbackRate.value < 0.51
        if ((settled && samples.some((value) => Math.abs(value) > 0.0001)) || context.currentTime - startedAt > 3)
          resolve()
        else requestAnimationFrame(listen)
      }
      listen()
    })
    const recedingRate = source?.playbackRate.value
    audio.dispose()
    audio.dispose()
    const remaining = [...nodes]
    AudioNode.prototype.connect = connect
    AudioNode.prototype.disconnect = disconnect
    analyser.disconnect()
    silent.disconnect()
    await context.close()

    const offline = new OfflineAudioContext(1, 24000, 48000)
    const mixer = createSoundMixer(offline, new Map(), () => undefined, {
      buses: [master, voice, { ...bus, effects: [duck] }],
    })
    const bed = offline.createConstantSource()
    bed.offset.value = 0.4
    bed.connect(mixer.output('effects'))
    bed.start()
    const speech = offline.createOscillator()
    speech.frequency.value = 1000
    speech.connect(mixer.output('voice'))
    speech.start(0.1)
    speech.stop(0.25)
    const signal = (await offline.startRendering()).getChannelData(0)
    mixer.dispose()
    const mean = (start: number) => signal.slice(start, start + 480).reduce((sum, value) => sum + value, 0) / 480
    return {
      rate,
      recedingRate,
      loaded,
      model: head?.panningModel,
      pan: heard.pan,
      audible: samples.some((value) => Math.abs(value) > 0.0001),
      finite: samples.every(Number.isFinite),
      remaining: remaining.map((node) => node.constructor.name),
      levels: [mean(2000), mean(9600), mean(20000)],
    }
  })
  expect(result).toMatchObject({
    rate: 2,
    loaded: true,
    model: 'HRTF',
    pan: 0.8,
    audible: true,
    finite: true,
    remaining: [],
  })
  expect(result.recedingRate).toBeCloseTo(0.5, 1)
  expect(result.levels[0]).toBeCloseTo(0.4, 2)
  expect(result.levels[1]).toBeCloseTo(0.1, 2)
  expect(result.levels[2]).toBeCloseTo(0.4, 2)

  await test.step('M4B.7i a wall halves bass and muffles treble without preview tools', async () => {
    const ratios = await page.evaluate(async () => {
      const core = await import('/core.js' as string)
      async function peak(frequency: number, wall: boolean) {
        const engine = core.createEngine()
        if (wall) core.setSoundOcclusion(engine, () => 0.5)
        const { plan, content } = await engine.build()
        const simulation = core.createSimulation(plan, content, { players: 1, seed: 1 })
        const context = new OfflineAudioContext(1, 4096, 48000)
        const audio = core.createAudio(undefined, context)
        await audio.define({
          kind: 'sound',
          format: 1,
          id: 'tone',
          voice: {
            wave: 'sine',
            hertz: { from: frequency, to: frequency },
            seconds: { attack: 0, hold: 0.1, release: 0 },
          },
        })
        audio.playQueued(simulation)
        audio.play('tone', { position2D: { x: 0, y: 1 }, pitch: 0 }, { position2D: { x: 0, y: 0 }, width: 100 })
        const samples = (await context.startRendering()).getChannelData(0)
        audio.dispose()
        simulation.destroy()
        plan.destroy()
        return Math.max(...samples.subarray(1024))
      }
      return Promise.all(
        [250, 12000].map(async (frequency) => (await peak(frequency, true)) / (await peak(frequency, false))),
      )
    })
    expect(ratios[0]).toBeCloseTo(0.5, 2)
    expect(ratios[1]).toBeGreaterThan(0)
    expect(ratios[1]).toBeLessThan(0.2)
  })
})
