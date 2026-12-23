import { type SimulationHost, createEngine, openRenderer } from '@automataframework/core'
export async function testRenderer(own: SimulationHost) {
  const { plan } = await createEngine().build()
  return openRenderer(plan, { host: own, parent: {} as HTMLElement })
}
