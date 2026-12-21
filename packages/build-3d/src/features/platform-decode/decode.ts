export type OpenBrowser = () => Promise<{
  version?: string
  evaluate<Value, Argument>(read: (argument: Argument) => Value | Promise<Value>, argument: Argument): Promise<Value>
  close(): Promise<void>
}>

async function open(browser?: OpenBrowser) {
  const install = 'Run npx playwright-core install chromium in the game folder to install a browser.'
  if (!browser) throw Error(install)
  try {
    const page = await browser()
    if (page.version) return page
    await page.close()
    throw Error(install)
  } catch {
    throw Error(install)
  }
}

export async function platformPicture(bytes: Uint8Array, browser?: OpenBrowser) {
  const page = await open(browser)
  try {
    const result = await page.evaluate(async (encoded) => {
      const data = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
      const bitmap = await createImageBitmap(new Blob([data]), {
        colorSpaceConversion: 'none',
        imageOrientation: 'from-image',
      })
      const { width, height } = bitmap
      const context = new OffscreenCanvas(width, height).getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      bitmap.close()
      const pixels = context.getImageData(0, 0, width, height).data
      let binary = ''
      for (let start = 0; start < pixels.length; start += 32768)
        binary += String.fromCharCode(...pixels.subarray(start, start + 32768))
      return { width, height, data: btoa(binary) }
    }, Buffer.from(bytes).toString('base64'))
    return {
      width: result.width,
      height: result.height,
      pixels: Buffer.from(result.data, 'base64'),
      platformDecode: page.version,
    }
  } catch {
    throw Error('Export a readable WebP or progressive JPEG picture.')
  } finally {
    await page.close()
  }
}

export async function platformAudio(bytes: Uint8Array, browser?: OpenBrowser) {
  const page = await open(browser)
  try {
    const result = await page.evaluate(async (encoded) => {
      const data = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
      const context = new OfflineAudioContext(1, 1, 48000)
      const audio = await context.decodeAudioData(data.buffer)
      const channels = Array.from({ length: audio.numberOfChannels }, (_, index) =>
        Array.from(audio.getChannelData(index)),
      )
      return { channels, sampleRate: audio.sampleRate }
    }, Buffer.from(bytes).toString('base64'))
    return {
      channels: result.channels.map((channel) => Float32Array.from(channel)),
      sampleRate: result.sampleRate,
      platformDecode: page.version,
    }
  } catch {
    throw Error('Export a readable MP3 or Ogg sound.')
  } finally {
    await page.close()
  }
}
