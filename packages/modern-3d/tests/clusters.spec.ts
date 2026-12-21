import { expect, test } from '@playwright/test'
import { assignmentWGSL } from '../src/features/light-clusters/grid.ts'
import { lights3D } from '../src/features/forward-lights/lights.ts'
test.use({
  browserName: 'chromium',
  launchOptions: {
    ...(process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}),
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('RST-54 cluster masks include distant words and reject non-intersecting lights', async ({ page }) => {
  await page.route('http://localhost/grid', (route) =>
    route.fulfill({ body: '<main></main>', contentType: 'text/html' }),
  )
  await page.goto('http://localhost/grid')
  const points = Array.from({ length: 256 }, (_, i) => ({
    position3D: { x: i === 255 ? 1 : -1, y: 1, z: 1 },
    colour: [1, 1, 1],
    range: 0.5,
    lumens: 100,
  }))
  const lights = lights3D('ultra', { points })
  lights.update({ x: 0, y: 0, z: 0 })
  const masks = await page.evaluate(
    async ({ code, values }) => {
      const device = await (await navigator.gpu.requestAdapter())!.requestDevice()
      const pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module: device.createShaderModule({ code }) },
      })
      const input = device.createBuffer({
        size: values.length * 4,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      })
      const size = 4096 * 8 * 4
      const output = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
      const read = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
      device.queue.writeBuffer(input, 0, new Float32Array(values))
      const encoder = device.createCommandEncoder()
      const pass = encoder.beginComputePass()
      pass.setPipeline(pipeline)
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [input, output].map((buffer, binding) => ({ binding, resource: { buffer } })),
        }),
      )
      pass.dispatchWorkgroups(4, 4, 4)
      pass.end()
      encoder.copyBufferToBuffer(output, 0, read, 0, size)
      device.queue.submit([encoder.finish()])
      await read.mapAsync(GPUMapMode.READ)
      const grid = new Uint32Array(read.getMappedRange())
      const offset = (8 + 16 * 8 + 256 * 8) * 8
      const result = Array.from(grid.slice(offset - 8, offset + 16))
      read.unmap()
      device.destroy()
      return result
    },
    { code: assignmentWGSL(256), values: [...lights.data] },
  )
  expect(masks).toEqual([
    ...Array(7).fill(0xffffffff),
    0x7fffffff,
    ...Array(7).fill(0),
    0x80000000,
    ...Array(8).fill(0),
  ])
})

declare const GPUBufferUsage: Record<'UNIFORM' | 'COPY_DST' | 'STORAGE' | 'COPY_SRC' | 'MAP_READ', number>
declare const GPUMapMode: { READ: number }
