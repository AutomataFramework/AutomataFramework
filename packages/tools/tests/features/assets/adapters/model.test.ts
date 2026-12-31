import { expect, test } from 'bun:test'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AssetAdapter } from '../../../../src/index.ts'
import { context } from '../../../../src/asset-acquire/outside.ts'
import { meshy } from '../../../../src/asset-adapters/model/meshy.ts'
import { rodin } from '../../../../src/asset-adapters/model/rodin.ts'
import { tripo } from '../../../../src/asset-adapters/model/tripo.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { fakeOutside, image, token, type routes } from '../../../lib/adapters.ts'
import { brief, options } from './fixtures/model.ts'
import { meshyFixture } from './fixtures/meshy.ts'
import { rodinFixture } from './fixtures/rodin.ts'
import { tripoFixture } from './fixtures/tripo.ts'

function setup(adapter: AssetAdapter, network: ReturnType<typeof routes>, limit = 2) {
  const root = mkdtempDisposableSync(join(tmpdir(), 'model-'))
  const fake = fakeOutside(network)
  const env = { HOME: root.path, [adapter.secrets![0]!]: token }
  const settings = loadAdapterSettings(root.path, env, [adapter])
  const spending = meter(limit)
  const tasks: string[] = []
  const io = { cwd: root.path, env, outside: fake.outside, say() {} }
  const host = context(io, settings, adapter, 'model3D', spending.charge, (task) => tasks.push(task))
  return {
    ...fake,
    host,
    tasks,
    spending,
    adapter: fake.observe(adapter),
    [Symbol.dispose]: () => root[Symbol.dispose](),
  }
}

const input = { ...options, inputs: [{ path: 'pilot.png', bytes: image }] }
const providers = [
  { adapter: meshy, fixture: meshyFixture, failure: { status: 'FAILED' } },
  { adapter: tripo, fixture: tripoFixture, failure: { data: { status: 'failed' } } },
  { adapter: rodin, fixture: rodinFixture, failure: { jobs: [{ status: 'Done' }, { status: 'Failed' }] } },
]
async function imageBodies(adapter: AssetAdapter, fixture: (typeof providers)[number]['fixture']) {
  using run = setup(adapter, fixture.routes())
  const result = await run.adapter.generate(brief, { ...input, remesh: 4000 }, run.host)
  expect(Buffer.from(result.files[0]!.bytes).toString('ascii', 0, 4)).toBe('glTF')
  const [first, second] = run.requests
  if (adapter === meshy) {
    expect(first!.url).toEndWith('/image-to-3d')
    expect(await first!.clone().json()).toMatchObject({
      image_url: 'data:image/png;base64,' + Buffer.from(image).toString('base64'),
    })
  } else {
    const form = await first!.clone().formData()
    const file = form.get(adapter === rodin ? 'images' : 'file') as File
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array(image))
    if (adapter === rodin) {
      expect(form.get('quality_override')).toBe('4000')
      expect(await second!.clone().json()).toEqual({ subscription_key: 'job' })
      expect(await run.requests[2]!.clone().json()).toEqual({ task_uuid: 'model' })
    } else {
      expect(second!.url).toEndWith('/v2/openapi/task')
      expect(await second!.clone().json()).toMatchObject({
        type: 'image_to_model',
        file: { type: 'image', file_token: 'file_1' },
        model_seed: 15,
      })
    }
  }
  return Promise.all(run.requests.map(async (request) => new Uint8Array(await request.arrayBuffer())))
}

for (const { adapter, fixture, failure } of providers) {
  test(adapter.label + ' sends deterministic image requests and downloads a GLB', async () => {
    expect(await imageBodies(adapter, fixture)).toEqual(await imageBodies(adapter, fixture))
  })

  test(adapter.label + ' reports terminal failures without retrying or downloading', async () => {
    const network = fixture.routes()
    network[fixture.read] = () => Response.json(failure)
    using run = setup(adapter, network)
    await expect(run.adapter.generate(brief, options, run.host)).rejects.toThrow(adapter.label + ' task failed')
    expect(run.requests).toHaveLength(2)
    expect(run.tasks).toEqual([fixture.task.id])
  })
}

for (const { adapter, fixture, charges, total, target } of [
  { adapter: meshy, fixture: meshyFixture, charges: [0.6, 0.1, 0.1], total: 0.8, target: 'target_polycount' },
  { adapter: tripo, fixture: tripoFixture, charges: [0.4, 0.3, 0.25], total: 0.95, target: 'face_limit' },
]) {
  const subject = { ...brief, budget: { triangles: 3500 } }
  const values = { ...options, rig: true }
  test(adapter.label + ' meters generation, budget remesh and rig in order', async () => {
    using run = setup(adapter, fixture.routes(), total)
    expect(adapter.estimateCost!(subject, values, run.host)).toBe(total)
    const result = await run.adapter.generate(subject, values, run.host)
    expect(result.provenance.costUsd).toBe(total)
    expect(run.spending.spent()).toBe(total)
    expect(run.charges).toEqual(charges)
    expect(run.tasks).toEqual(['mesh', 'low', 'rig'])
    const previous = adapter === meshy ? 'input_task_id' : 'original_model_task_id'
    expect(await run.requests[2]!.json()).toMatchObject({
      [target]: 3500,
      [previous]: 'mesh',
      ...(adapter === tripo && { type: 'highpoly_to_lowpoly' }),
    })
    expect(await run.requests[4]!.json()).toMatchObject({
      [previous]: 'low',
      ...(adapter === tripo && { type: 'animate_rig' }),
    })
    expect(run.requests.at(-1)!.url).toEndWith('/rig.glb')
  })
  test.each([1, 2])(adapter.label + ' stops after %i paid steps when the meter runs out', async (count) => {
    const limit = count === 1 ? charges[0]! : total - 0.01
    using run = setup(adapter, fixture.routes(), limit)
    await expect(run.adapter.generate(subject, values, run.host)).rejects.toThrow('Stopped before spending')
    expect(run.requests).toHaveLength(count * 2)
    expect(run.tasks).toHaveLength(count)
  })
  test(adapter.label + ' never delivers an intermediate checkpoint as the requested rig', async () => {
    using run = setup(adapter, fixture.routes(), 0)
    await expect(run.adapter.generate(subject, { ...values, resume: 'mesh' }, run.host)).rejects.toThrow(
      'requested steps',
    )
    expect(run.requests).toHaveLength(1)
    expect(run.tasks).toEqual([])
    expect(run.charges).toEqual([])
  })
  test(adapter.label + ' resumes the rig without repeating earlier steps', async () => {
    using run = setup(adapter, fixture.routes(), 0)
    await run.adapter.generate(subject, { ...values, resume: 'rig' }, run.host)
    expect(run.requests.map((request) => request.method)).toEqual(['GET', 'GET'])
    expect(run.charges).toEqual([])
    expect(run.tasks).toEqual([])
  })
}

test('Rodin refuses rigging before spending or sending the input', async () => {
  using run = setup(rodin, rodinFixture.routes())
  await expect(run.adapter.generate(brief, { ...input, rig: true }, run.host)).rejects.toThrow(
    'Rodin does not support --rig',
  )
  expect(run.requests).toEqual([])
  expect(run.charges).toEqual([])
})

test('a fixed clock still limits polling to 20 minutes of waits', async () => {
  const network = meshyFixture.routes()
  network[meshyFixture.read] = () => Response.json({ status: 'IN_PROGRESS' })
  using run = setup(meshy, network)
  await expect(run.adapter.generate(brief, options, run.host)).rejects.toThrow('20 minutes')
  expect(run.waits).toEqual(Array(240).fill(5_000))
  expect(run.requests).toHaveLength(241)
})

test('elapsed time stops polling before another request', async () => {
  using run = setup(tripo, tripoFixture.routes())
  run.host.now = () => new Date(run.waits.length * 1_200_000)
  await expect(run.adapter.generate(brief, options, run.host)).rejects.toThrow('20 minutes')
  expect(run.requests).toHaveLength(1)
})

test('a transient 503 resumes polling without resubmitting', async () => {
  const network = tripoFixture.routes()
  const done = network[tripoFixture.read]!
  network[tripoFixture.read] = () => {
    network[tripoFixture.read] = done
    return new Response(null, { status: 503 })
  }
  using run = setup(tripo, network)
  await run.adapter.generate(brief, options, run.host)
  expect(run.waits).toEqual([5_000, 5_000])
  expect(run.charges).toEqual([0.4])
})
