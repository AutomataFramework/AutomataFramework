// Forcing ANGLE to Vulkan on Linux prevents Chromium from sharing the WebGPU canvas swap buffer.
export function chromium3DLaunchOptions(platform = process.platform, executablePath = process.env.AUTOMATA_CHROMIUM) {
  return {
    ...(executablePath ? { executablePath } : {}),
    args:
      platform === 'linux'
        ? [
            '--enable-unsafe-webgpu',
            '--enable-unsafe-swiftshader',
            '--enable-features=Vulkan',
            '--use-angle=swiftshader',
            '--use-vulkan=swiftshader',
            '--use-webgpu-adapter=swiftshader',
            '--disable-vulkan-surface',
          ]
        : ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  }
}
