import type { Browser } from '@playwright/test'

// Chromium masks gl.RENDERER as "WebKit WebGL". Ask the browser which adapter backs ANGLE.
export async function adapter(browser: Browser) {
  const session = await browser.newBrowserCDPSession()
  try {
    const { gpu } = await session.send('SystemInfo.getInfo')
    return String(gpu.auxAttributes?.glRenderer ?? gpu.devices[0]?.deviceString)
  } finally {
    await session.detach()
  }
}
